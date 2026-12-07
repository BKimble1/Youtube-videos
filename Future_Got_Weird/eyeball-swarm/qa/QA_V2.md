# QA: V2 (final publish)

| Export | sha256 |
|---|---|
| `exports/FGW_EYEBALL_SWARM_V2_FINAL_PUBLISH_2160x3840.mp4` (primary) | `483a7950966b996f0d7ba306fc616085a9f1cf1f8616fcba05c24eca21553e27` |
| `exports/FGW_EYEBALL_SWARM_V2_1080x1920.mp4` | `f7f053a484cd7152d52657efbf461c4b6accd5c568ec6125f5c2280abd619c8e` |

## File specs (ffprobe)

| | 4K master | 1080 |
|---|---|---|
| Video | H.264 High @ 5.2, 2160×3840, yuv420p, BT.709 | H.264 High @ 5.0, 1080×1920, yuv420p, BT.709 |
| Frames | 30 fps, 750 frames, 25.000 s | 30 fps, 750 frames, 25.000 s |
| Bitrate | 21.8 Mb/s (69.1 MB) | 6.2 Mb/s (20.2 MB) |
| Audio | AAC-LC, 48 kHz stereo, 25.000 s | same |

- **4K source:** the 4K master comes from a true 4K render. Remotion drew the vector composition at device scale 2,
  so every path, gradient and glyph is rasterised at 2160×3840. The 1080 file is a lanczos downsample of those same
  frames.

## Audio (measured on the final MP4s)

- **Loudness:** −14.0 LUFS integrated, −1.6 dBTP true peak, LRA 1.3 LU. No clipping.
- **Master limiter:** at most 0.63 dB of gain reduction.
- **Balance:**

  | Stem | Level |
  |---|---|
  | Voice | −17.1 LUFS |
  | Music | 16.8 dB under the voice |
  | Effects | 19.4 dB under the voice |
  | Ambience | −40.6 LUFS |

  Source: `audio/mix/mix_measure_mix_v2.json`.
- **Loop seam:** sample jump 0.0035. The music, ambience and effects are all circular.
- **Narration = locked script:**
  - Whisper, run on the final 4K MP4's own audio track with music and effects in, hears every word (WER 0).
  - Zipformer's only differences are the homophone "jell" for "gel" (×2).
  - Evidence: `v2/final_asr.json`.

## Picture checks

| Check | Result | Evidence |
|---|---|---|
| Movement every second | **Pass.** Every second has moving content. The quietest half-second anywhere is 3.9% of the frame changing (second 9, the bare robot's wobble pull-back). The pitcher wide (second 14) was 2.5% in the preview; it now creeps in and measures 6.3%. | `v2/motion_per_second.json` |
| Flicker, pops, scale jumps | **Pass.** The median frame-to-frame change is 4.17. The three cuts land at 200, 382 and 526, as planned. The only other flag is frames 63–66, a smooth ramp (29 → 37 → 37 → 20): the camera diving through the eye wall. The red-to-navy colour change during that dive was a 2-frame flash in the preview; it is now spread over about 12 frames (faded in log zoom). | `v2/temporal_scan.json` |
| Opening at phone size | **Pass.** Frame 0 shows a shaded corkscrew in focus mid-injection. The eye is in frame by 0.6 s and whole by 0.8 s. The dive starts at 2.0 s and the school is resolved by 3.0 s. The close-up corkscrew is on screen on "corkscrew". | `v2/phone_opening.png` |
| Bare vs coated, muted | **Pass.** The two shots share the same framing and fork. The bare robot rocks in place, with fibres tugging at it. The coated robot turns and threads past the fork: the tip reaches it at 19.96 s and clears it at 20.55 s. | `v2/muted_compare.png` |
| End → start, twice | **Pass.** The close-pass helix crosses the seam at the same position, size, direction and spin. The background cuts from the retina to the injection under continuous action. | `v2/loop_twice.png` |
| Native 4K detail | **Pass after a fix** (see below). The tube shading, ink outlines, ant and caption glyphs are crisp at 1:1. | `v2/native_4k_crops.png` (1:1 crops at 5.9 s, 20.0 s, 16.3 s, 24.5 s) |
| Captions | **Pass.** `tools/keepout.ts` checks every frame: no overlap with the corkscrew, the Y-fork junction, the ant's feet, the landing robot or the close pass; closest clearance 70 px. One band (y = 300 of 1920) for the whole film, inside x 110–870. White with yellow key words. The text follows the narration word for word. | keepout output |
| AI-looking elements | **Pass.** No HUD, dial, counter, micro-text or glowing lines; the fork halo is off. Checked in every half-second still of the film. | frame review |

## Review at speed

- **Normal speed:** this environment cannot play video in real time. The frame-to-frame scan and the per-second
  motion measure cover the whole film at normal speed.
- **Slow speed and single frames:**
  - contact sheets every half-second for the whole film;
  - every frame through the dive (frames 60–78);
  - native 4K stills of the close-up, the coated pass, the ant and the swarm.

## Fixed during QC

1. **Dive flash (frames 64–72).** The retina's red bowl cut to navy over two frames as the camera zoomed through it.
   The bowl and haze now fade over a range of log zoom (k 0.0125 → 0.45). The dive eases with a cubic instead of a
   quintic, so its peak speed is lower.
2. **Pitcher wide hold (14.3–15.0 s).** The camera stopped for half a second. It now keeps creeping toward the ant
   (×0.95 → ×1.14). The anchored push-in starts from that framing, so the ant still never enters the caption band.
3. **Dashed outlines at 4K.** Each tube's ink outline was drawn as butt-capped chords, which left a wedge gap on the
   outside of every bend: a dashed dark line along close and swarm robots. It is now round-capped and continuous.
4. **Facet banding in the close-up at 4K.** Large tubes now use 104 segments per turn and 30 around (was 64 × 20).
5. **Render script.** `SMALL=` was resolved after a directory change, so the 1080 encode failed on the first 4K run.
   It is now resolved up front. Both files were re-rendered from scratch after fixes 3 and 4.

## Not verified

- **No real-time listening:** this environment has no audio playback. The sound was checked by measurement (levels,
  the event log in `audio/sfx_log_mix_v2.json`) and by two ASR models.
- **No playback in the Shorts app:** the caption band follows the Shorts overlay layout, but it was not checked on a
  phone.
