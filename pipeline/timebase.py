import pandas as pd
from fastf1.core import Session

EPSILON = 1e-2

def get_race_start(session: Session) -> float:
    laps = session.laps
    lap1s = laps[laps["LapNumber"] == 1]
    race_starts = lap1s["Time"] - lap1s["LapTime"]
    if (race_starts.max() - race_starts.min()).total_seconds() < EPSILON:
        return round(pd.Timedelta(race_starts.mean()).total_seconds(), 3)
    raise ValueError("Race start times are not consistent")

def get_race_time(race_start: float, timestamp: pd.Timedelta) -> float:
    return round(timestamp.total_seconds() - race_start, 3)

def get_race_duration(session: Session, race_start: float) -> float:
    winner = session.results[session.results["ClassifiedPosition"] == "1"].iloc[0]["Abbreviation"]
    winner_last_lap = session.laps[session.laps["Driver"] == winner].iloc[-1]
    return get_race_time(race_start, winner_last_lap["Time"])
