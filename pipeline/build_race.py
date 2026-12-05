"""Usage : python build_race.py <race-id>"""

import json
import fastf1
from config import load_race_config, OUTPUT_DIR, PROJECT_ROOT
from load_session import load_session
import sys
from logging import ERROR
from meta import build_meta
from status import build_status
from laps import build_laps
from timebase import get_race_start, get_race_duration
from track import build_track
from timeline import build_timeline
from moments import build_moments

if __name__ == "__main__":
    fastf1.set_log_level(ERROR)
    
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    race_id = sys.argv[1]
    
    config = load_race_config(race_id)
    session = load_session(config)
    
    race_start = get_race_start(session)
    race_duration = get_race_duration(session, race_start)
    track_status_list, suspension_list = build_status(session, race_start, race_duration)
    meta = build_meta(session, config, race_duration, track_status_list, suspension_list)
    laps = build_laps(session, race_start)
    track = build_track(session, config.focusDriver)
    timeline = build_timeline(session, race_start, laps, track["lapLength"], suspension_list)
    try:
        moments = build_moments(session, config, laps, timeline, track)
    except ValueError as e:
        raise SystemExit(f"Invalid moment data in {race_id}: {e}") from None
    
    output_dir = OUTPUT_DIR / race_id
    output_dir.mkdir(parents=True, exist_ok=True)
    
    race_path = output_dir / "race.json"
    with race_path.open("w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2, ensure_ascii=False)
    print(f"Saved {race_path.relative_to(PROJECT_ROOT)}: {race_path.stat().st_size:,} bytes")
    
    laps_path = output_dir / "laps.json"
    with laps_path.open("w", encoding="utf-8") as f:
        json.dump(laps, f, ensure_ascii=False)
    print(f"Saved {laps_path.relative_to(PROJECT_ROOT)}: {laps_path.stat().st_size:,} bytes")

    track_path = output_dir / "track.json"
    with track_path.open("w", encoding="utf-8") as f:
        json.dump(track, f, ensure_ascii=False, separators=(",", ":"))
    print(f"Saved {track_path.relative_to(PROJECT_ROOT)}: {track_path.stat().st_size:,} bytes")

    timeline_path = output_dir / "timeline.json"
    with timeline_path.open("w", encoding="utf-8") as f:
        json.dump(timeline, f, ensure_ascii=False, separators=(",", ":"))
    print(f"Saved {timeline_path.relative_to(PROJECT_ROOT)}: {timeline_path.stat().st_size:,} bytes")

    moments_path = output_dir / "moments.json"
    with moments_path.open("w", encoding="utf-8") as f:
        json.dump(moments, f, ensure_ascii=False, separators=(",", ":"))
    print(f"Saved {moments_path.relative_to(PROJECT_ROOT)}: {moments_path.stat().st_size:,} bytes")

    print(f"Total Drivers: {len(meta['drivers'])}")
    print(f"Total Laps: {meta['totalLaps']}")
    print(f"Focus Driver: {meta['focusDriver']}")
    print(f"Race Start: {race_start}")
    print(f"Race Duration: {meta['raceDuration']}")
    
    ver_pos_by_lap = [lap['position'] for lap in laps[config.focusDriver]]
    print(f"Focus Driver Positions by Lap: {ver_pos_by_lap}")
