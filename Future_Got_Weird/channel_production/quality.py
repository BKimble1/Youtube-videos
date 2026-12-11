"""Release checks for same-master editorial agreement and long-form packaging."""
from itertools import combinations

from PIL import Image, ImageChops, ImageStat

from short_review import need, observation, seconds, sha


VERSION = 2
SHORT_CHECKS = ("hook", "pacing", "mechanism", "continuity", "captions",
                "sound", "payoff_loop", "accuracy")
PACE_AXES = ("instant_hook", "information_density", "art_and_animation", "payoff")
THUMB_CHECKS = ("mobile_readability", "focal_point", "title_fit", "faithful_to_episode")


def review_agreement(brief):
    master = brief["final_sha256"]
    rejects = [i for i, row in enumerate(brief["reviews"]) if row["decision"] == "revise"]
    for index in rejects:
        rows = brief["reviews"]
        rejected = rows[index]["render_sha256"]
        need(index + 1 < len(rows) and rows[index + 1]["render_sha256"] != rejected
             and rejected != master, "A rejected render needs a new export and fresh approval")
    final_round = brief["reviews"][rejects[-1] + 1 if rejects else 0:]
    reviewers = {}
    for row in final_round:
        if row["render_sha256"] != master:
            continue
        role = row.get("reviewer")
        need(role in {"editor", "independent"}, "Identify each final reviewer role")
        checks = row.get("checks")
        need(isinstance(checks, dict) and set(checks) == set(SHORT_CHECKS)
             and all(observation(value) for value in checks.values()),
             "Each final reviewer needs observations for all Short checks")
        evidence = row["evidence"]
        need(observation(evidence), "Each final reviewer needs an evidence file")
        reviewers[role] = evidence
    need(set(reviewers) == {"editor", "independent"}
         and len(set(reviewers.values())) == 2,
         "Editor and independent reviewer must approve the same master with separate evidence")


def check_timeline(review, duration):
    rows = review.get("second_by_second")
    need(isinstance(rows, list) and bool(rows), "Describe visible action second by second")
    end = 0
    for row in rows:
        need(isinstance(row, dict) and seconds(row.get("start")) and seconds(row.get("end"))
             and abs(row["start"] - end) <= 0.001
             and 0 < row["end"] - row["start"] <= 1.001
             and observation(row.get("visible_action")),
             "Motion evidence must cover contiguous intervals of at most one second")
        end = row["end"]
    # FFmpeg rounds the sampled duration to a tenth of a second.
    need(abs(end - duration) <= 0.101, "Motion evidence must reach the end of the exact master")


