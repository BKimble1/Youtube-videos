import copy
import json
import tempfile
import unittest
from datetime import datetime
from pathlib import Path
from unittest.mock import MagicMock, patch

from PIL import Image

from package import CHANNEL, CHECKS, check_brief, digest
from publish import creator_comment, public_comment_sweep, recertified_upload, release
from quality import PACE_AXES, SHORT_CHECKS, THUMB_CHECKS, check_short_pace, check_timeline, make_thumbnail_sheet
from release_plan import EAST, production_plan
from short_review import PIXELS, materially_different_samples


def short_brief():
    master = "f" * 64
    reviews = [
        {"pass": i, "render_sha256": master, "decision": "pass",
         "findings": ["00:01 spring releases and the foot visibly hits the platform"],
         "evidence": f"qa/{role}.md", "reviewer": role,
         "checks": {key: "Verified visible motion and matched stable art on the final export." for key in SHORT_CHECKS}}
        for i, role in enumerate(("editor", "independent"), 1)
    ]
    return {
        "quality_version": 2, "day": "2026-12-11", "format": "short", "channel": CHANNEL,
        "topic": "Spring", "title": "This spring jumps", "description": "A result.",
        "comment": "What surprised you?", "made_for_kids": False,
        "contains_synthetic_media": False, "sources": ["https://example.org/paper"],
        "final_sha256": master, "reviews": reviews,
        "pacing_review": {
            "master_sha256": master, "comparison_sha256": "e" * 64,
            "cut_duel": {
                "version": 1, "alternate_sha256": "a" * 64, "alternate_duration": 4.5,
                "benchmark": "178IMgSzAng", "difference": "Alternate spends longer on the platform.",
                **{role: {
                    "master_sha256": master, "alternate_sha256": "a" * 64,
                    "winner": "master", "watched_full_speed": True,
                    "weakest_sec": 1.2, "weakest_moment": f"{role}: brief wide shot before contact",
                    "why_winner": f"{role}: direct release and visible push-off",
                    "benchmark_comparison": {axis: {"verdict": "meets", "cut_sec": 0.8,
                        "reference_sec": 0.8, "evidence": "Visible latch movement and contact"}
                        for axis in PACE_AXES}
                } for role in ("editor", "independent")},
            },
            "benchmark_notes": "The spring action reads as quickly as the gut robot's moving collar.",
            "trim_notes": "Cut the held wide and end on the landing.",
            "opening_action_sec": 0.2, "opening_action": "The latched spring is moving.",
            "developments": [
                {"sec": 0.8, "kind": "consequence", "change": "The latch releases."},
                {"sec": 1.8, "kind": "action", "change": "The foot visibly pushes off."},
                {"sec": 2.9, "kind": "payoff", "change": "The top touches the height marker."},
                {"sec": 3.5, "kind": "loop", "change": "The shot returns to the spring shape."},
            ],
        },
        "gates": dict.fromkeys(CHECKS | {"loop"}, True), "open_blockers": [],
    }


