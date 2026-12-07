import math

import numpy as np
from fastf1.core import Session

from models import LapData, Moment, MomentOutput, MomentOutputList, RaceConfig, Timeline, Track, LapRow


def _required_int(value: object, description: str) -> int:
    if value is None or isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"{description} is missing or is not an integer")
    return int(value)


def _corner_at(track: Track, corner_number: int) -> float:
    for corner in track["corners"]:
        if corner["number"] == corner_number:
            return corner["at"]
    raise ValueError(f"unknown corner {corner_number}; it is not present in track.json")


def _time_at_lap_distance(
    timeline: Timeline,
    focus_driver: str,
    lap_row: LapRow,
    lap: int,
    corner_at: float | None,
) -> float:
    start = lap_row["startTime"]
    end = lap_row["endTime"]
    if start is None or end is None:
        raise ValueError(f"lap {lap} has no usable start/end time")

    values = np.asarray(timeline["drivers"][focus_driver], dtype=float)
    times = timeline["start"] + np.arange(len(values), dtype=float) * timeline["step"]
    target = float(lap - 1) + (corner_at if corner_at is not None else 0.0)

    in_lap = (times >= float(start)) & (times <= float(end))
    lap_times = np.r_[float(start), times[in_lap], float(end)]
    lap_values = np.r_[float(lap - 1), values[in_lap], float(lap)]
    order = np.argsort(lap_times, kind="stable")
    lap_times = lap_times[order]
    lap_values = lap_values[order]
    unique_values, unique_indices = np.unique(lap_values, return_index=True)
    if target < unique_values[0] or target > unique_values[-1]:
        raise ValueError(f"lap {lap} does not contain the requested corner distance")

    return float(np.interp(target, unique_values, lap_times[unique_indices]))


def _grid_position_before_start(session: Session, focus_driver: str) -> int:
    focus = session.get_driver(focus_driver)
    focus_grid = _required_int(focus["GridPosition"], "focus driver grid position")
    non_starters_ahead = 0
    for driver_number in session.drivers:
        driver = session.get_driver(driver_number)
        grid = _required_int(driver["GridPosition"], "driver grid position")
        if 0 < grid < focus_grid:
            if str(driver["Status"]).lower() in {"did not start", "withdrawn", "dns"}:
                non_starters_ahead += 1
    return focus_grid - non_starters_ahead


