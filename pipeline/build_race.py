"""Usage : python build_race.py <race-id>"""

import fastf1
from config import load_race_config
from load_session import load_session
import sys
from logging import ERROR
from meta import build_meta

if __name__ == "__main__":
    fastf1.set_log_level(ERROR)
    
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    race_id = sys.argv[1]
    
    config = load_race_config(race_id)
    session = load_session(config)
    
    meta = build_meta(session, config)