class QualityTests(unittest.TestCase):
    def test_short_requires_two_roles_on_exact_master(self):
        brief = short_brief()
        self.assertEqual(check_brief(brief, require_quality=True), "short")
        brief["reviews"][1]["evidence"] = brief["reviews"][0]["evidence"]
        with self.assertRaisesRegex(ValueError, "separate evidence"):
            check_brief(brief, require_quality=True)
        brief["reviews"][1]["evidence"] = "qa/independent.md"
        brief["reviews"][0]["render_sha256"] = "c" * 64
        with self.assertRaisesRegex(ValueError, "same master"):
            check_brief(brief, require_quality=True)

    def test_unlimited_real_revisions_can_pass_and_old_rejections_cannot(self):
        brief = short_brief()
        accepted = brief["reviews"]
        rejected = [
            {"pass": i, "decision": "revise", "render_sha256": f"{i:064x}",
             "evidence": f"qa/round-{i}.md", "findings": ["00:02 lag between latch and spring"]}
            for i in range(1, 10)
        ]
        brief["reviews"] = rejected + [
            dict(row, **{"pass": i}) for i, row in enumerate(accepted, len(rejected) + 1)
        ]
        check_brief(brief, require_quality=True)
        brief["reviews"][2]["render_sha256"] = brief["final_sha256"]
        with self.assertRaisesRegex(ValueError, "rejected render"):
            check_brief(brief, require_quality=True)

    def test_legacy_package_needs_new_gate_on_cutover(self):
        brief = short_brief()
        del brief["quality_version"]
        brief["reviews"].insert(0, dict(brief["reviews"][0], **{"pass": 1, "render_sha256": "a" * 64}))
        brief["reviews"][1]["pass"] = 2
        brief["reviews"][2]["pass"] = 3
        self.assertEqual(check_brief(brief), "short")
        with self.assertRaisesRegex(ValueError, "current release review"):
            check_brief(brief, require_quality=True)

    def test_pacing_fails_stalling_repeated_coverage_and_a_late_tail(self):
        brief = short_brief()
        check_short_pace(brief, 3.8, 0.2)
        with self.assertRaisesRegex(ValueError, "within one second"):
            check_short_pace(brief, 4.2, 0.2)
        with self.assertRaisesRegex(ValueError, "first half second"):
            check_short_pace(brief, 3.8, 0.7)
        developments = brief["pacing_review"]["developments"]
        developments[2]["sec"] = 3.2
        with self.assertRaisesRegex(ValueError, "stalls"):
            check_brief(brief, require_quality=True)
        developments[2]["sec"] = 2.9
        developments[1]["change"] = developments[0]["change"]
        with self.assertRaisesRegex(ValueError, "Repeated"):
            check_brief(brief, require_quality=True)

    def test_current_short_cannot_use_a_prior_pacing_free_approval(self):
        brief = short_brief()
        del brief["pacing_review"]
        with self.assertRaisesRegex(ValueError, "pacing review"):
            check_brief(brief, require_quality=True)

    def test_competing_cut_cannot_be_a_reencode_or_trivial_picture_change(self):
        original = bytes([64]) * (PIXELS * 20)
        self.assertFalse(materially_different_samples(original, original))
        self.assertFalse(materially_different_samples(original, bytes([66]) * len(original)))
        changed = bytes([128]) * (PIXELS * 4) + original[PIXELS * 4:]
        self.assertTrue(materially_different_samples(original, changed))

    def test_duel_rejects_missing_playback_losing_vote_and_weak_art(self):
        brief = short_brief()
        duel = brief["pacing_review"]["cut_duel"]
        duel["independent"]["watched_full_speed"] = False
        with self.assertRaisesRegex(ValueError, "full-speed playback"):
            check_brief(brief, require_quality=True)
        duel["independent"]["watched_full_speed"] = True
        duel["independent"]["winner"] = "alternate"
        with self.assertRaisesRegex(ValueError, "independently prefer"):
            check_brief(brief, require_quality=True)
        duel["independent"]["winner"] = "master"
        duel["independent"]["benchmark_comparison"]["art_and_animation"]["verdict"] = "below"
        with self.assertRaisesRegex(ValueError, "art_and_animation"):
            check_brief(brief, require_quality=True)

    def test_dense_timed_review_without_listening_can_pass(self):
        brief = short_brief()
        duel = brief["pacing_review"]["cut_duel"]
        for role in ("editor", "independent"):
            row = duel[role]
            row["watched_full_speed"] = False
            row["review_method"] = "timed_frame_sequence"
            row["review_evidence"] = {
                "sampled_fps": 8,
                "opening": f"{role}: foot contacts rail at 0.20s",
                "midsection": "1.25s collar compresses under load",
                "transitions": "2.16s matched outline over both frames",
                "ending": "3.50s foot returns to opening pose",
                "narration_source": "ElevenLabs Test Voice: checked against locked asset",
                "audio_integrity": "Full decode, narration present and peaks below clipping",
                "caption_alignment": "0.20s start matches first word with margin below rail",
            }
        check_brief(brief, require_quality=True)
        evidence = duel["independent"]["review_evidence"]
        evidence["sampled_fps"] = 2
        with self.assertRaisesRegex(ValueError, "dense visual"):
            check_brief(brief, require_quality=True)
        evidence["sampled_fps"] = 8
        del evidence["audio_integrity"]
        with self.assertRaisesRegex(ValueError, "audio and caption"):
            check_brief(brief, require_quality=True)

    def test_timeline_covers_last_partial_second_and_has_no_gap(self):
        review = {"second_by_second": [
            {"start": start, "end": end, "visible_action": "The foot drops"}
            for start, end in ((0, 1), (1, 2), (2, 2.53))
        ]}
        check_timeline(review, 2.5)
        review["second_by_second"][1]["start"] = 1.2
        with self.assertRaisesRegex(ValueError, "contiguous"):
            check_timeline(review, 2.5)
        review["second_by_second"].pop()
        review["second_by_second"][1]["start"] = 1
        with self.assertRaisesRegex(ValueError, "reach the end"):
            check_timeline(review, 2.5)

    def test_thumbnail_pairing_and_exact_file_are_approved(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            (folder / "qa").mkdir()
            files = [folder / f"qa/thumbnail-{i:02}.jpg" for i in range(1, 4)]
            for file, colors in zip(files, (("black", "white"), ("white", "black"), ("blue", "yellow"))):
                image = Image.new("RGB", (1280, 720), colors[0])
                image.paste(colors[1], (0, 0, 600, 720))
                image.save(file)
            self.assertTrue(make_thumbnail_sheet(folder).is_file())
            brief = short_brief()
            brief.update(day="2026-12-13", format="long",
                         gates=dict.fromkeys(CHECKS | {"thumbnail", "native_4k"}, True))
            winner = digest(files[0])
            approval = dict.fromkeys(THUMB_CHECKS, "The split shows the real latch in a readable close-up")
            approval.update(sha256=winner, title=brief["title"])
            brief["thumbnail_review"] = {
                "master_sha256": brief["final_sha256"], "titles": [brief["title"], "A spring propels a robot"],
                "candidates": [
                    {"sha256": digest(file), "composition": "Close-up of latch",
                     "phone_pairings": ["The title clarifies the actor", "The title clarifies the cause"]}
                    for file in files
                ],
                "winner_sha256": winner, "editor": approval,
                "independent": copy.deepcopy(approval), "proof_sec": 4,
                "proof": "Foot pushes off against a marked surface",
            }
            self.assertEqual(check_brief(brief, require_quality=True), "long")
            brief["thumbnail_review"]["independent"]["sha256"] = digest(files[1])
            with self.assertRaisesRegex(ValueError, "agree"):
                check_brief(brief, require_quality=True)
            files[1].write_bytes(files[0].read_bytes())
            with self.assertRaisesRegex(ValueError, "different compositions"):
                make_thumbnail_sheet(folder)

    def test_production_plan_preserves_long_slots_and_maps_recut_date(self):
        now = datetime(2026, 12, 10, 9, tzinfo=EAST)
        empty = {"busy": False, "ready": False, "stage": "empty"}
        rows = production_plan(now, lambda _: empty)
        self.assertEqual([(r["release_date"], r["production_date"], r["format"]) for r in rows], [
            ("2026-12-10", "2026-12-08", "short"), ("2026-12-11", "2026-12-11", "short"),
            ("2026-12-12", "2026-12-12", "short"), ("2026-12-13", "2026-12-13", "long"),
        ])
        next_wake = datetime(2026, 12, 11, 17, 30, tzinfo=EAST)
        rows = production_plan(next_wake, lambda _: empty)
        self.assertEqual(rows[0]["release_date"], "2026-12-11")
        self.assertEqual(rows[0]["format"], "short")
        cutoff = datetime(2026, 12, 11, 17, 46, tzinfo=EAST)
        rows = production_plan(cutoff, lambda _: empty)
        self.assertNotIn("2026-12-11", [row["release_date"] for row in rows])
        self.assertEqual(rows[0]["release_date"], "2026-12-12")
        self.assertNotIn("2026-12-13", [
            row["release_date"] for row in production_plan(
                now, lambda day: dict(empty, busy=day == "2026-12-13")
            )
        ])

    def test_recertification_reuses_only_identical_upload(self):
        brief = short_brief()
        original = dict(brief)
        video = {"id": "prior", "snippet": {
            "tags": ["fgw-slot-2026-12-11-r2"], "title": brief["title"],
            "description": brief["description"],
        }}
        replacement = {"recheck": True, "hold_revision": 2}
        with patch("publish.asset", return_value=json.dumps(original).encode()),                 patch("publish.git", return_value=b"original"):
            self.assertIs(recertified_upload(None, [video], brief["day"], brief, replacement), video)
            brief["final_sha256"] = "b" * 64
            self.assertIsNone(recertified_upload(None, [video], brief["day"], brief, replacement))

    def test_public_comment_recovery_ignores_obsolete_quality_and_uses_actual_upload(self):
        brief = short_brief()
        del brief["pacing_review"]
        sha = "a" * 40
        video = {"id": "public-video", "status": {"privacyStatus": "public"},
                 "snippet": {"title": brief["title"], "publishedAt": "2026-12-11T23:00:00Z",
                             "tags": ["fgw-slot-2026-12-11-r4"]}}
        refs = ("fgw-upload-2026-12-11-r4 " + sha + "\n").encode()
        now = datetime(2026, 12, 11, 19, tzinfo=EAST)
        with patch("publish.git", return_value=refs) as git, \
             patch("publish.asset", return_value=json.dumps(brief).encode()), \
             patch("publish.creator_comment", return_value=True) as comment:
            self.assertEqual(public_comment_sweep(None, None, [video], {}, now), 0)
            comment.assert_called_once_with(None, video, brief, False)
            self.assertTrue(any("refs/tags/fgw-commented-2026-12-11-r4" in str(call)
                                for call in git.call_args_list))

    def test_comment_retry_reconciles_visible_and_held_comments(self):
        yt = MagicMock()
        video = {"id": "public-video", "status": {"privacyStatus": "public"}}
        brief = short_brief()
        with patch("publish.same_comment", side_effect=[None, "held"]):
            self.assertFalse(creator_comment(yt, video, brief, attempted=True))
        yt.commentThreads.assert_not_called()
        with patch("publish.same_comment", side_effect=["visible", "visible"]):
            self.assertTrue(creator_comment(yt, video, brief, attempted=True))
        yt.commentThreads.assert_not_called()

    def test_late_episode_cannot_upload_or_go_public(self):
        brief = short_brief()
        yt = MagicMock()
        now = datetime(2026, 12, 11, 18, 1, tzinfo=EAST)
        with patch("publish.asset", return_value=json.dumps(brief).encode()),                 patch("publish.certified_short"):
            release(yt, None, [], {}, brief["day"], "sealed", now)
        yt.videos.assert_not_called()


if __name__ == "__main__":
    unittest.main()
