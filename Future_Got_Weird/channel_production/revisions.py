"""Explicit replacements for queued episodes."""

REPLACEMENTS = {
    "2026-12-08": {
        "revision": 5,
        "previous_video_id": "7exQx8zC7aU",
        "hold_revisions": [4, 3],
        "brief": "SHORT_RECHECK.md",
        "recheck": True,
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
    "2026-12-11": {
        "revision": 5,
        "hold_revisions": [4, 3, 2],
        "brief": "SHORT_RECHECK.md",
        "recheck": True,
    },
    "2026-12-12": {
        "revision": 4,
        "hold_revisions": [3, 2, 1],
        "brief": "SHORT_RECHECK.md",
        "recheck": True,
    },
}


def revision_key(day, revision):
    return f"{day}-r{revision}" if revision > 1 else day


def slot_key(day):
    return revision_key(day, REPLACEMENTS.get(day, {}).get("revision", 1))


# The two Shorts traded dates. Their original slot IDs still identify the exact
# encrypted packages and YouTube upload claims.
RELEASE_DATES = {"2026-12-08": "2026-12-10", "2026-12-10": "2026-12-08"}


def release_day(day):
    return RELEASE_DATES.get(day, day)


def production_day(day):
    """Return the branch date for a calendar release date."""
    return next((source for source, target in RELEASE_DATES.items() if target == day), day)
