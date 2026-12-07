# QA: V1

Export: `exports/FGW_EYEBALL_SWARM_V1_1080x1920.mp4` (sha256 `749d749090995cb8dbe70332cea4508f36158e8188fbd7db43858cc12f2f348e`)

## File

| Check | Result |
|---|---|
| Video | H.264, 1080×1920, 30 fps, 796 frames, 26.533 s |
| Audio | AAC, 48 kHz, 26.533 s |
| Mix | −14.0 LUFS integrated; −1.6 dBTP true peak (4× oversampled); at most 0.64 dB master limiting |
| Mix balance | Voice −17.0 LUFS; music 16.6 dB under the voice; effects 19.0 dB under |
| Loop | Audio seam jump 0.0013 |

## The brief's final checks

| Check | Result | Evidence |
|---|---|---|
| Opening at phone size: corkscrew recognizable immediately? | Yes. A full shaded coil fills the lower third from frame 0. | `v1/phone_opening.png` (360×640) |
| Eyeball recognizable by "eyeball" (4.05–4.54 s)? | Yes. The pull-back lands on the cutaway eye in its dish at 4.27 s: lens left, optic disc and vessels right, coils at the sides. | `v1/phone_opening.png` |
| S2 and S4 muted: does the fork make the difference obvious? | Yes. The bare helix stays left of the Y-fork in every frame (99–139 px gap; `tools/probe.ts`). The coated helix reaches the fork at 21.07 s and clears it at 21.69 s. Same camera, fork and dial in both shots. | `v1/muted_compare.png` |
| Ending into the opening, twice | The close-pass helix enters from the left over the retina at 25.81 s and continues at the same screen position, size, direction and spin into frame 0. The background cuts (retina → injection) under continuous action. | `v1/loop_twice.png` |
| Scale jumps / fibre flicker / breaks in motion | 796 frames scanned; median frame-to-frame change 1.75. The three planned cuts stand out (frames 210, 402, 556). One flag, frames 152–158: a smooth ramp (8 → 42 → 17) as the dive accelerates through the eye wall. That is camera motion, not a pop. | `v1/temporal_scan.json` |
| Caption collisions | `tools/keepout.ts` checks every frame. No overlap with the helix tip, Y-fork junction, ant's feet, landing helix or close pass; closest clearance 58 px. The push-in onto the ant crossed the caption zone and was fixed by zooming about the ant. | keepout output |
| Narration = locked script | Whisper on the final MP4 hears every word; its only difference is the homophone "bear" for "bare". Zipformer's only differences are "jell" for "gel" (×2). | `v1/final_asr.json` |

## Fixed during QA

- A render stall at frame 170: the plume drew 1,400 full tubes, many off-screen, giving 220k SVG paths. Specks are now
  culled to the frame, and only the 12 nearest are drawn as full tubes; the rest are centreline squiggles, which look the
  same at their size.
- The encode dropped the last frame (`-shortest` cut at the audio's 26.533 s). The audio is now padded by the 0.3 ms
  to the video length.

## Not verified

- Not listened to in real time: this environment has no audio playback. The sound was checked by measurement (levels,
  event log `audio/sfx_log_mix_v1.json`) and ASR only.
- The MPG news page (is.mpg.de) could not be fetched here. The science follows the paper's full text.
