"""Usage: python check_race.py <race-id>"""

import json
import math
import sys
from pathlib import Path
from typing import Any

import numpy as np

from config import OUTPUT_DIR, load_race_config


EPSILON = 0.02
DNS_STATUSES = {"did not start", "withdrawn", "dns"}


class Checks:
    def __init__(self) -> None:
        self.failed = False
        self.total = 0
        self.passed = 0

    def check(self, name: str, condition: bool, reason: str = "") -> None:
        self.total += 1
        if condition:
            self.passed += 1
            print(f"ok   {name}")
        else:
            self.failed = True
            suffix = f": {reason}" if reason else ""
            print(f"FAIL {name}{suffix}")

    def summary(self) -> None:
        print(f"{self.total} checks, {self.total - self.passed} failed")

def read_json(path: Path, checks: Checks) -> Any:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        checks.check(f"{path.name}: readable JSON", False, str(error))
        return None

def valid_color(color: object) -> bool:
    if not isinstance(color, str) or len(color) != 7 or color[0] != "#":
        return False
    return all(c in "0123456789abcdefABCDEF" for c in color[1:])

def is_suspended_between(start: float, end: float, suspensions: list[dict[str, Any]]) -> bool:
    return any(start <= suspension["end"] and end >= suspension["start"] for suspension in suspensions)

def driver_rows(race: dict[str, Any], laps: dict[str, list[dict[str, Any]]], checks: Checks) -> None:
    drivers = race.get("drivers", [])
    codes = [driver.get("code") for driver in drivers]
    checks.check("race.json: driver count", len(drivers) >= 1, f"got {len(drivers)}")
    checks.check("race.json: driver codes unique", len(codes) == len(set(codes)), "duplicate driver code")
    checks.check("race.json: colors are #rrggbb", all(valid_color(driver.get("teamColor")) for driver in drivers), "invalid team color")
    focus = race.get("focusDriver")
    checks.check("race.json: focus driver present", focus in codes, f"missing {focus}")
    checks.check("race.json: race duration is positive", isinstance(race.get("raceDuration"), (int, float)) and race["raceDuration"] > 0, f"got {race.get('raceDuration')}")
    statuses_ok = all(isinstance(driver.get("status"), str) and driver["status"] for driver in drivers)
    checks.check("race.json: driver statuses are present", statuses_ok, "missing driver status")
    suspensions = race.get("suspensions", [])
    checks.check("race.json: suspension intervals increase", all(s["start"] < s["end"] for s in suspensions), "invalid suspension interval")
    checks.check("laps.json: driver codes match race.json", set(laps) == set(codes), "driver-code sets differ")
    counts_match = all(
        len(rows) == driver.get("laps")
        or (len(rows) == driver.get("laps") + 1 and rows[-1].get("lapTime") is None)
        for driver in drivers
        for rows in [laps.get(driver["code"], [])]
    )
    checks.check("laps.json: row counts match race.json laps", counts_match, "a driver's row count differs")

    lap_numbers_failure = None
    lap_starts_failure = None
    continuity_failure = None
    for code, rows in laps.items():
        if not rows:
            continue
        numbers = [row.get("lapNumber") for row in rows]
        if numbers != list(range(1, len(rows) + 1)):
            if lap_numbers_failure is None:
                for row_index, (actual, expected) in enumerate(zip(numbers, range(1, len(rows) + 1)), start=1):
                    if actual != expected:
                        lap_numbers_failure = (code, row_index, actual, expected)
                        break
        if rows[0].get("startTime") != 0:
            if lap_starts_failure is None:
                lap_starts_failure = (code, rows[0].get("startTime"))
        for previous, current in zip(rows, rows[1:]):
            previous_end = previous.get("endTime")
            current_start = current.get("startTime")
            if previous_end is None or current_start is None:
                continue
            gap = abs(current_start - previous_end)
            if gap > EPSILON and not is_suspended_between(previous_end, current_start, suspensions):
                if continuity_failure is None:
                    continuity_failure = (code, current["lapNumber"], previous_end, current_start)
    checks.check("laps.json: lap numbers are 1..n", lap_numbers_failure is None, str(lap_numbers_failure) if lap_numbers_failure else "")
    checks.check("laps.json: lap 1 starts at zero", lap_starts_failure is None, str(lap_starts_failure) if lap_starts_failure else "")
    checks.check("laps.json: lap times are continuous", continuity_failure is None, str(continuity_failure) if continuity_failure else "")


