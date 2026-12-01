from pathlib import Path
import yaml
from models import RaceConfig

PROJECT_ROOT = Path(__file__).resolve().parents[1]
CACHE_DIR = PROJECT_ROOT / ".cache" / "fastf1"
VIDEO_DIR = PROJECT_ROOT / ".cache" / "videos"
INPUT_DIR = PROJECT_ROOT / "pipeline" / "races"
OUTPUT_DIR = PROJECT_ROOT / "web" / "public" / "data" / "races"
CLIPS_DIR = PROJECT_ROOT / "web" / "public" / "clips"

def load_race_config(race_id: str) -> RaceConfig:
    path = INPUT_DIR / f"{race_id}.yaml"
    
    if not path.exists():
        available_races = sorted(p.stem for p in INPUT_DIR.glob("*.yaml"))
        raise SystemExit(f"No config for {race_id}. Available options are: {', '.join(available_races)}")
    
    with path.open(encoding="utf-8") as f:
        try:
            yaml_config = yaml.safe_load(f)
        except yaml.YAMLError as e:
            raise SystemExit(f"Invalid YAML in {path.stem}: {e}") from None
        if not isinstance(yaml_config, dict):
            raise SystemExit(f"{path.stem} is empty or isn't a set of key: value pairs")
        try:
            config = RaceConfig.from_dict(yaml_config)
        except (TypeError, ValueError) as e:
            raise SystemExit(f"Invalid config in {path.stem}: {e}") from None
    
    if config.id != race_id:
        raise SystemExit(f"Config id ({config.id}) != file name ({race_id})")
    
    return config
