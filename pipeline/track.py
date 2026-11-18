import math
from fastf1.core import Session, Lap

import numpy as np

from models import Track, TrackCorner


TRACK_WIDTH = 1000
POINT_SPACING = 15


def _clean_lap(session: Session, driver: str) -> Lap | None:
    laps = session.laps.pick_drivers(driver)
    if laps.empty:
        laps = session.laps
    laps = laps[laps["LapTime"].notna()]
    laps = laps[laps["PitInTime"].isna() & laps["PitOutTime"].isna()]
    lap = laps.pick_fastest()
    if lap is None:
        raise ValueError("No clean lap with telemetry was found")
    return lap


def _rotate(x: np.ndarray, y: np.ndarray, degrees: float) -> tuple[np.ndarray, np.ndarray]:
    angle = math.radians(degrees)
    cos_angle = math.cos(angle)
    sin_angle = math.sin(angle)
    return x * cos_angle - y * sin_angle, x * sin_angle + y * cos_angle



def build_track(session: Session, driver: str) -> Track:
    lap = _clean_lap(session, driver)
    if lap is None:
        raise ValueError("No clean lap with telemetry was found")
    telemetry = lap.get_telemetry()
    telemetry = telemetry.dropna(subset=["X", "Y", "Distance"])
    telemetry = telemetry[telemetry["Distance"].diff().fillna(1) >= 0]
    if telemetry.empty:
        raise ValueError("Clean lap telemetry has no X, Y, and Distance samples")

    distance = telemetry["Distance"].to_numpy(dtype=float)
    x = telemetry["X"].to_numpy(dtype=float)
    y = telemetry["Y"].to_numpy(dtype=float)
    circuit_info = session.get_circuit_info()
    if circuit_info is None:
        raise ValueError("Circuit info is not available")
    rotation = float(circuit_info.rotation)
    x, y = _rotate(x, y, rotation)
    y = -y
    x_min = float(x.min())
    y_min = float(y.min())
    x_range = float(x.max() - x_min)
    y_range = float(y.max() - y_min)
    height = max(1, round(TRACK_WIDTH * y_range / x_range))
    scale = TRACK_WIDTH / x_range

    sample_indices = [0]
    next_distance = distance[0] + POINT_SPACING
    for index, sample_distance in enumerate(distance[1:], start=1):
        if sample_distance >= next_distance:
            sample_indices.append(index)
            next_distance = sample_distance + POINT_SPACING
    if sample_indices[-1] != len(distance) - 1:
        sample_indices.append(len(distance) - 1)

    points = [
        [round(float((x[index] - x_min) * scale), 2), round(float((y[index] - y_min) * scale), 2)]
        for index in sample_indices
    ]
    if math.dist(points[0], points[-1]) > POINT_SPACING * scale:
        points.append(points[0])

    lap_length = float(distance[-1])
    corners: list[TrackCorner] = []
    corner_data = circuit_info.corners
    corner_x = corner_data["X"].to_numpy(dtype=float)
    corner_y = corner_data["Y"].to_numpy(dtype=float)
    corner_distance = corner_data["Distance"].to_numpy(dtype=float)
    corner_numbers = corner_data["Number"].to_numpy(dtype=int)
    corner_letters = corner_data["Letter"].astype(str).tolist()
    corner_x, corner_y = _rotate(corner_x, corner_y, rotation)
    corner_y = -corner_y
    for index in range(len(corner_numbers)):
        corners.append({
            "number": int(corner_numbers[index]),
            "letter": corner_letters[index],
            "x": round(float((corner_x[index] - x_min) * scale), 2),
            "y": round(float((corner_y[index] - y_min) * scale), 2),
            "at": round(float(corner_distance[index]) / lap_length, 5),
        })

    return {
        "width": TRACK_WIDTH,
        "height": height,
        "lapLength": round(lap_length, 2),
        "points": points,
        "corners": corners,
    }
