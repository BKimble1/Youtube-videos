"""Validate the exact rendered cut and seal a release for the channel's publisher."""
import argparse
import base64
import hashlib
import json
import os
import re
import subprocess
import tempfile
from datetime import date
from fractions import Fraction
from pathlib import Path

from nacl.public import PublicKey, SealedBox

from quality import (
    VERSION, check_short_pace, check_thumbnail_report, check_timeline, review_agreement,
    thumbnail_preview,
)
from revisions import release_day
from short_review import check_editorial, check_motion, scan_motion

CHANNEL = "UCMwEt18Des7vNh4T803B-FQ"
OUTBOX = "fgw_outbox"
BLOCK = 16 * 1024 * 1024
CHECKS = {"sources", "rights", "hook", "motion", "art_continuity", "caption_sync",
          "voice_and_mix", "phone", "packaging", "final_export"}


def format_for(day):
    return "long" if day.weekday() in (2, 6) else "short"


def digest(path):
    with open(path, "rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def require(ok, message):
    if not ok:
        raise ValueError(message)


def check_brief(brief, *, require_quality=False):
    day = date.fromisoformat(brief["day"])
    require(brief["day"] == day.isoformat(), "Use YYYY-MM-DD")
    fmt = format_for(day)
    if origin := brief.get("carried_from"):
        require(date.fromisoformat(release_day(origin)) < date.fromisoformat(release_day(brief["day"]))
                and format_for(date.fromisoformat(origin)) == fmt
                and origin == date.fromisoformat(origin).isoformat(),
                "Carry only an earlier slot of the same format")
    require(brief["channel"] == CHANNEL and brief["format"] == fmt, "Wrong channel or format for date")
    for key, limit in (("title", 100), ("description", 5000), ("comment", 10000), ("topic", 250)):
        val = brief[key]
        require(isinstance(val, str) and val.strip() and len(val.encode("utf-8") if key == "description" else val) <= limit, "Invalid " + key)
    require(all(c not in brief["title"] + brief["description"] for c in "<>"), "Invalid metadata character")
    for k in ("made_for_kids", "contains_synthetic_media"):
        require(type(brief[k]) is bool, "Set " + k + " explicitly for this episode")
    require(len(brief["sources"]) >= 1 and all(isinstance(s,str) and s.startswith("https://") for s in brief["sources"]), "Supply primary source links")
    require(re.fullmatch("[a-f0-9]{64}", brief["final_sha256"]), "Invalid master hash")
    version = brief.get("quality_version")
    require(version == VERSION or (version is None and not require_quality), "Use the current release review in BRIEF.md")
    reviews = brief["reviews"]
    minimum = (4 if fmt == "long" else 3) if version is None else 1
    require(isinstance(reviews, list) and len(reviews) >= minimum, "Missing reviewed passes")
    hashes = set()
    for i, review in enumerate(reviews, 1):
        require(review["pass"] == i and re.fullmatch("[a-f0-9]{64}", review["render_sha256"]), "Review numbering or hash missing")
        require(isinstance(review["findings"],list) and review["findings"] and all(isinstance(f,str) and f.strip() for f in review["findings"]), "Add timestamped observations")
        require(review["evidence"] and review["decision"] in ("revise","pass"), "Review needs evidence and decision")
        hashes.add(review["render_sha256"])
    if version is None:
        require(len(hashes) >= 2, "Review at least a draft and the final master")
    elif fmt == "short":
        review_agreement(brief)
        if require_quality or "pacing_review" in brief:
            check_short_pace(brief)
    else:
        check_thumbnail_report(brief)
    require(reviews[-1]["render_sha256"] == brief["final_sha256"] and reviews[-1]["decision"] == "pass", "Review the exact final bytes")
    gates = CHECKS | ({"loop"} if fmt == "short" else {"thumbnail", "native_4k"})
    require(all(brief["gates"].get(k) is True for k in gates) and brief["open_blockers"] == [], "Unresolved final QA")
    return fmt


def validate_media(brief, movie, thumb):
    fmt = check_brief(brief, require_quality=True)
    require(digest(movie) == brief["final_sha256"], "Master changed after review")
    streams = json.loads(subprocess.check_output(["ffprobe","-v","error","-show_streams","-of","json",str(movie)]))["streams"]
    picture = next(s for s in streams if s["codec_type"] == "video")
    sizes = {(3840,2160)} if fmt == "long" else {(1080,1920),(2160,3840)}
    require((picture["width"],picture["height"]) in sizes and picture["codec_name"] == "h264" and Fraction(picture["avg_frame_rate"]) == 30, "Check final dimensions, H.264 and 30 fps")
    require(any(s["codec_name"] == "aac" for s in streams) and float(picture["duration"]) > 0, "Missing AAC or playable duration")
    if fmt == "short":
        require(float(picture["duration"]) <= 180, "Short is over three minutes")
    else:
        require(thumb and thumb.is_file() and thumb.stat().st_size <= 2_000_000, "Supply a thumbnail under 2 MB")
        thumbnail_preview(thumb)
        require(digest(thumb) == brief["thumbnail_review"]["winner_sha256"], "Thumbnail changed after approval")
        require(brief["thumbnail_review"]["proof_sec"] < float(picture["duration"]),
                "Thumbnail proof timecode is outside the actual master")


def pack(brief, movie, thumb, root, public_key):
    validate_media(brief,movie,thumb)
    measurement = None
    if brief["format"] == "short":
        review = check_editorial(brief)
        measurement = scan_motion(movie)
        check_motion(review, measurement)
        check_timeline(review, measurement["duration"])
        check_short_pace(brief, measurement["duration"], measurement["first_change"])
    dest = root / OUTBOX / brief["day"]
    dest.parent.mkdir(parents=True, exist_ok=True)
    require(not dest.exists(), "This slot already has a package")
    box = SealedBox(PublicKey(base64.b64decode(public_key, validate=True)))
    with tempfile.TemporaryDirectory(dir=dest.parent) as directory:
        staged = Path(directory) / "slot"
        staged.mkdir()
        count = 0
        with movie.open("rb") as src:
            while chunk := src.read(BLOCK):
                (staged / f"media-{count:05}.sealed").write_bytes(box.encrypt(chunk))
                count += 1
        manifest = dict(brief, chunks=count)
        if measurement is not None:
            manifest["measured_motion"] = measurement
        if brief["format"] == "long":
            manifest["thumb_sha256"] = digest(thumb)
            (staged / "thumb.sealed").write_bytes(box.encrypt(thumb.read_bytes()))
        (staged / "release.sealed").write_bytes(box.encrypt(json.dumps(manifest,ensure_ascii=False).encode()))
        (staged / ".gitattributes").write_text("*.sealed -filter -diff -merge -text\n",encoding="ascii")
        staged.rename(dest)
    return dest


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("brief",type=Path)
    p.add_argument("movie",type=Path)
    p.add_argument("--thumbnail",type=Path)
    p.add_argument("--root", type=Path, default=Path("."))
    args=p.parse_args()
    print(pack(json.loads(args.brief.read_text(encoding="utf-8")),args.movie,args.thumbnail,args.root,os.environ["FGW_PUBLIC_KEY"]))
