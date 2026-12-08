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
    "2026-12-10": {
        "revision": 2,
        "brief": "REVIEW_SHARPSHOOTER.md",
    },
}


def slot_key(day):
    replacement = REPLACEMENTS.get(day)
    return f"{day}-r{replacement['revision']}" if replacement else day


# The two Shorts traded dates. Their original slot IDs still identify the exact
# encrypted packages and YouTube upload claims.
RELEASE_DATES = {"2026-12-08": "2026-12-10", "2026-12-10": "2026-12-08"}


def release_day(day):
    return RELEASE_DATES.get(day, day)
