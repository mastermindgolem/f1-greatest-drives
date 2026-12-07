from fastf1.core import Session
from models import RaceConfig, RaceMeta, Driver, TrackStatusList, SuspensionList

def build_meta(
    session: Session,
    config: RaceConfig,
    race_duration: float,
    track_status_list: TrackStatusList,
    suspension_list: SuspensionList,
) -> RaceMeta:
    laps = session.laps

    meta = RaceMeta(
        id=config.id,
        title=config.title,
        year=config.year,
        event=config.event,
        circuit=config.circuit,
        session=config.session,
        date=session.date.strftime("%Y-%m-%d"),
        focusDriver=config.focusDriver,
        fastestLapToasts=config.fastestLapToasts,
        totalLaps=session.total_laps,
        drivers=[],
        raceDuration=race_duration,
        trackStatus=track_status_list,
        suspensions=suspension_list,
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
