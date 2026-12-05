import math

import numpy as np
import pandas as pd
from fastf1.core import Lap, Session

from models import LapData, LapRow, Suspension, SuspensionList, Timeline
from official import build_official_positions

GRID_SLOT_METERS = 8
PIT_EXIT_SETTLE_SECONDS = 8
QUEUE_ENTRY_SECONDS = 3
QUEUE_DEPARTURE_SECONDS = 3
QUEUE_FRONT_METERS = 110
QUEUE_SLOT_METERS = 6
PIT_LANE_START_LAPS = 0.06
PIT_LANE_START_LATEST = 120

def _race_seconds(session_time: pd.Series, race_start: float) -> np.ndarray:
    return np.asarray(session_time.dt.total_seconds(), dtype=float) - race_start

def _lap_samples(
    lap: Lap,
    lap_row: LapRow,
    race_start: float,
    lap_length: float,
    incomplete: bool) -> tuple[np.ndarray, np.ndarray]:
    lap_number = lap_row["lapNumber"]
    start = lap_row["startTime"]
    end = lap_row["endTime"]
    if start is None or end is None:
        return np.array([]), np.array([])

    car_data = lap.get_car_data().add_distance()
    if car_data.empty:
        return np.array([start, end]), np.array([lap_number - 1, float(lap_number)])

    raw_times = _race_seconds(car_data["SessionTime"], race_start)
    distances = car_data["Distance"].to_numpy(dtype=float)
    valid = np.isfinite(raw_times) & np.isfinite(distances)
    raw_times = raw_times[valid]
    distances = distances[valid]
    if len(raw_times) < 2:
        return np.array([start, end]), np.array([lap_number - 1, float(lap_number)])

    keep = np.r_[True, np.diff(raw_times) > 0]
    raw_times = raw_times[keep]
    distances = distances[keep]
    if len(raw_times) < 2 or distances[-1] <= 0:
        return np.array([start, end]), np.array([lap_number - 1, float(lap_number)])

    denominator = lap_length if incomplete else distances[-1]
    fractions = np.clip(np.maximum.accumulate(distances / denominator), 0, 1)
    sample_times = [start, *raw_times.tolist()]
    sample_values = [float(lap_number - 1), *(lap_number - 1 + fractions).tolist()]
    if not incomplete:
        sample_times.append(end)
        sample_values.append(float(lap_number))
    return np.asarray(sample_times), np.asarray(sample_values)


def _unrecorded_lap_samples(
    session: Session,
    driver: str,
    lap_row: LapRow,
    race_start: float,
    lap_length: float,
) -> tuple[np.ndarray, np.ndarray]:
    start = lap_row["startTime"]
    end = lap_row["endTime"]
    if start is None or end is None:
        return np.array([]), np.array([])

    car_data = session.car_data[session.get_driver(driver)["DriverNumber"]]
    raw_times = _race_seconds(car_data["SessionTime"], race_start)
    window = (raw_times >= start) & (raw_times <= end)
    segment = car_data[window].add_distance()
    if len(segment) < 2:
        return np.array([]), np.array([])

    distances = segment["Distance"].to_numpy(dtype=float)
    distances = distances - distances[0]
    fractions = np.clip(np.maximum.accumulate(distances / lap_length), 0, 1)
    lap_number = lap_row["lapNumber"]
    sample_times = np.r_[start, raw_times[window]]
    sample_values = np.r_[float(lap_number - 1), lap_number - 1 + fractions]
    return sample_times, sample_values


def _driver_timeline(
    session: Session,
    driver: str,
    laps: LapData,
    race_start: float,
    lap_length: float,
    times: np.ndarray,
) -> np.ndarray:
    raw_laps = session.laps.pick_drivers(driver)
    lap_rows = {row["lapNumber"]: row for row in laps[driver]}
    last_lap_number = max(lap_rows, default=0)
    status = str(session.get_driver(driver)["Status"])
    completed_last_lap = status == "Finished" or status.startswith("+")
    sample_times: list[np.ndarray] = []
    sample_values: list[np.ndarray] = []
    for _, lap in raw_laps.iterlaps():
        lap_number = int(lap["LapNumber"])
        lap_row = lap_rows.get(lap_number)
        if lap_row is None:
            continue
        incomplete = lap_number == last_lap_number and not completed_last_lap
        lap_times, lap_values = _lap_samples(lap, lap_row, race_start, lap_length, incomplete)
        if len(lap_times):
            sample_times.append(lap_times)
            sample_values.append(lap_values)

    recorded = {int(lap["LapNumber"]) for _, lap in raw_laps.iterlaps()}
    for lap_number, lap_row in lap_rows.items():
        if lap_number in recorded:
            continue
        lap_times, lap_values = _unrecorded_lap_samples(session, driver, lap_row, race_start, lap_length)
        if len(lap_times):
            sample_times.append(lap_times)
            sample_values.append(lap_values)

    if not sample_times:
        return np.zeros(len(times))

    old_times = np.concatenate(sample_times)
    old_values = np.concatenate(sample_values)
    order = np.argsort(old_times, kind="stable")
    old_times = old_times[order]
    old_values = old_values[order]
    unique_times, unique_indices = np.unique(old_times, return_index=True)
    values = np.interp(times, unique_times, old_values[unique_indices])
    return np.maximum.accumulate(values)


