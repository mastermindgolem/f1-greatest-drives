from fastf1.core import Session

from models import TrackStatusList, SuspensionList, StatusCode
from timebase import get_race_time

def build_status(
    session: Session,
    race_start: float,
    race_duration: float,
) -> tuple[TrackStatusList, SuspensionList]:
    track_status_list: TrackStatusList = []
    suspension_list: SuspensionList = []

    track_status = session.track_status
    session_status = session.session_status

    status_codes: dict[str, StatusCode] = {"4": "SC", "5": "RED", "6": "VSC", "7": "VSC"}
    open_type: StatusCode | None = None
    open_start: float | None = None
    for _, row in track_status.iterrows():
        status = status_codes.get(str(row["Status"]))
        row_time = get_race_time(race_start, row["Time"])
        if status != open_type:
            if open_type is not None and open_start is not None:
                track_status_list.append({"type": open_type, "start": open_start, "end": row_time})
            open_type = status
            open_start = row_time if status is not None else None

    if open_type is not None and open_start is not None:
        track_status_list.append({"type": open_type, "start": open_start, "end": race_duration})

    open_start = None
    for _, row in session_status.iterrows():
        is_suspended = row["Status"] in ["Suspended", "Aborted"]
        row_time = get_race_time(race_start, row["Time"])
        if is_suspended and open_start is None:
            open_start = row_time
        elif not is_suspended and open_start is not None:
            suspension_list.append({"start": open_start, "end": row_time})
            open_start = None

    if open_start is not None:
        suspension_list.append({"start": open_start, "end": race_duration})

    return track_status_list, suspension_list