def check_short_pace(brief, duration=None, first_change=None):
    """Check the timecoded developments reviewers saw on the exact rendered cut."""
    pace = brief.get("pacing_review")
    need(isinstance(pace, dict) and pace.get("master_sha256") == brief["final_sha256"]
         and sha(pace.get("comparison_sha256")),
         "Supply the exact Short's timecoded pacing review and comparison")
    need(observation(pace.get("benchmark_notes")) and observation(pace.get("trim_notes")),
         "Record the benchmark comparison and where extra time was removed")
    # The old schema accepted prose alone. Require a real competing full cut
    # and separate benchmark-relative decisions before a Short can ship.
    duel = pace.get("cut_duel")
    need(isinstance(duel, dict) and duel.get("version") == 1,
         "Short needs a rendered full-cut duel, not another checklist pass")
    alternate = duel.get("alternate_sha256")
    need(sha(alternate) and alternate != brief["final_sha256"],
         "Render a genuinely different competing full cut")
    need(duel.get("benchmark") in ("92dBeeGwak8", "178IMgSzAng", "3CGFDMe4rkM"),
         "Compare with a verified published benchmark")
    need(seconds(duel.get("alternate_duration")) and duel["alternate_duration"] > 3
         and observation(duel.get("difference")),
         "Document the competing cut's actual duration and editorial differences")
    reviews = []
    for role in ("editor", "independent"):
        row = duel.get(role)
        need(isinstance(row, dict) and row.get("master_sha256") == brief["final_sha256"]
             and row.get("alternate_sha256") == alternate
             and row.get("winner") == "master",
             "Both reviewers must independently prefer the final cut")
        if row.get("watched_full_speed") is not True:
            evidence = row.get("review_evidence")
            need(row.get("watched_full_speed") is False
                 and row.get("review_method") == "timed_frame_sequence"
                 and isinstance(evidence, dict),
                 "Each reviewer requires full-speed playback or a documented timed frame sequence")
            fps = evidence.get("sampled_fps")
            need(seconds(fps) and 8 <= fps <= 120
                 and all(observation(evidence.get(key)) for key in (
                     "opening", "midsection", "transitions", "ending",
                     "narration_source", "audio_integrity", "caption_alignment"))
                 and "elevenlabs" in evidence["narration_source"].casefold(),
                 "Timed frame review requires dense visual, ElevenLabs, audio and caption evidence")
        axes = row.get("benchmark_comparison")
        need(isinstance(axes, dict) and set(axes) == set(PACE_AXES),
             "Compare all four benchmark axes separately")
        for axis in PACE_AXES:
            item = axes[axis]
            need(isinstance(item, dict) and item.get("verdict") in ("meets", "exceeds")
                 and seconds(item.get("cut_sec")) and seconds(item.get("reference_sec"))
                 and observation(item.get("evidence")),
                 "Final cut falls below benchmark or lacks timecoded evidence: " + axis)
        need(observation(row.get("weakest_moment")) and observation(row.get("why_winner"))
             and seconds(row.get("weakest_sec")), "Name the weakest moment and justify the winner")
        reviews.append(row)
    need(reviews[0]["why_winner"].strip().casefold() != reviews[1]["why_winner"].strip().casefold()
         and reviews[0]["weakest_moment"].strip().casefold() != reviews[1]["weakest_moment"].strip().casefold(),
         "Independent reviewers must provide their own observations, not copied approvals")
    if duration is not None:
        for row in reviews:
            need(row["weakest_sec"] < duration
                 and all(v["cut_sec"] < duration for v in row["benchmark_comparison"].values()),
                 "Duel evidence must refer to the exact final runtime")
    opening = pace.get("opening_action_sec")
    need(seconds(opening) and opening <= 0.25 and observation(pace.get("opening_action")),
         "The subject must already be acting in the first quarter second")
    rows = pace.get("developments")
    need(isinstance(rows, list) and len(rows) >= 3, "Record new visual information through the Short")
    previous = opening
    descriptions = set()
    for row in rows:
        need(isinstance(row, dict), "Describe a visible pacing development")
        at = row.get("sec")
        kind = row.get("kind")
        change = row.get("change")
        need(seconds(at) and at > previous and observation(change)
             and kind in ("action", "consequence", "revealed_evidence", "payoff", "loop"),
             "Record ordered, meaningful visual developments")
        opening_gap = min(at, 5) - previous
        need(opening_gap <= 1.251 and at - previous <= 1.751,
             f"The edit stalls after {previous:.2f}s")
        normalized = " ".join(change.casefold().split())
        need(normalized not in descriptions, "Repeated coverage does not advance the story")
        descriptions.add(normalized)
        previous = at
    need(rows[0]["sec"] <= 1.0 and rows[0]["kind"] in ("consequence", "revealed_evidence"),
         "Show a physical consequence or new visual evidence by one second")
    need(rows[1]["sec"] <= 2.0, "Advance the hook again by two seconds")
    kinds = [row["kind"] for row in rows]
    need(kinds.count("payoff") == kinds.count("loop") == 1 and kinds[-2:] == ["payoff", "loop"],
         "End on the payoff and a direct loop")
    need(rows[-1]["sec"] - rows[-2]["sec"] <= 1.0, "Cut the tail after the payoff")
    if duration is not None:
        # The motion scan is sampled at 10 fps. Allow one sample at the tail.
        need(seconds(first_change) and first_change <= 0.5,
             "The render has no measurable picture change in the first half second")
        need(rows[-1]["sec"] <= duration + 0.1 and duration - rows[-2]["sec"] <= 1.1,
             "End the master within one second of the payoff")
    return pace