def _pit_times(session: Session, code: str, race_start: float, column: str) -> np.ndarray:
    times = session.laps.pick_drivers(code)[column].dropna()
    return np.sort(np.asarray(times.dt.total_seconds(), dtype=float) - race_start)


def _red_flag_stops(
    session: Session,
    laps: LapData,
    race_start: float,
    suspension: Suspension,
) -> list[tuple[float, float, str]]:
    stops = []
    for code, rows in laps.items():
        pit_in = _pit_times(session, code, race_start, "PitInTime")
        pit_out = _pit_times(session, code, race_start, "PitOutTime")
        entries = pit_in[(pit_in >= suspension["start"]) & (pit_in <= suspension["end"])]
        exits = pit_out[pit_out > suspension["end"]]
        if not len(entries) or not len(exits):
            continue
        entry, exit_ = float(entries[0]), float(exits[0])
        settle = exit_ + PIT_EXIT_SETTLE_SECONDS
        crossings = [row for row in rows if row["endTime"] is not None and entry < row["endTime"] < settle]
        if len(crossings) <= 1:
            stops.append((entry, exit_, code))
    return sorted(stops)


def _apply_red_flag_queue(
    values: dict[str, np.ndarray],
    times: np.ndarray,
    stops: list[tuple[float, float, str]],
    suspension: Suspension,
    lap_length: float,
) -> None:
    for slot, (entry, pit_out, code) in enumerate(stops):
        driver_values = values[code]
        entry_distance = float(np.interp(entry, times, driver_values))
        line = round(entry_distance)
        line_index = min(int(np.searchsorted(driver_values, line)), len(times) - 1)
        line_time = max(entry, float(times[line_index]))
        settle = pit_out + PIT_EXIT_SETTLE_SECONDS
        queue = line + (QUEUE_FRONT_METERS - slot * QUEUE_SLOT_METERS) / lap_length
        anchor_times = [entry, line_time, line_time + QUEUE_ENTRY_SECONDS, max(suspension["end"], pit_out - QUEUE_DEPARTURE_SECONDS), settle]
        anchor_values = [entry_distance, line, queue, queue, float(np.interp(settle, times, driver_values))]
        inside = (times > entry) & (times < settle)
        driver_values[inside] = np.interp(times[inside], anchor_times, np.maximum.accumulate(anchor_values))


def _apply_pit_lane_start(session: Session, code: str, race_start: float, values: np.ndarray, times: np.ndarray) -> bool:
    pit_out = _pit_times(session, code, race_start, "PitOutTime")
    pit_in = _pit_times(session, code, race_start, "PitInTime")
    first_entry = pit_in[0] if len(pit_in) else np.inf
    if not len(pit_out) or pit_out[0] >= min(first_entry, PIT_LANE_START_LATEST):
        return False

    hold_until = max(0.0, float(pit_out[0]) - QUEUE_DEPARTURE_SECONDS)
    settle = float(pit_out[0]) + PIT_EXIT_SETTLE_SECONDS
    settle_distance = float(np.interp(settle, times, values))
    inside = times < settle
    values[inside] = np.interp(
        times[inside],
        [0.0, hold_until, settle],
        [-PIT_LANE_START_LAPS, -PIT_LANE_START_LAPS, settle_distance],
    )
    return True


def build_timeline(
    session: Session,
    race_start: float,
    laps: LapData,
    lap_length: float,
    suspensions: SuspensionList,
) -> Timeline:
    lap_end_times = [
        row["endTime"]
        for driver_laps in laps.values()
        for row in driver_laps
        if row["endTime"] is not None
    ]
    timeline_end = max(lap_end_times, default=0)
    step = 1
    times = np.arange(timeline_end + 1, dtype=float)
    values: dict[str, np.ndarray] = {}
    grid_offsets: dict[str, float] = {}

    for driver in session.drivers:
        driver_session = session.get_driver(driver)
        code = driver_session.Abbreviation
        driver_values = _driver_timeline(session, code, laps, race_start, lap_length, times)
        driver_values[0] = 0
        values[code] = np.maximum.accumulate(driver_values)

        grid = int(driver_session["GridPosition"])
        grid_offsets[code] = round(grid * GRID_SLOT_METERS / lap_length, 5) if grid > 0 else 0.0

    for suspension in suspensions:
        stops = _red_flag_stops(session, laps, race_start, suspension)
        _apply_red_flag_queue(values, times, stops, suspension, lap_length)

    for code, driver_values in values.items():
        if laps[code] and _apply_pit_lane_start(session, code, race_start, driver_values, times):
            grid_offsets[code] = 0.0

    drivers = {
        code: [round(float(value), 3) for value in np.maximum.accumulate(driver_values)]
        for code, driver_values in values.items()
    }
    positions = build_official_positions(session, race_start, timeline_end)
    return {"step": step, "start": 0, "drivers": drivers, "positions": positions, "gridOffsets": grid_offsets}
