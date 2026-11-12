import fastf1
from config import CACHE_DIR
from models import RaceConfig

def load_session(config: RaceConfig, telemetry: bool = True):
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    
    fastf1.Cache.configure(cache_dir=str(CACHE_DIR))
    
    session = fastf1.get_session(config.year, config.event, config.session)
    session.load(laps=True, telemetry=telemetry, weather=True, messages=True)
    
    return session
