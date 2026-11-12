from fastf1.core import Session
from models import RaceConfig, RaceMeta, Driver
from timebase import get_race_time

def build_meta(session: Session, config: RaceConfig, race_start: float) -> RaceMeta:
    laps = session.laps
    winner = session.results[session.results["ClassifiedPosition"] == "1"].iloc[0]["Abbreviation"]
    winner_last_lap = laps[laps["Driver"] == winner].iloc[-1]
    race_duration = get_race_time(race_start, winner_last_lap["Time"])

    meta = RaceMeta(
        id=config.id,
        title=config.title,
        year=config.year,
        event=config.event,
        circuit=config.circuit,
        session=config.session,
        date=session.date.strftime("%Y-%m-%d"),
        focusDriver=config.focusDriver,
        totalLaps=session.total_laps,
        drivers=[],
        raceDuration=race_duration,
    )

    for driver_no in session.drivers:
        driver_session = session.get_driver(driver_no)
        team_color = driver_session["TeamColor"].upper()
        
        if not team_color.startswith("#"):
            team_color = f"#{team_color}"
        
        try:
            finish_pos = int(driver_session["ClassifiedPosition"])
        except ValueError:
            finish_pos = None
        
        meta["drivers"].append(Driver(
            code=driver_session["Abbreviation"],
            number=int(driver_no),
            name=driver_session["FullName"],
            team=driver_session["TeamName"],
            teamColor=team_color,
            grid=int(driver_session["GridPosition"]),
            finish=finish_pos,
            classified=driver_session["ClassifiedPosition"],
            status=driver_session["Status"],
            laps=len(laps.pick_drivers(driver_no))
        ))
    return meta
