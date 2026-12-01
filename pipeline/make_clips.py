"""Usage : python make_clips.py <race-id>"""

import shutil
import subprocess
import sys
from pathlib import Path
from config import CLIPS_DIR, PROJECT_ROOT, VIDEO_DIR, load_race_config

WIDTH = 854
MAX_HEIGHT = 720


def download_video(video_id: str) -> Path:
    target = VIDEO_DIR / f"{video_id}.mp4"
    if target.exists():
        return target

    VIDEO_DIR.mkdir(parents=True, exist_ok=True)
    command = [
        sys.executable, "-m", "yt_dlp",
        "-f", f"bv*[height<={MAX_HEIGHT}]+ba/b[height<={MAX_HEIGHT}]",
        "--merge-output-format", "mp4",
        "-o", str(target),
        f"https://www.youtube.com/watch?v={video_id}",
    ]
    try:
        subprocess.run(command, check=True)
    except subprocess.CalledProcessError:
        raise SystemExit(f"Could not download video {video_id}") from None
    return target


def cut_clip(source: Path, start: float, end: float, target: Path) -> None:
    command = [
        "ffmpeg", "-y", "-loglevel", "error",
        "-ss", str(start), "-i", str(source), "-t", str(end - start),
        "-c:v", "libx264", "-crf", "28", "-pix_fmt", "yuv420p",
        "-vf", f"scale={WIDTH}:-2",
        "-c:a", "aac", "-b:a", "96k",
        "-movflags", "+faststart",
        str(target),
    ]
    try:
        subprocess.run(command, check=True)
    except subprocess.CalledProcessError:
        raise SystemExit(f"ffmpeg failed on {source.name} {start}-{end}") from None


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    if shutil.which("ffmpeg") is None:
        raise SystemExit("ffmpeg is not installed")

    race_id = sys.argv[1]
    config = load_race_config(race_id)
    output_dir = CLIPS_DIR / race_id
    output_dir.mkdir(parents=True, exist_ok=True)

    for moment in config.moments:
        if moment.clip is None:
            continue
        source = download_video(moment.clip.videoId)
        target = output_dir / f"{moment.id}.mp4"
        cut_clip(source, moment.clip.start, moment.clip.end, target)
        print(f"Saved {target.relative_to(PROJECT_ROOT)}: {target.stat().st_size:,} bytes")