def build_moments(
    session: Session,
    config: RaceConfig,
    laps: LapData,
    timeline: Timeline,
    track: Track,
) -> MomentOutputList:
    total_laps = _required_int(session.total_laps, "session total laps")
    focus_laps = {row["lapNumber"]: row for row in laps.get(config.focusDriver, [])}
    if not focus_laps and config.moments:
        raise ValueError(f"focus driver {config.focusDriver} has no lap data")

    outputs: MomentOutputList = []
    handled_non_starters: list[str] = []
    lap_zero_count = 0

    videos = {video.id: video for video in config.videos}

    for moment in config.moments:
        if moment.lap < 0 or moment.lap >= total_laps + 1:
            raise ValueError(f"moment {moment.id} has lap {moment.lap}; expected 0 to below {total_laps + 1}")
        lap_number = math.floor(moment.lap)
        lap_fraction = moment.lap - lap_number
        if moment.corner is not None:
            if moment.lap == 0:
                raise ValueError(f"moment {moment.id} has a corner on lap 0")
            corner_at = _corner_at(track, moment.corner)
        elif lap_fraction:
            corner_at = lap_fraction
        else:
            corner_at = None

        if moment.endCorner is not None and moment.endLap == 0:
            raise ValueError(f"moment {moment.id} has an endCorner on lap 0")

        moment_driver = moment.driver or config.focusDriver

        output: MomentOutput = {
            "id": moment.id,
            "lap": moment.lap,
            "title": moment.title,
            "text": moment.text,
            "time": 0.0,
            "positionBefore": 0,
            "positionAfter": 0,
        }
        if moment.clip is not None:
            video = videos[moment.clip.videoId]
            output["clip"] = {
                "videoId": moment.clip.videoId,
                "start": moment.clip.start,
                "end": moment.clip.end,
                "duration": moment.clip.duration,
                "title": video.title,
                "channel": video.channel
                }
        if moment.corner is not None:
            output["corner"] = moment.corner
        if moment.speed is not None:
            output["speed"] = moment.speed
        if moment.driver is not None:
            if moment.driver not in laps:
                raise ValueError(f"moment {moment.id} driver {moment.driver} has no lap data")
            output["driver"] = moment.driver
        if moment.hold:
            output["hold"] = True
        if moment.clipOffset is not None:
            output["clipOffset"] = moment.clipOffset
        if moment.driverHighlight:
            missing = [code for code in moment.driverHighlight if not laps.get(code)]
            if missing:
                raise ValueError(f"moment {moment.id} driverHighlight {', '.join(missing)} has no lap data")
            output["driverHighlight"] = list(moment.driverHighlight)
        if moment.gapUnit is not None:
            output["gapUnit"] = moment.gapUnit
        if moment.zoom is False:
            output["zoom"] = False
        elif moment.zoom is not None:
            output["zoom"] = {"from": moment.zoom.start, "to": moment.zoom.end}
        if moment.follow:
            output["follow"] = True

        if moment.lap == 0:
            focus = session.get_driver(config.focusDriver)
            focus_grid = _required_int(focus["GridPosition"], "focus driver grid position")
            if moment.driver is not None:
                driver = session.get_driver(moment_driver)
                grid = _required_int(driver["GridPosition"], f"moment {moment.id} driver grid position")
                if str(driver["Status"]).lower() not in {"did not start", "withdrawn", "dns"}:
                    raise ValueError(f"moment {moment.id} driver {moment_driver} did start")
                if grid >= focus_grid:
                    raise ValueError(f"moment {moment.id} driver {moment_driver} was not ahead of {config.focusDriver} on the grid")
                if moment_driver in handled_non_starters:
                    raise ValueError(f"moment {moment.id} handles driver {moment_driver} more than once")
                handled_non_starters.append(moment_driver)
            before = focus_grid - lap_zero_count
            output["time"] = 0.0
            output["positionBefore"] = before
            output["positionAfter"] = before - 1
            lap_zero_count += 1
        else:
            lap_row = focus_laps.get(lap_number)
            if lap_row is None:
                raise ValueError(f"moment {moment.id} refers to lap {moment.lap}, but {config.focusDriver} has no such lap")
            previous = focus_laps.get(lap_number - 1)
            output["time"] = round(_time_at_lap_distance(timeline, config.focusDriver, lap_row, lap_number, corner_at), 3)
            before = previous["position"] if previous is not None else _grid_position_before_start(session, config.focusDriver)
            output["positionBefore"] = _required_int(before, f"moment {moment.id} position before")
            output["positionAfter"] = _required_int(lap_row["position"], f"moment {moment.id} position after")

        if moment.endLap is not None:
            if moment.endLap > total_laps:
                raise ValueError(f"moment {moment.id} has endLap {moment.endLap}; expected 0..{total_laps}")
            end_row = focus_laps.get(moment.endLap)
            if end_row is None:
                raise ValueError(f"moment {moment.id} refers to endLap {moment.endLap}, but {config.focusDriver} has no such lap")
            end_corner_at = _corner_at(track, moment.endCorner) if moment.endCorner is not None else 1.0
            end_time = round(_time_at_lap_distance(timeline, config.focusDriver, end_row, moment.endLap, end_corner_at), 3)
            if end_time <= output["time"]:
                raise ValueError(f"moment {moment.id} has endTime {end_time} that is not after time {output['time']}")
            output["endTime"] = end_time
        outputs.append(output)
    return outputs
