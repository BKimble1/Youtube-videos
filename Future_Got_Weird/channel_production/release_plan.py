"""Show open production slots in calendar order with time reserved for long episodes."""
import json
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from package import format_for
from revisions import REPLACEMENTS, production_day, slot_key

EAST = ZoneInfo("America/Indiana/Indianapolis")
RELEASE_TIME = time(18)
PREP_BUFFER = timedelta(minutes=15)  # Keep same-day repair eligible until 5:45 p.m.
DAYS_AHEAD = 3


def production_plan(now, read_slot):
    rows = []
    for offset in range(DAYS_AHEAD + 1):
        day = now.date() + timedelta(days=offset)
        target = datetime.combine(day, RELEASE_TIME, EAST)
        if target - now < PREP_BUFFER:
            continue
        slot = production_day(day.isoformat())
        state = read_slot(slot)
        if state["ready"] or state["busy"]:
            continue
        fmt = format_for(date.fromisoformat(slot))
        priority = 0 if offset == 0 else 1 if offset == 1 else 2 if fmt == "long" and offset <= 2 else 3
        rows.append((priority, {
            "release_date": day.isoformat(),
            "production_date": slot,
            "target": target.isoformat(),
            "format": fmt,
            "stage": state["stage"],
        }))
    return [row for _, row in sorted(rows, key=lambda item: item[0])]


def read_status(day):
    from state import snapshot

    _, state = snapshot("refs/heads/claude/fgw-slot-" + slot_key(day))
    return {
        "ready": bool(state.get("ready")),
        "busy": state.get("until", 0) > datetime.now(EAST).timestamp(),
        "stage": state.get("stage", "revision_pending" if day in REPLACEMENTS else "empty"),
    }


if __name__ == "__main__":
    print(json.dumps(production_plan(datetime.now(EAST), read_status), indent=2))
