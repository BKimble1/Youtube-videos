"""Explicit replacements for queued episodes."""

REPLACEMENTS = {
    "2026-12-08": {
        "revision": 2,
        "previous_video_id": "7exQx8zC7aU",
        "brief": "RECUT_2026-12-08.md",
    },
    "2026-12-09": {
        "revision": 2,
        "previous_video_id": "2Kw6Zy0C3EI",
        "brief": "RECUT_2026-12-09.md",
    },
}


def slot_key(day):
    replacement = REPLACEMENTS.get(day)
    return f"{day}-r{replacement['revision']}" if replacement else day
