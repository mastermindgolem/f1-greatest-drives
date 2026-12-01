import warnings

import pandas as pd
from fastf1.core import Session

with warnings.catch_warnings():
    warnings.simplefilter("ignore")
    from fastf1 import api


def build_official_positions(session: Session, race_start: float, end: float) -> dict[str, list[list[float]]]:
    _, stream = api.timing_data(session.api_path)
    codes = dict(zip(session.results["DriverNumber"], session.results["Abbreviation"]))
    stream = stream.assign(t=stream["Time"].dt.total_seconds() - race_start, code=stream["Driver"].map(codes))
    stream = stream.dropna(subset=["code", "Position"])
    stream = stream[stream["t"] <= end].sort_values("t")

    positions: dict[str, list[list[float]]] = {code: [] for code in codes.values()}
    for code, rows in stream.groupby("code"):
        positions[str(code)] = _position_changes(rows)
    return positions


def _position_changes(rows: pd.DataFrame) -> list[list[float]]:
    changes: list[list[float]] = []
    last = None
    for t, position in zip(rows["t"], rows["Position"]):
        if position == last:
            continue
        time = round(max(float(t), 0.0), 1)
        if changes and changes[-1][0] == time:
            changes[-1][1] = int(position)
        else:
            changes.append([time, int(position)])
        last = position
    return changes
