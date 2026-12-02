import math

import numpy as np
import pandas as pd
from fastf1.core import Lap, Session

from models import LapData, LapRow, Timeline
from official import build_official_positions

GRID_SLOT_METERS = 8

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


def build_timeline(session: Session, race_start: float, laps: LapData, lap_length: float) -> Timeline:
    lap_end_times = [
        row["endTime"]
        for driver_laps in laps.values()
        for row in driver_laps
        if row["endTime"] is not None
    ]
    timeline_end = max(lap_end_times, default=0)
    step = 1
    times = np.arange(timeline_end + 1, dtype=float)
    drivers: dict[str, list[float]] = {}
    grid_offsets: dict[str, float] = {}

    for driver in session.drivers:
        driver_session = session.get_driver(driver)
        code = driver_session.Abbreviation
        values = _driver_timeline(session, code, laps, race_start, lap_length, times)
        values[0] = 0
        values = np.maximum.accumulate(values)
        drivers[code] = [round(float(value), 3) for value in values]

        grid = int(driver_session["GridPosition"])
        grid_offsets[code] = round(grid * GRID_SLOT_METERS / lap_length, 5) if grid > 0 else 0.0

    positions = build_official_positions(session, race_start, timeline_end)
    return {"step": step, "start": 0, "drivers": drivers, "positions": positions, "gridOffsets": grid_offsets}