def check_thumbnail_report(brief):
    report = brief.get("thumbnail_review")
    need(isinstance(report, dict) and report.get("master_sha256") == brief["final_sha256"],
         "Review thumbnail and title against the exact landscape master")
    titles = report.get("titles")
    need(isinstance(titles, list) and len(titles) == 2
         and all(observation(title) and len(title) <= 100 for title in titles)
         and titles[0].strip().casefold() != titles[1].strip().casefold()
         and titles[0] == brief["title"], "Compare two distinct titles, winner first")
    candidates = report.get("candidates")
    need(isinstance(candidates, list) and len(candidates) == 3, "Review three thumbnail candidates")
    hashes = set()
    for candidate in candidates:
        need(isinstance(candidate, dict) and sha(candidate.get("sha256"))
             and observation(candidate.get("composition")), "Record each composition and exact hash")
        pairings = candidate.get("phone_pairings")
        need(isinstance(pairings, list) and len(pairings) == 2 and all(map(observation, pairings)),
             "Compare each thumbnail with both titles at phone size")
        hashes.add(candidate["sha256"])
    winner = report.get("winner_sha256")
    need(len(hashes) == 3 and sha(winner) and winner in hashes, "Select a reviewed thumbnail hash")
    need(thumb_approval(report, "editor") and thumb_approval(report, "independent"),
         "Two reviews must agree on the winning thumbnail and title")
    need(observation(report.get("proof")) and seconds(report.get("proof_sec")),
         "Cite the actual on-screen evidence for the thumbnail promise")
    return report


def thumb_approval(report, role):
    approval = report.get(role)
    return (isinstance(approval, dict)
            and approval.get("sha256") == report["winner_sha256"]
            and approval.get("title") == report["titles"][0]
            and all(observation(approval.get(check)) for check in THUMB_CHECKS))


def thumbnail_preview(path):
    need(path.stat().st_size <= 2_000_000, f"{path.name} exceeds 2 MB")
    with Image.open(path) as picture:
        need(picture.format == "JPEG" and picture.width >= 1280 and picture.width * 9 == picture.height * 16,
             f"{path.name} must be a 16:9 JPEG at least 1280 pixels wide")
        return picture.convert("RGB").resize((160, 90), Image.Resampling.LANCZOS)


def thumbnail_candidates(folder):
    paths = [folder / f"qa/thumbnail-{index:02}.jpg" for index in range(1, 4)]
    images = [thumbnail_preview(path) for path in paths]
    for (left, first), (right, second) in combinations(enumerate(images, 1), 2):
        mean_delta = sum(ImageStat.Stat(ImageChops.difference(first, second)).mean) / 3
        need(mean_delta >= 8, f"Thumbnail {left} and {right} need meaningfully different compositions")
    return paths, images


def make_thumbnail_sheet(folder):
    _, images = thumbnail_candidates(folder)
    sheet = Image.new("RGB", (500, 94), "white")
    for index, image in enumerate(images):
        sheet.paste(image, (4 + index * 164, 2))
    output = folder / "qa/thumbnail-phone-sheet.jpg"
    sheet.save(output, quality=95)
    return output


if __name__ == "__main__":
    import argparse
    from pathlib import Path

    parser = argparse.ArgumentParser(description="Compare thumbnail candidates at phone size")
    parser.add_argument("folder", type=Path)
    print(make_thumbnail_sheet(parser.parse_args().folder))
