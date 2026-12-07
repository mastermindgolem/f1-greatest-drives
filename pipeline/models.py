from dataclasses import dataclass, fields
from typing import Literal, NotRequired, TypeAlias, TypedDict

SessionCode = Literal["FP1", "FP2", "FP3", "SQ", "Q", "R", "S"]
SESSION_CODES = ("FP1", "FP2", "FP3", "SQ", "Q", "R", "S")

StatusCode = Literal["VSC", "SC", "RED"]

TyreCompound = Literal["SOFT", "MEDIUM", "HARD", "INTERMEDIATE", "WET"]

@dataclass(frozen=True)
class RaceConfig:
    id: str
    title: str
    year: int
    event: str
    circuit: str
    session: SessionCode
    focusDriver: str
    fastestLapToasts: bool = False
    videos: tuple["Video", ...] = ()
    moments: tuple["Moment", ...] = ()

    def __post_init__(self):
        if not isinstance(self.year, int):
            raise ValueError(f"year must be an integer, got {self.year!r}")
        if self.session not in SESSION_CODES:
            raise ValueError(f"session must be one of {', '.join(SESSION_CODES)}")
        if not isinstance(self.focusDriver, str) or len(self.focusDriver) != 3 or self.focusDriver.upper() != self.focusDriver:
            raise ValueError(f"focusDriver must be a three-letter uppercase string, got {self.focusDriver!r}")
        if not isinstance(self.fastestLapToasts, bool):
            raise ValueError(f"fastestLapToasts must be true or false, got {self.fastestLapToasts!r}")
        if not isinstance(self.videos, tuple) or not all(isinstance(video, Video) for video in self.videos):
            raise ValueError("videos must be a tuple of video entries")
        if not isinstance(self.moments, tuple) or not all(isinstance(moment, Moment) for moment in self.moments):
            raise ValueError("moments must be a tuple of moment entries")

    @classmethod
    def from_dict(cls, data: dict) -> "RaceConfig":
        known = {f.name for f in fields(cls)}
        unknown = data.keys() - known
        if unknown:
            raise ValueError(f"unknown keys: {', '.join(sorted(unknown))}")
        values = dict(data)
        values["videos"] = _parse_videos(values.get("videos", []))
        values["moments"] = _parse_moments(values.get("moments", []), values["videos"])
        return cls(**values)


@dataclass(frozen=True)
class Video:
    name: str
    id: str
    title: str
    channel: str


@dataclass(frozen=True)
class MomentClip:
    videoId: str
    segments: tuple[tuple[float, float], ...]

    @property
    def start(self) -> float:
        return self.segments[0][0]

    @property
    def end(self) -> float:
        return self.segments[-1][1]

    @property
    def duration(self) -> float:
        return sum(end - start for start, end in self.segments)


GapUnit = Literal["time", "distance"]
GAP_UNITS = ("time", "distance")


@dataclass(frozen=True)
class MomentZoom:
    start: float
    end: float


@dataclass(frozen=True)
class Moment:
    id: int
    lap: int | float
    title: str
    text: str
    clip: MomentClip | None = None
    corner: int | None = None
    driver: str | None = None
    speed: float | None = None
    endLap: int | None = None
    endCorner: int | None = None
    hold: bool = False
    clipOffset: float | None = None
    driverHighlight: tuple[str, ...] = ()
    gapUnit: GapUnit | None = None
    zoom: MomentZoom | Literal[False] | None = None
    follow: bool = False


def _is_driver_code(value: object) -> bool:
    return isinstance(value, str) and len(value) == 3 and value.upper() == value


def _is_number(value: object) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _parse_zoom(raw: object, index: int) -> MomentZoom | Literal[False] | None:
    if raw is None or raw is True:
        return None
    if raw is False:
        return False
    if not isinstance(raw, dict) or set(raw) != {"from", "to"}:
        raise ValueError(f"moments[{index}].zoom must be false or a mapping with from and to")
    start, end = raw["from"], raw["to"]
    if not _is_number(start) or not _is_number(end) or not (0 <= start < 1 and 0 <= end < 1):
        raise ValueError(f"moments[{index}].zoom from and to must be lap fractions in [0, 1)")
    return MomentZoom(start=float(start), end=float(end))


def _parse_clip_segment(raw: dict, index: int) -> tuple[float, float]:
    start, end = raw.get("start"), raw.get("end")
    if not _is_number(start) or not _is_number(end):
        raise ValueError(f"moments[{index}].clip start and end must be numbers")
    if start is None or end is None:
        raise ValueError(f"moments[{index}].clip start and end must be numbers")
    if start >= end:
        raise ValueError(f"moments[{index}].clip start must be less than end")
    return float(start), float(end)


