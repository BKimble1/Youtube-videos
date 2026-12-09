"""Collect like-for-like public Shorts observations through the existing YouTube API."""
import json
import re
import subprocess
from datetime import date, datetime, timedelta, timezone

from package import format_for
from short_review import BENCHMARKS

REF = "refs/heads/claude/fgw-public-performance"
FILE = "shorts.json"
WINDOWS = (48, 168)
WINDOW_DRIFT = 24
MAX_AGE = timedelta(days=14)


def git(*args, data=None):
    return subprocess.check_output(["git", *args], input=data)


def read_feedback():
    head = git("ls-remote", "origin", REF).decode().split()
    if not head:
        return None, []
    git("fetch", "--quiet", "--no-tags", "--depth=1", "--filter=blob:none", "origin", REF)
    fetched = git("rev-parse", "FETCH_HEAD").decode().strip()
    return fetched, json.loads(git("show", f"{fetched}:{FILE}"))["observations"]


def time_from(stamp):
    return datetime.fromisoformat(stamp.replace("Z", "+00:00"))


def is_fgw_short(video):
    if video["id"] in BENCHMARKS:
        return True
    for tag in video["snippet"].get("tags", []):
        match = re.fullmatch(r"fgw-slot-(\d{4}-\d{2}-\d{2})(?:-r\d+)?", tag)
        if match:
            try:
                return format_for(date.fromisoformat(match.group(1))) == "short"
            except ValueError:
                return False
    return False


def update_observations(items, previous, now):
    videos = {
        v["id"]: v for v in items
        if v["status"]["privacyStatus"] == "public" and is_fgw_short(v)
    }
    kept = [
        row for row in previous if row["id"] in videos
        and now - time_from(row["observed_at"]) < MAX_AGE
    ]
    seen = {(row["id"], row["window_hours"]) for row in kept}
    for ident, video in videos.items():
        since = now - time_from(video["snippet"]["publishedAt"])
        stats = video.get("statistics", {})
        if stats.get("viewCount") is None:
            continue
        for hours in WINDOWS:
            if (ident, hours) in seen or not timedelta(hours=hours) <= since < timedelta(hours=hours + WINDOW_DRIFT):
                continue
            kept.append({
                "id": ident,
                "window_hours": hours,
                "observed_at": now.isoformat(),
                "published_at": video["snippet"]["publishedAt"],
                "views": int(stats["viewCount"]),
                "likes": int(stats["likeCount"]) if stats.get("likeCount") is not None else None,
            })
    return kept


def refresh_feedback(items, now):
    head, old = read_feedback()
    rows = update_observations(items, old, now)
    if rows == old and head:
        return
    record = json.dumps({"source": "YouTube Data API", "observations": rows}, indent=2).encode()
    blob = git("hash-object", "-w", "--stdin", data=record).decode().strip()
    tree = git("mktree", data=f"100644 blob {blob}\t{FILE}\n".encode()).decode().strip()
    # Publish a single current snapshot with no parent. Do not accumulate a
    # repository history of stale analytics records.
    commit = git("-c", "user.name=FGW delivery", "-c", "user.email=fgw@users.noreply.github.com",
                 "commit-tree", tree, "-m", "Refresh public Shorts observations").decode().strip()
    git("push", "--quiet", f"--force-with-lease={REF}:{head or ''}", "origin", f"{commit}:{REF}")


if __name__ == "__main__":
    _, rows = read_feedback()
    now = datetime.now(timezone.utc)
    rows = [row for row in rows if now - time_from(row["observed_at"]) < MAX_AGE]
    print(json.dumps({"source": "YouTube Data API", "observations": rows}, indent=2))
