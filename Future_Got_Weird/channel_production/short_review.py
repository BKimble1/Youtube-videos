"""Review the rendered Short's editorial evidence and measure visible image change."""
import argparse
import json
import math
import re
import shutil
import subprocess

from imageio_ffmpeg import get_ffmpeg_exe
from PIL import Image, ImageChops

BENCHMARKS = {
    "92dBeeGwak8": "Eyeball Swarm",
    "178IMgSzAng": "BIOSENTER",
    "3CGFDMe4rkM": "Eel Escape",
}
BEATS = ("hook", "mechanism", "weakest_second", "payoff")
FPS = 10
SIZE = (128, 176)
PIXELS = math.prod(SIZE)
MIN_CHANGED_PIXELS = math.ceil(PIXELS * 0.004)


def need(condition, message):
    if not condition:
        raise ValueError(message)


def seconds(value):
    return type(value) in (int, float) and math.isfinite(value) and value >= 0


def observation(value):
    return isinstance(value, str) and bool(value.strip())


def sha(value):
    return isinstance(value, str) and bool(re.fullmatch(r"[a-f0-9]{64}", value))


def scan_motion(movie):
    # Top captions and the outer edges are excluded. The pixel signal flags holds
    # for inspection. It cannot recognize a meaningful scene change.
    frames = subprocess.check_output([
        shutil.which("ffmpeg") or get_ffmpeg_exe(),
        "-v", "error", "-xerror", "-i", str(movie), "-an", "-sn",
        "-vf", "fps=10,scale=144:256:flags=area,crop=128:176:8:56,format=gray",
        "-c:v", "rawvideo", "-threads:v", "1", "-f", "rawvideo", "-",
    ])
    frame_count, remainder = divmod(len(frames), PIXELS)
    need(frame_count >= FPS and not remainder, "Cannot measure Short motion")
    previous = Image.frombytes("L", SIZE, frames[:PIXELS])
    previous_previous = previous
    last_change = 0
    first_change = None
    quiet = []
    for index in range(1, frame_count):
        current = Image.frombytes("L", SIZE, frames[index * PIXELS:(index + 1) * PIXELS])
        counts = ImageChops.difference(current, previous_previous).histogram()
        if sum(counts[16:]) >= MIN_CHANGED_PIXELS:
            if index - last_change > FPS:
                quiet.append([last_change / FPS, (index - 1) / FPS])
            last_change = index
            if first_change is None:
                first_change = index / FPS
        previous_previous, previous = previous, current
    if frame_count - last_change > FPS:
        quiet.append([last_change / FPS, frame_count / FPS])
    return {"duration": frame_count / FPS, "first_change": first_change, "quiet": quiet}


def picture_samples(movie):
    """Low-resolution central-picture frames; exclude the caption/edge area."""
    frames = subprocess.check_output([
        shutil.which("ffmpeg") or get_ffmpeg_exe(), "-v", "error", "-xerror",
        "-i", str(movie), "-an", "-sn",
        "-vf", "fps=5,scale=144:256:flags=area,crop=128:176:8:56,format=gray",
        "-c:v", "rawvideo", "-threads:v", "1", "-f", "rawvideo", "-",
    ])
    need(len(frames) >= 5 * PIXELS and len(frames) % PIXELS == 0,
         "Cannot compare decoded competing edits")
    return frames


def materially_different_samples(first, second):
    """Screen out re-encodes and trivial changes; not a semantic quality score."""
    count_a, count_b = len(first) // PIXELS, len(second) // PIXELS
    count = min(count_a, count_b)
    need(count > 0, "Missing decoded comparison frames")
    if abs(count_a - count_b) >= 5:
        return True  # At least a second of changed runtime; still needs editorial comparison.
    changed = 0
    for i in range(count):
        offset = i * PIXELS
        a = Image.frombytes("L", SIZE, first[offset:offset + PIXELS])
        b = Image.frombytes("L", SIZE, second[offset:offset + PIXELS])
        histogram = ImageChops.difference(a, b).histogram()
        if sum(histogram[24:]) >= PIXELS * 0.08:
            changed += 1
    return changed >= max(2, math.ceil(count * 0.15))


def check_editorial(brief):
    review = brief.get("short_review")
    need(isinstance(review, dict) and review.get("version") == 1,
         "Short needs the rendered-cut editorial report in BRIEF.md")
    need(review.get("master_sha256") == brief["final_sha256"], "Editorial verdict is for another render")
    need(review.get("benchmark") in BENCHMARKS, "Use a verified published FGW benchmark")
    need(sha(review.get("comparison_sha256")), "Hash the actual side-by-side reference sheet")
    hooks = review.get("opening_sha256")
    need(isinstance(hooks, list) and len(hooks) == 2 and all(sha(v) for v in hooks) and hooks[0] != hooks[1],
         "Compare two distinct rendered openings before committing to the cut")
    need(type(review.get("selected_opening")) is int and review["selected_opening"] in (1, 2)
         and observation(review.get("opening_choice")), "Record the opening choice with a visible reason")
    first = review.get("first_action_sec")
    proof = review.get("first_consequence_sec")
    need(seconds(first) and first <= 1 and seconds(proof) and first <= proof <= 3,
         "Show readable subject action by second one and a visible consequence by second three")
    beats = review.get("comparison")
    need(isinstance(beats, dict), "Record the four side-by-side review beats")
    for name in BEATS:
        beat = beats.get(name)
        need(isinstance(beat, dict) and seconds(beat.get("cut_sec")) and seconds(beat.get("reference_sec"))
             and observation(beat.get("observation")) and beat.get("verdict") in ("meets", "exceeds"),
             f"Benchmark comparison did not pass at {name}")
    need(all(observation(review.get(key)) for key in ("art_continuity", "caption_sync", "loop")),
         "Describe continuity, caption sync and the loop from the actual master")
    return review


def check_motion(review, measured):
    duration = measured.get("duration")
    first = measured.get("first_change")
    quiet = measured.get("quiet")
    need(seconds(duration) and duration > 3 and seconds(first) and first <= 1,
         "Rendered Short has no measurable picture action in the first second")
    need(all(row["cut_sec"] < duration for row in review["comparison"].values()),
         "Review timecode is outside the rendered Short")
    need(isinstance(quiet, list), "Missing measurements from the actual Short")
    observed = review.get("quiet_motion", [])
    need(isinstance(observed, list) and all(
        isinstance(row, dict) and seconds(row.get("start")) and seconds(row.get("end"))
        and row["start"] < row["end"] <= duration and observation(row.get("visible_action"))
        for row in observed
    ), "Describe actual subject action in any flagged range")
    for start, end in quiet:
        need(any(row["start"] <= start and row["end"] >= end for row in observed),
             f"Review or fix low-motion interval {start:.1f}–{end:.1f}s on the exact render")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("movie")
    print(json.dumps(scan_motion(parser.parse_args().movie), indent=2))