def _parse_videos(raw: object) -> tuple[Video, ...]:
    if not isinstance(raw, list):
        raise ValueError("videos must be a list")
    videos: list[Video] = []
    names: set[str] = set()
    for index, item in enumerate(raw):
        if not isinstance(item, dict):
            raise ValueError(f"videos[{index}] must be a mapping")
        known = {"name", "id", "title", "channel"}
        unknown = item.keys() - known
        if unknown:
            raise ValueError(f"videos[{index}] has unknown keys: {', '.join(sorted(unknown))}")
        missing = known - item.keys()
        if missing:
            raise ValueError(f"videos[{index}] missing required keys: {', '.join(sorted(missing))}")
        if not all(isinstance(item[key], str) for key in ("name", "id", "title", "channel")):
            raise ValueError(f"videos[{index}] name, id, title and channel must be strings")
        if item["name"] in names:
            raise ValueError(f"videos[{index}].name must be unique; {item['name']} is repeated")
        names.add(item["name"])
        videos.append(Video(name=item["name"], id=item["id"], title=item["title"], channel=item["channel"]))
    return tuple(videos)


def _parse_moments(raw: object, videos: tuple[Video, ...]) -> tuple[Moment, ...]:
    if not isinstance(raw, list):
        raise ValueError("moments must be a list")
    moments: list[Moment] = []
    seen_ids: set[int] = set()
    for index, item in enumerate(raw):
        if not isinstance(item, dict):
            raise ValueError(f"moments[{index}] must be a mapping")
        required = {"id", "lap", "title", "text"}
        missing = required - item.keys()
        if missing:
            raise ValueError(f"moments[{index}] missing required keys: {', '.join(sorted(missing))}")
        if not isinstance(item["id"], int) or isinstance(item["id"], bool):
            raise ValueError(f"moments[{index}].id must be an integer")
        if item["id"] in seen_ids:
            raise ValueError(f"moments[{index}].id must be unique; {item['id']} is repeated")
        seen_ids.add(item["id"])
        lap = item["lap"]
        if isinstance(lap, bool) or not isinstance(lap, (int, float)) or lap < 0:
            raise ValueError(f"moments[{index}].lap must be a non-negative number")
        if lap != int(lap) and lap < 1:
            raise ValueError(f"moments[{index}].lap: decimal laps must be >= 1 (lap 0 is pre-race)")
        if lap != int(lap) and item.get("corner") is not None:
            raise ValueError(f"moments[{index}] cannot have both a decimal lap and a corner")
        if not isinstance(item["title"], str) or not isinstance(item["text"], str):
            raise ValueError(f"moments[{index}].title and text must be strings")

        end_lap = item.get("endLap")
        if end_lap is not None and (not isinstance(end_lap, int) or isinstance(end_lap, bool) or end_lap < 0):
            raise ValueError(f"moments[{index}].endLap must be a non-negative integer")

        end_corner = item.get("endCorner")
        if end_corner is not None and (not isinstance(end_corner, int) or isinstance(end_corner, bool)):
            raise ValueError(f"moments[{index}].endCorner must be an integer")
        if end_corner is not None and end_lap is None:
            raise ValueError(f"moments[{index}].endCorner requires endLap")

        speed = item.get("speed")
        if speed is not None and (not isinstance(speed, (int, float)) or isinstance(speed, bool) or speed <= 0):
            raise ValueError(f"moments[{index}].speed must be a positive number")

        driver = item.get("driver")
        if driver is not None and (not isinstance(driver, str) or len(driver) != 3 or driver.upper() != driver):
            raise ValueError(f"moments[{index}].driver must be a three-letter uppercase string")

        corner = item.get("corner")
        if corner is not None and (not isinstance(corner, int) or isinstance(corner, bool)):
            raise ValueError(f"moments[{index}].corner must be an integer")
        clip_offset = item.get("clipOffset")
        if clip_offset is not None and (not isinstance(clip_offset, (int, float)) or isinstance(clip_offset, bool) or clip_offset < 0):
            raise ValueError(f"moments[{index}].clipOffset must be a non-negative number")
        if clip_offset is not None and "clip" not in item:
            raise ValueError(f"moments[{index}].clipOffset requires a clip")
        hold = item.get("hold")
        if hold is not None and (not isinstance(hold, bool)):
            raise ValueError(f"moments[{index}].hold must be a boolean")
        if hold is None:
            hold = False

        highlight = item.get("driverHighlight", [])
        if not isinstance(highlight, list) or not all(_is_driver_code(code) for code in highlight):
            raise ValueError(f"moments[{index}].driverHighlight must be a list of three-letter uppercase codes")

        gap_unit = item.get("gapUnit")
        if gap_unit is not None and gap_unit not in GAP_UNITS:
            raise ValueError(f"moments[{index}].gapUnit must be one of {', '.join(GAP_UNITS)}")

        zoom = _parse_zoom(item.get("zoom"), index)

        follow = item.get("follow", False)
        if not isinstance(follow, bool):
            raise ValueError(f"moments[{index}].follow must be a boolean")
        if follow and zoom is not None:
            raise ValueError(f"moments[{index}] cannot have both follow and zoom")

        lap = int(lap) if lap == int(lap) else float(lap)

        clip = None
        if "clip" in item:
            raw_clip = item["clip"]
            if not isinstance(raw_clip, dict):
                raise ValueError(f"moments[{index}].clip must be a mapping")
            if "video" in raw_clip:
                video_name = raw_clip["video"]
                if not isinstance(video_name, str):
                    raise ValueError(f"moments[{index}].clip.video must be a string")
                matching_videos = [video for video in videos if video.name == video_name]
                if not matching_videos:
                    raise ValueError(f"moments[{index}].clip.video refers to unknown video {video_name!r}")
                video_id = matching_videos[0].id
            elif "videoId" in raw_clip:
                video_id = raw_clip["videoId"]
                if not isinstance(video_id, str):
                    raise ValueError(f"moments[{index}].clip.videoId must be a string")
            elif "index" in raw_clip:
                video_index = raw_clip["index"]
                if not isinstance(video_index, int) or isinstance(video_index, bool) or not 0 <= video_index < len(videos):
                    raise ValueError(f"moments[{index}].clip.index must refer to a listed video")
                video_id = videos[video_index].id
            else:
                raise ValueError(f"moments[{index}].clip requires videoId")
            if "segments" in raw_clip:
                raw_segments = raw_clip["segments"]
                if "start" in raw_clip or "end" in raw_clip:
                    raise ValueError(f"moments[{index}].clip cannot have both segments and start/end")
                if not isinstance(raw_segments, list) or not raw_segments or not all(isinstance(s, dict) for s in raw_segments):
                    raise ValueError(f"moments[{index}].clip.segments must be a non-empty list of start/end mappings")
            else:
                raw_segments = [raw_clip]
            segments = tuple(_parse_clip_segment(segment, index) for segment in raw_segments)
            clip = MomentClip(videoId=video_id, segments=segments)
        moments.append(Moment(
            id=item["id"], 
            lap=lap, 
            title=item["title"], 
            text=item["text"], 
            clip=clip, 
            corner=corner, 
            driver=driver, 
            speed=float(speed) if speed is not None else None,
            endLap=end_lap, 
            endCorner=end_corner, hold=hold, 
            clipOffset=float(clip_offset) if clip_offset is not None else None, 
            driverHighlight=tuple(highlight), 
            gapUnit=gap_unit, 
            zoom=zoom,
            follow=follow))
    return tuple(moments)

