from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[1]
CACHE_DIR = PROJECT_ROOT / ".cache" / "fastf1"
INPUT_DIR = PROJECT_ROOT / "pipeline" / "races"