def timeline_checks(race: dict[str, Any], laps: dict[str, list[dict[str, Any]]], timeline: dict[str, Any], checks: Checks) -> None:
    drivers = timeline.get("drivers", {})
    checks.check("timeline.json: driver codes match race.json", set(drivers) == {d["code"] for d in race.get("drivers", [])}, "driver-code sets differ")
    offsets = timeline.get("gridOffsets", {})
    starts_ok = all(
        values and (abs(values[0]) <= EPSILON or (offsets.get(code) == 0 and -0.1 <= values[0] < 0))
        for code, values in drivers.items()
    )
    checks.check("timeline.json: every driver starts at zero or in the pit lane", starts_ok, "a driver starts away from zero")
    backwards = next(((code, i) for code, values in drivers.items() for i, (a, b) in enumerate(zip(values, values[1:])) if b < a), None)
    checks.check("timeline.json: distances never decrease", backwards is None, f"{backwards[0]} at sample {backwards[1]}" if backwards else "")
    expected_laps = {d["code"]: d.get("laps") for d in race.get("drivers", []) if d.get("finish") is not None}
    unfinished = next(((code, values[-1], expected_laps[code]) for code, values in drivers.items() if code in expected_laps and (not values or values[-1] < expected_laps[code] - EPSILON)), None)
    checks.check("timeline.json: finishers reach their lap count", unfinished is None, f"{unfinished[0]} ends at {unfinished[1]}, expected {unfinished[2]}" if unfinished else "")

    step = timeline.get("step")
    start = timeline.get("start")
    lap_end_failure = None
    large_step = None
    for code, values in drivers.items():
        if not isinstance(step, (int, float)) or not isinstance(start, (int, float)):
            continue
        jumps = np.diff(values)
        if large_step is None and len(jumps) and float(np.max(jumps)) > 0.03:
            large_step = (code, float(np.max(jumps)))
    for code, values in drivers.items():
        if not isinstance(step, (int, float)) or not isinstance(start, (int, float)):
            continue
        times = start + np.arange(len(values), dtype=float) * step
        rows = laps.get(code, [])
        for row_index, row in enumerate(rows):
            end = row.get("endTime")
            if end is None or (row.get("lapTime") is None and row_index == len(rows) - 1):
                continue
            actual = float(np.interp(end, times, values))
            if abs(actual - row["lapNumber"]) > EPSILON and lap_end_failure is None:
                lap_end_failure = (code, row["lapNumber"], actual)
    checks.check("timeline.json: lap ends match laps.json", lap_end_failure is None, str(lap_end_failure) if lap_end_failure else "")
    checks.check("timeline.json: no step exceeds 0.03 laps", large_step is None, str(large_step) if large_step else "")

    positions = timeline.get("positions", {})
    checks.check("timeline.json: positions cover every driver", set(positions) == set(drivers), "position driver codes differ")
    unordered = next((code for code, changes in positions.items() if any(b[0] < a[0] for a, b in zip(changes, changes[1:]))), None)
    checks.check("timeline.json: official positions are in time order", unordered is None, str(unordered) if unordered else "")
    wrong_ends = [
        d["code"]
        for d in race.get("drivers", [])
        if d.get("finish") is not None and positions.get(d["code"]) and positions[d["code"]][-1][1] != d["finish"]
    ]
    checks.check("timeline.json: final official position matches finish", not wrong_ends, ", ".join(wrong_ends))

    offsets = timeline.get("gridOffsets", {})

    checks.check("timeline.json: grid offsets cover every driver", set(offsets) == set(drivers), "grid offset driver codes differ")

    checks.check("timeline.json: grid offsets are small and non-negative", all(0 <= value <= 0.1 for value in offsets.values()), "a grid offset is out of range")