class Driver(TypedDict):
    code: str
    number: int
    name: str
    team: str
    teamColor: str
    grid: int
    finish: int | None
    classified: str
    status: str
    laps: int

class TrackStatus(TypedDict):
    type: StatusCode
    start: float
    end: float

TrackStatusList = list[TrackStatus]

class Suspension(TypedDict):
    start: float
    end: float

SuspensionList = list[Suspension]

class RaceMeta(TypedDict):
    id: str
    title: str
    year: int
    event: str
    circuit: str
    session: SessionCode
    date: str
    focusDriver: str
    fastestLapToasts: bool
    totalLaps: int
    drivers: list[Driver]
    raceDuration: float
    trackStatus: TrackStatusList
    suspensions: SuspensionList


class MomentClipOutput(TypedDict):
    videoId: str
    start: float
    end: float
    duration: float
    title: str
    channel: str

MomentZoomOutput = TypedDict("MomentZoomOutput", {"from": float, "to": float})


class MomentOutput(TypedDict):
    id: int
    lap: int | float
    title: str
    text: str
    time: float
    positionBefore: int
    positionAfter: int
    clip: NotRequired[MomentClipOutput]
    corner: NotRequired[int]
    speed: NotRequired[float]
    endTime: NotRequired[float]
    hold: NotRequired[bool]
    clipOffset: NotRequired[float]
    driver: NotRequired[str]
    driverHighlight: NotRequired[list[str]]
    gapUnit: NotRequired[GapUnit]
    zoom: NotRequired[MomentZoomOutput | Literal[False]]
    follow: NotRequired[bool]


MomentOutputList = list[MomentOutput]


class TrackCorner(TypedDict):
    number: int
    letter: str
    x: float
    y: float
    at: float


class Track(TypedDict):
    width: int
    height: int
    lapLength: float
    points: list[list[float]]
    corners: list[TrackCorner]


class Timeline(TypedDict):
    step: float
    start: float
    drivers: dict[str, list[float]]
    positions: dict[str, list[list[float]]]
    gridOffsets: dict[str, float]


class LapRow(TypedDict):
    lapNumber: int
    position: int | None
    startTime: float | None
    endTime: float | None
    lapTime: float | None
    compound: TyreCompound | None
    tyreLife: int | None
    stint: int | None
    pitIn: bool
    pitOut: bool
    trackStatus: str

LapData: TypeAlias = dict[str, list[LapRow]]
