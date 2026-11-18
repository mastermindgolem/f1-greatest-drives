from dataclasses import dataclass, fields
from typing import Literal, TypeAlias, TypedDict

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
    
    def __post_init__(self):
        if not isinstance(self.year, int):
            raise ValueError(f"year must be an integer, got {self.year!r}")
        if self.session not in SESSION_CODES:
            raise ValueError(f"session must be one of {', '.join(SESSION_CODES)}")
        if not isinstance(self.focusDriver, str) or len(self.focusDriver) != 3 or self.focusDriver.upper() != self.focusDriver:
            raise ValueError(f"focusDriver must be a three-letter uppercase string, got {self.focusDriver!r}")

    @classmethod
    def from_dict(cls, data: dict) -> "RaceConfig":
        known = {f.name for f in fields(cls)}
        unknown = data.keys() - known
        if unknown:
            raise ValueError(f"unknown keys: {', '.join(sorted(unknown))}")
        return cls(**data)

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
    totalLaps: int
    drivers: list[Driver]
    raceDuration: float
    trackStatus: TrackStatusList
    suspensions: SuspensionList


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

