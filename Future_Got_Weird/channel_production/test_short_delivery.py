import subprocess
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import MagicMock, patch

from feedback import update_observations
from publish import hold_superseded
from short_review import BEATS, check_editorial, check_motion, scan_motion


def owner_video(ident, published, tags, privacy="public"):
    return {
        "id": ident,
        "snippet": {"publishedAt": published.isoformat(), "tags": tags},
        "status": {"privacyStatus": privacy},
        "statistics": {"viewCount": "100"},
    }


class ShortDeliveryTests(unittest.TestCase):
    def review(self):
        return {
            "version": 1,
            "master_sha256": "a" * 64,
            "benchmark": "92dBeeGwak8",
            "comparison_sha256": "b" * 64,
            "opening_sha256": ["c" * 64, "d" * 64],
            "selected_opening": 2,
            "opening_choice": "First release is visible at the latch",
            "first_action_sec": 0.5,
            "first_consequence_sec": 1.5,
            "comparison": {
                beat: {"cut_sec": 1, "reference_sec": 1, "observation": "Visible change",
                       "verdict": "meets"}
                for beat in BEATS
            },
            "art_continuity": "Same attachment points",
            "caption_sync": "Lines timed to new narration",
            "loop": "Return to the loaded latch",
        }

    def test_legacy_or_failed_review_cannot_claim_ready(self):
        brief = {"final_sha256": "a" * 64}
        with self.assertRaisesRegex(ValueError, "editorial report"):
            check_editorial(brief)
        brief["short_review"] = self.review()
        self.assertEqual(check_editorial(brief), brief["short_review"])
        brief["short_review"]["comparison"]["hook"]["verdict"] = "weaker"
        with self.assertRaisesRegex(ValueError, "hook"):
            check_editorial(brief)

    def test_flagged_hold_requires_a_visible_reason(self):
        review = self.review()
        scan = {"duration": 6, "first_change": 0.5, "quiet": [[2, 3.5]]}
        with self.assertRaisesRegex(ValueError, "low-motion interval"):
            check_motion(review, scan)
        review["quiet_motion"] = [{"start": 2, "end": 3.5, "visible_action": "A small latch travels"}]
        check_motion(review, scan)

    def test_real_media_scan_distinguishes_action_from_static_art(self):
        with tempfile.TemporaryDirectory() as directory:
            for source, expected in (("testsrc2", True), ("color", False)):
                movie = Path(directory) / f"{source}.mp4"
                subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i",
                                f"{source}=size=144x256:rate=30", "-t", "5",
                                "-c:v", "libx264", str(movie)], check=True)
                scan = scan_motion(movie)
                with patch("short_review.shutil.which", return_value=None):
                    fallback_scan = scan_motion(movie)
                self.assertEqual(fallback_scan, scan)
                if expected:
                    self.assertLessEqual(scan["first_change"], 1)
                else:
                    self.assertIsNone(scan["first_change"])
                    self.assertEqual(scan["quiet"], [[0, 5]])
                    with self.assertRaisesRegex(ValueError, "first second"):
                        check_motion(self.review(), scan)

    def test_feedback_captures_public_shorts_once_in_each_window(self):
        now = datetime(2026, 12, 12, tzinfo=timezone.utc)
        published = now - timedelta(hours=49)
        short = owner_video("short", published, ["fgw-slot-2026-12-08-r3"])
        private = owner_video("private", published, ["fgw-slot-2026-12-11"], "private")
        landscape = owner_video("long", published, ["fgw-slot-2026-12-09-r2"])
        items = [short, landscape, private]
        observations = update_observations(items, [], now)
        self.assertEqual([(r["id"], r["window_hours"], r["likes"]) for r in observations],
                         [("short", 48, None)])
        self.assertEqual(update_observations(items, observations, now), observations)
        week = update_observations(items, observations, now + timedelta(hours=120))
        self.assertEqual([r["window_hours"] for r in week], [48, 168])
        self.assertEqual(update_observations([], week, now), [])

    def test_hold_only_updates_the_named_private_revision(self):
        now = datetime.now(timezone.utc)
        target = owner_video("robot", now, ["fgw-slot-2026-12-08-r2"], "private")
        target["status"].update(publishAt="2026-12-10T23:00:00Z", license="youtube")
        other = owner_video("other", now, ["fgw-slot-2026-12-10-r2"], "private")
        yt = MagicMock()
        api = yt.videos()
        api.update.return_value.execute.return_value = {"status": {"privacyStatus": "private"}}
        hold_superseded(yt, [other, target], "2026-12-08", 2)
        hold_superseded(yt, [other, target], "2026-12-08", 2)
        api.update.assert_called_once_with(
            part="status", body={"id": "robot", "status": {"privacyStatus": "private", "license": "youtube"}}
        )
        target["status"]["privacyStatus"] = "public"
        with self.assertRaisesRegex(ValueError, "already visible"):
            hold_superseded(yt, [target], "2026-12-08", 2)


if __name__ == "__main__":
    unittest.main()
