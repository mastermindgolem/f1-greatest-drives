from fastf1.core import Session
import pandas as pd
from timebase import get_race_time
from typing import cast

from models import LapRow, LapData, TyreCompound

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

    return laps
