from fastf1.core import Session
import pandas as pd
from timebase import get_race_time
from typing import cast

from models import LapRow, LapData, TyreCompound

MOVING_KMH = 5
MIN_UNRECORDED_SECONDS = 10


def _value_or_none(value, cast_type):
    if pd.isnull(value):
        return None
    return cast_type(value)

def _get_time_or_none(value, race_start):
    if pd.isna(value):
        return None
    return max(0, get_race_time(race_start, value))

def build_laps(session: Session, race_start: float) -> LapData:
    laps: LapData = {}
    for driver in session.drivers:
        driver = session.get_driver(driver).Abbreviation
        driver_laps = session.laps.pick_drivers(driver)
        
        laps[driver] = []
        for _, lap in driver_laps.iterlaps():
            lap_row = LapRow(
                lapNumber=int(lap["LapNumber"]),
                position=_value_or_none(lap["Position"], int),
                startTime=_get_time_or_none(lap["LapStartTime"], race_start),
                endTime=_get_time_or_none(lap["Time"], race_start),
                lapTime=_get_time_or_none(lap["LapTime"], 0),
                compound=cast(TyreCompound, _value_or_none(lap["Compound"], str)),
                tyreLife=_value_or_none(lap["TyreLife"], int),
                stint=_value_or_none(lap["Stint"], int),
                pitIn=not pd.isna(lap["PitInTime"]),
                pitOut=not pd.isna(lap["PitOutTime"]),
                trackStatus=lap["TrackStatus"],
            )
            laps[driver].append(lap_row)

        _append_unrecorded_final_lap(session, driver, laps[driver], race_start)

    return laps


def _append_unrecorded_final_lap(session: Session, driver: str, rows: list[LapRow], race_start: float) -> None:
    status = str(session.get_driver(driver)["Status"])
    if not rows or status == "Finished" or status.startswith("+"):
        return
    last = rows[-1]
    if last["endTime"] is None:
        return

    car_data = session.car_data[session.get_driver(driver)["DriverNumber"]]
    times = car_data["SessionTime"].dt.total_seconds().to_numpy() - race_start
    moving = times[(car_data["Speed"].to_numpy() > MOVING_KMH) & (times > last["endTime"])]
    if not len(moving) or moving[-1] - last["endTime"] < MIN_UNRECORDED_SECONDS:
        return

    rows.append(LapRow(
        lapNumber=last["lapNumber"] + 1,
        position=last["position"],
        startTime=last["endTime"],
        endTime=round(float(moving[-1]), 3),
        lapTime=None,
        compound=last["compound"],
        tyreLife=None if last["tyreLife"] is None else last["tyreLife"] + 1,
        stint=last["stint"],
        pitIn=False,
        pitOut=False,
        trackStatus=last["trackStatus"],
    ))
