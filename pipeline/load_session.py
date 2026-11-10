import fastf1
from config import CACHE_DIR
from logging import ERROR

def load_session(config: dict, telemetry: bool = True):
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    
    fastf1.Cache.configure(cache_dir=str(CACHE_DIR))
    
    session = fastf1.get_session(config["year"], config["event"], config["session"])
    session.load(laps=True, telemetry=telemetry, weather=True, messages=True)
    
    return session

session_config = {
    "year": 2024,
    "event": "São Paulo Grand Prix",
    "session": "R"
}

if __name__ == "__main__":
    fastf1.set_log_level(ERROR)
    session_data = load_session(session_config, True)
    print(session_data.results[["Abbreviation", "GridPosition", "Position"]])
