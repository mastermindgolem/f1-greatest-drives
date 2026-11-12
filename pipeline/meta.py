from fastf1.core import Session
from models import RaceConfig, RaceMeta, Driver

def build_meta(session: Session, config: RaceConfig) -> RaceMeta:
    meta = RaceMeta(
        id=config.id,
        title=config.title,
        year=config.year,
        event=config.event,
        session=config.session,
        date=session.date.strftime("%Y-%m-%d"),
        focus_driver=config.focusDriver,
        total_laps=session.total_laps,
        drivers=[]
    )
    
    """
        code: str
    number: int
    name: str
    team: str
    team_color: str
    grid: int
    finish: int
    status: str
    laps: int
    """
    
    laps = session.laps
    for driver_no in session.drivers:
        print(driver_no)
        driver = dict()
        driver["number"] = int(driver_no)
        driver_session = session.get_driver(driver_no)
        driver["code"] = driver_session["Abbreviation"]
        driver["name"] = driver_session["FullName"]
        driver["team"] = driver_session["TeamName"]
        driver["team_color"] = driver_session["TeamColor"]
        driver["grid"] = int(driver_session["GridPosition"])
        driver["finish"] = int(driver_session["Position"])
        driver["status"] = driver_session["Status"]
        driver["laps"] = len(laps.pick_drivers(driver_no))
        meta["drivers"].append(Driver(**driver))
    print(meta["drivers"])
        
    
    return meta