def track_checks(track: dict[str, Any], checks: Checks) -> None:
    points = track.get("points", [])
    width = track.get("width")
    height = track.get("height")
    closed = bool(points) and math.dist(points[0], points[-1]) <= 15
    checks.check("track.json: outline closes", closed, f"endpoints are {math.dist(points[0], points[-1]) if points else 'missing'} apart")
    inside = all(0 <= point[0] <= width and 0 <= point[1] <= height for point in points) if isinstance(width, (int, float)) and isinstance(height, (int, float)) else False
    checks.check("track.json: points are inside bounds", inside, "point outside width × height")
    corners = track.get("corners", [])
    at_values = [corner.get("at") for corner in corners]
    corners_ok = all(isinstance(at, (int, float)) and 0 <= at <= 1 for at in at_values) and all(a < b for a, b in zip(at_values, at_values[1:]))
    checks.check("track.json: corner positions increase", corners_ok, "corner at values are invalid or out of order")


def moments_checks(race: dict[str, Any], laps: dict[str, list[dict[str, Any]]], moments: list[dict[str, Any]], config: Any, checks: Checks) -> None:
    expected = list(config.moments)
    ids_ok = len(moments) == len(expected) and [moment.get("id") for moment in moments] == [moment.id for moment in expected]
    checks.check("moments.json: ids and order match YAML", ids_ok, "moment list differs from config")
    focus = race["focusDriver"]
    focus_laps = {row["lapNumber"]: row for row in laps.get(focus, [])}
    time_failure = None
    position_failure = None
    handled = 0
    focus_grid = next(driver["grid"] for driver in race["drivers"] if driver["code"] == focus)
    non_starters_ahead = sum(1 for driver in race["drivers"] if 0 < driver["grid"] < focus_grid and str(driver["status"]).lower() in DNS_STATUSES)
    for output, expected_moment in zip(moments, expected):
        lap = math.floor(expected_moment.lap)
        if lap == 0:
            expected_before = focus_grid - handled
            expected_after = expected_before - 1
            handled += 1
            start = end = 0
        else:
            row = focus_laps.get(lap)
            previous = focus_laps.get(lap - 1)
            if row is None:
                time_failure = (expected_moment.id, f"missing lap {lap}")
                continue
            start, end = row["startTime"], row["endTime"]
            expected_before = previous["position"] if previous is not None else focus_grid - non_starters_ahead
            expected_after = row["position"]
        if not (start <= output.get("time", math.nan) <= end):
            time_failure = (expected_moment.id, output.get("time"), start, end)
        if output.get("positionBefore") != expected_before or output.get("positionAfter") != expected_after:
            position_failure = (expected_moment.id, output.get("positionBefore"), output.get("positionAfter"), expected_before, expected_after)
    checks.check("moments.json: times are inside focus-driver laps", time_failure is None, str(time_failure) if time_failure else "")
    checks.check("moments.json: positions match laps.json", position_failure is None, str(position_failure) if position_failure else "")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)

    race_id = sys.argv[1]
    checks = Checks()
    output_dir = OUTPUT_DIR / race_id
    race = read_json(output_dir / "race.json", checks)
    laps = read_json(output_dir / "laps.json", checks)
    timeline = read_json(output_dir / "timeline.json", checks)
    track = read_json(output_dir / "track.json", checks)
    moments = read_json(output_dir / "moments.json", checks)

    if any(value is None for value in (race, laps, timeline, track, moments)):
        checks.summary()
        sys.exit(1)

    try:
        config = load_race_config(race_id)
    except (OSError, ValueError, SystemExit) as error:
        checks.check("YAML: readable race config", False, str(error))
        checks.summary()
        sys.exit(1)

    driver_rows(race, laps, checks)
    timeline_checks(race, laps, timeline, checks)
    track_checks(track, checks)
    moments_checks(race, laps, moments, config, checks)
    checks.summary()

    if checks.failed:
        sys.exit(1)
