# Eyeball Swarm (V2): final production pass

Working title: **They Injected a Swarm of Tiny Robots Into an Eyeball 😳**

V2 is a polish pass on V1, not a redesign. The concept, artwork, palette, narration style and story order are V1's.
V1's files are kept beside V2's for comparison.

## Deliverables

| File | What it is |
|---|---|
| `exports/FGW_EYEBALL_SWARM_V2_FINAL_PUBLISH_2160x3840.mp4` | **Primary master.** 2160×3840, 30 fps, H.264 High (CRF 14, slow, level 5.2), BT.709, AAC 320 kb/s, 48 kHz. Rendered from the vector source at device scale 2: every path, gradient and caption glyph is drawn at 4K. Nothing is upscaled. |
| `exports/FGW_EYEBALL_SWARM_V2_1080x1920.mp4` | Secondary. The same 4K frames, downsampled with lanczos, at CRF 16. |
| `captions/FGW_EYEBALL_SWARM_V2.srt` | Sidecar captions, matching the burned-in ones. |
| `audio/mix/FGW_EYEBALL_SWARM_MIX_V2.wav` and `audio/mix/stems/mix_v2_*.wav` | The mix and its four stems (voice, music, effects, ambience). |

Runtime: **25.0 s** (750 frames). V1 ran 26.53 s.

## Narration

The narration uses the same ElevenLabs "Test Voice" take as V1. Its words are verbatim from the locked script and it
was not regenerated. The only change is that eight pauses between sentences are shortened, 1.28 s in total. Each cut
removes the middle of a silence that is below −70 dBFS, with a 5 ms cross-fade. No word is cut, stretched, re-pitched
or re-gained.

The details are in `audio/narration/pause_edits_V2.json` and `audio/narration/voice_provenance.json`. Whisper still
hears every word of the master (`audio/narration/master_V2_asr.json`).

Speech now ends at 24.16 s, leaving 0.84 s for the swarm and the loop.

## What changed, by point in the brief

### 1. Movement every second, consistent geometry

- Every shot now has its own camera move, or has a subject moving through it. There are no locked-off holds.
- `tools/qa_video.py` now measures the share of the frame that changes in every second, and the quietest half-second
  inside each one (`qa/v2/motion_per_second.json`). Every second of V2 has moving content.
- The one quiet half-second found in review was the pitcher wide at 14.3–15.0 s. It now creeps in toward the ant
  (×0.95 → ×1.14), so the camera never stops.
- All robots use one canonical helix: 2.4 turns, a round head and a magnetic segment.
- The coil now grows smoothly out of the head. V1 had a dark wedge where the coil met the head in close-ups.
- Close-ups use finer tessellation, so the tube never facets.

### 2. Opening hook

- **Frame 0:** a coated corkscrew sweeps across the lens in focus, mid-turn. This is the loop's close pass. Behind it,
  the pipette is mid-injection.
- **0.0–0.9 s:** the camera pulls back through the gel to reveal the whole cutaway eye. The eye fills the frame by
  0.9 s.
- **The injection is animated:** a glittering stream runs down the pipette bore, and the plume grows out of the tip.
  The plume has 1,400 specks plus a 700-speck core.
- **Dive (2.0–3.1 s):** on "thousands" the camera pushes toward the plume, then dives through the eye wall into the
  gel. The retina's red gives way to navy over about 0.4 s, faded in log scale so there is no flash.
- **Micro view:** on "robots" the specks resolve into individual corkscrews.
  - The school has 72 robots, each swimming on its own line, at its own speed and spin, with its own sway. It is not
    a grid or a block.
  - Three soft, out-of-focus robots sweep past the lens.
- **Close-up:** the camera tracks one robot. On "Each one" it swings round into a close three-quarter view of it
  (D 17, yaw 36°, pitch 20°). The robot screws forward on "corkscrew". Background robots fall out of focus.

### 3. Corkscrew close-up

- The close-up shows the coil spinning on its own axis, with a moving specular glint, as it screws forward. The shape
  is the reason it moves, and you see that as it happens.
- Depth of field comes from two blur layers: near passers (in front of the subject) and far school members (behind
  it).

### 4. The bare robot

- The camera never stops:
  - it pushes in on "bare one";
  - it settles to the comparison framing as the field comes on;
  - it pushes in tight on "wobbles", swinging from yaw 30° to 50°;
  - on "in the sticky gel" it pulls back to show that the robot has gone nowhere.
- **The fibres resist.** Four fibres pass close to the bare robot and are tugged by its rocking. Fine adhesion
  threads, beaded at both ends, stretch from the coil's surface to those fibres.
- The wobble is larger and sharper (sideways jitter ×1.8, tilt 0.11). The tip stays behind the Y-fork throughout.

### 5. Pitcher plant and ant

- **Plant-to-rim transition:** the cut lands on the ribbed rim where the helix was. The camera then pulls back to the
  whole pitcher and creeps toward the ant. On "Insects" it pushes in, zooming about the ant itself, so the ant never
  swings into the caption band.
- **Walk:** a tripod gait with body bob, at constant speed, easing to a stop at the crest on "Insects".
- **Struggle for grip:** on "slip" the front feet lose grip. The legs pedal at 9 Hz, the body tilts, and the ant
  scrabbles.
