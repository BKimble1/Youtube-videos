"""Release checks for same-master editorial agreement and long-form packaging."""
from itertools import combinations

from PIL import Image, ImageChops, ImageStat

from short_review import need, observation, seconds, sha


VERSION = 2
SHORT_CHECKS = ("hook", "pacing", "mechanism", "continuity", "captions",
                "sound", "payoff_loop", "accuracy")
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