- **Slip and fall:**
  - the ant slides down the wet inner slope, accelerating;
  - over the edge, a gravity fall begins, with a growing tumble;
  - the ant shrinks and darkens as it falls into the pitcher, drawn behind the rim's front face.
  - It never fades or pops out.
- **No explanatory graphics.** The HUD and diagram overlays are gone.
- **To the coating:** the camera pushes into the wet glint the ant leaves. That glint matches the coated helix's
  highlight across the cut.

### 6. The coated robot

- The same camera framing as the bare shot, then a push in to D 16.5 on "the same field".
- The coated robot spins continuously and advances 3.0 units per turn (V1: 2.4). Fibres slide around it with parallax
  as the camera tracks alongside.
- The tip reaches the Y-fork at 19.96 s and clears it at 20.55 s, threading between the fibres. Nearby fibres part
  around it and spring back.

### 7. The swarm payoff

- **A new swarm model:**
  - 90 members over a curved patch, denser toward the middle;
  - each has its own lag, a speed scale of 0.85–1.3, and a wander that decays as it nears the retina;
  - each docks with its own approach angle.
  - There is no grid.
- **Depth:**
  - foreground robots pass close to the lens, blurred;
  - mid-ground robots dock around the hero;
  - background robots are still arriving.
- **Reaching the retina:** the retina's curved red surface fills the frame. Each robot docks tip-first and leaves a
  small dimple ring in the surface.
- After "retina", the camera keeps drifting and rising (64° → 61° off the retina's normal, azimuth −14° → −5.5°). Late members keep
  docking, and docked robots keep slowly turning.
- **The loop:** the close pass (`scenes/closePass.tsx`) is one function of time across the seam. The same coated
  helix sweeps left to right across the lens from the last frame into frame 0, with the same size, direction and spin.
  The audio is circular: seam jump 0.0035.

### 8. Removed AI-looking elements

- The field dial and its HUD are deleted (`scenes/hud.tsx`), as is the +30 MIN counter.
- The probe overlays are deleted.
- The fork's glow halo is off, and its brightness is reduced to 0.62.
- The micro-text is gone.
- Highlights remain only where light would put them: specular glints and the wet film.

### 9. Captions

- Every caption sits in the same band: white Nunito Black with a dark stroke, yellow only on the key words.
- The yellow key words are ROBOTS, EYEBALL, CORKSCREW, BARE, WOBBLES, SLIP, COATING, SAME and RETINA. "Tiny" is no
  longer emphasized.
- The band is centred at y = 300 of 1920. This is clear of the Shorts title and top bar, and far from the channel
  name, description and buttons at the bottom and right.
- The caption text follows the narration word for word, and each chunk appears with its first word.
- `tools/keepout.ts` checks every frame. Captions never cover the robot tip, the Y-fork junction, the ant's feet, the
  landing robot, the close pass, or the opening's corkscrew. The closest clearance is 70 px.

### 10. Pacing

- The runtime is 25.0 s.
- The cuts land on the words: 6.67 s ("But"), 12.73 s ("So") and 17.53 s ("Give").
- Within each shot, a new development lands every 0.5–1.5 s, including:
  - opening: the pull-back, the injection, the dive, robots resolving, robots passing the lens, the swing to the
    close-up, the corkscrew;
  - bare robot: the push, the field on, the wobble push, the pull-back;
  - pitcher: the plant, the creep, the push in, the stop, the grip loss, the scrabble, the slide, the fall, the glint;
  - coated robot: the coat, the spin, the push, the fork, the track;
  - swarm: the arrival, the landing, the docking, the drift.

### 11. Sound

- The narrator leads; music and effects sit under the voice. The music is 16.8 dB below the voice and effects
  19.4 dB below.
- New or reworked effects, each placed from the picture's own event times (`audio/cues.json`):
  - **Opening:** a pull-back whoosh, the eye landing, an injection push and fizz, a dive whoosh, a soft chime as the
    specks resolve, two lens passes, the close-up's spin whirr, and a lift as it screws forward.
  - **Ant:** soft footfalls (at −38 dB and quieter), a slip squeak, scrabble taps, a slide glide, a fall whoosh, a
    faint plip, and the glint sparkle.
  - **Swarm:** quiet docking ticks on every other arrival, then a glittering swell into the loop.
  - The V1 counter ticks were removed.
- Everything is circular, so the end runs straight into the start.
- **Master:**
  - −14.0 LUFS integrated;
  - −1.6 dBTP true-peak ceiling (4× oversampled);
  - at most 0.63 dB of master limiting;
  - no clipping.

### 12. Export

See Deliverables. The 4K master is rendered from source at device scale 2. Its frames are kept in
`source/out/frames_v2_4k`, which is git-ignored.

### 13. QC

See `qa/QA_V2.md`. It records what was checked and fixed, and what could not be verified here.

## Science (unchanged from V1)

This is the study by Wu et al., *Science Advances* 4, eaat4388 (2018), doi:10.1126/sciadv.aat4388, and the MPG news
item. `production/V1_REPORT.md` has the fact-by-fact mapping and the deliberate departures. They still hold, except
that the +30 MIN counter and field dial are gone: "within half an hour" is carried by the narration alone.
