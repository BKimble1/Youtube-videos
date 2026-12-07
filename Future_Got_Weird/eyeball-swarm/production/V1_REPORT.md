# Eyeball Swarm (V1): production report

Working title: **They Injected a Swarm of Tiny Robots Into an Eyeball 😳**

## Deliverable

- `exports/FGW_EYEBALL_SWARM_V1_1080x1920.mp4`: 1080×1920, 30 fps, H.264, AAC 48 kHz.
  Narration, burned-in captions, music and SFX. 796 frames (26.53 s); the recorded voice sets the runtime.
- Editable source: `source/` (Remotion 4, React, TypeScript). Every frame is drawn from code; there are no image assets.

## Narration

The locked voiceover was recorded verbatim (`production/NARRATION_LOCKED.txt`).

- Recorded with ElevenLabs "Test Voice" (`kk5XaSLo2XAw0sKM98zU`), eleven_v4.
- One run of two variations; take 1 was chosen.
- Speech starts at 0.02 s, on frame one.
- Whisper transcribes take 1 word-perfect.
- "same" is held 0.40 s and lifted +5.4 semitones.
- There is a 0.20 s beat after "wobbles".

The take is used sample for sample: no stretch, gap edits or gain rides. Details are in
`audio/narration/voice_provenance.json`. The animation is timed to the measured word times in
`source/src/data/timeline.json`; every timed motion and sound cue derives from them (`source/src/shots.ts`).

## Shots and transitions

| Time | Shot | What happens | Transition in |
|---|---|---|---|
| 0.00–7.00 | **S1**: injection, the eye, and back in | Inside the gel, mid-injection: specks pour from a pipette tip into a cloud. A coated corkscrew passes close to the lens, turns broadside and glints. On "into a pig's eyeball" the camera pulls back through a log-scale move. The cutaway eye lies in a shallow dish on a dark lab bench, between the side coils: lens left, retina and optic disc right. The swarm reads as a faint haze. On "Each one…" the camera dives back in and the specks resolve into spirals. The camera settles on one helix at the exact S2 framing. | Loop: the close pass carries over from the end |
| 7.00–13.40 | **S2**: the bare helix | Locked camera, side-on (21° yaw, 14° pitch). A Y-shaped fibre stands just ahead of the tip. The field dial (top right) turns steadily from "magnetic". The bare helix rocks ±45° and cannot complete a turn; sticky gel threads tug at it. There are two uneven ticks on "wobbles". The tip-to-fork gap stays open through "sticky gel": 99–139 px on screen in every frame. | Hard cut, same framing as the end of the dive |
| 13.40–18.53 | **S3**: the pitcher plant | Opens on an ECU of the ribbed, glossy peristome laid across the frame where the helix was. Pulls back to the whole pitcher (lid, ribbed rim, speckled tube) in a dark jungle on "a plant that eats bugs". Pushes in on an ant on the back rim: front feet plant on "Insects"; the rear feet take one more step; the front feet slip; it slides down the wet inner slope and over the edge into the dark on "slip right off". The camera then pushes into the glint the ant leaves. | Shape match: the corrugated lip replaces the helix's coils |
| 18.53–22.94 | **S4**: the coated helix | Exact S2 camera, magnification, Y-fibre and dial speed. The rim glint becomes a bright run along the coated helix's film highlight. On "the same field" the helix turns and advances. Its tip reaches the fork at 21.07 s and clears it by 21.69 s. The camera stays still until the tip clears the landmark, then tracks alongside. | Glint match: the rim streak sits at y≈915, x≈140–710; the helix highlight is in the same place |
| 22.94–26.53 | **S5**: the retina | One tracking move compresses the journey; the dial counts +0 → +30 MIN. The curved retinal surface rises out of the gel ahead. The camera stays close on the arriving helix as it lands alone on "swarm". It then widens while the rest of the swarm pours in and gathers around it, all docked by "retina". A trailing helix sweeps close across the lens. | Continuous from S4 |
| loop | **S5 → S1** | The close pass is one function of time across the seam (`scenes/closePass.tsx`): the end plays its first 0.72 s and the opening plays the rest. Direction (left to right), size, depth and speed are identical across the loop. | |

## Science, and how the picture follows it

Sources (used as references for original artwork; no figures or footage were copied or traced):

- Wu et al., "A swarm of slippery micropropellers penetrates the vitreous body of the eye", *Science Advances* 4,
  eaat4388 (2018), doi:10.1126/sciadv.aat4388. Full text read via NCBI (PMC6214640).
- Max Planck Institute for Intelligent Systems news, "Nanorobots propel through the eye". The page could not be
  fetched from this environment (is.mpg.de is blocked by the network policy); its facts are covered by the paper.

| Fact (paper) | In the picture |
|---|---|
| Ex vivo **isolated pig eye** | S1 wide: a cutaway pig eye on its own in a shallow dish on a lab bench (lens, iris, ciliary body, sclera, choroid, retina with optic disc and vessels, optic nerve stub, muscle scraps). |
| Helical micropropellers, **left-handed**, silica body with a **magnetic segment**, a **silica head**, 2 µm long, ~500 nm across | One canonical left-handed helix with a round head and a darker magnetic segment at the head end. It is 10 world units long at 0.2 µm per unit (2 µm). |
| Driven by an **external rotating magnetic field** (custom three-axis Helmholtz coils; 8 mT, 70 Hz in the eye) | Coils flank the eye in the S1 wide. The field dial turns at the same rate as every driven helix in S2, S4 and S5; nothing moves without the field. |
| **Uncoated** propeller: "unable to complete one full rotation and only exhibits a wobbling motion" | S2: the bare helix rocks and never completes a turn; gel threads cling to it. |
| A **slippery liquid (perfluorocarbon) coating** inspired by the **Nepenthes pitcher plant's** peristome | S3 shows the plant and why its rim is slippery. S4 gives the helix a thin liquid film: a wet highlight and a translucent rim. "Borrowed a trick from" means inspiration; the picture never shows plant material on the robot. |
| Propellers move **between fibres** in the vitreous mesh | The coated helix threads past the Y-fork and every other fibre. No fibre is cut, bent or broken in any shot; fibres are deterministic and rendered whole. |
| **Tens of thousands** injected; reached the **retina within 30 minutes**; arrival confirmed by OCT near the optic disc | S1 plume of 1,400 visible specks plus the haze cloud. S5 dial counts to +30 MIN. The swarm docks on an intact retinal surface; no lesion or puncture is shown. |

## Deliberate departures (for readability)

1. **2.4 turns instead of the study's 1.8.** The extra coil makes "corkscrew" readable at phone size. A 1.8-turn helix
   read as a wave or a sperm cell in tests.
2. **A tapered pipette tip, not a needle.** The paper injects 100 µl into the vitreous with a pipette after a ~3 mm
   incision. The brief says "needle tip"; the picture draws a tapered pipette tip, which fits both.
3. **The field turns slowly** (1.67 Hz on screen vs 70 Hz in the eye) so the dial and the helix's turns can be followed.
4. **The retina's curvature is exaggerated**, and the swarm gathers as one visible patch. Hundreds of µm of travel are
   compressed into one tracking move, signposted by the +30 MIN counter.
5. **The ant's slip is staged for comedy timing** (plant, one more step, slip, slide). Real peristome aquaplaning is
   quicker and less theatrical.

## Sound

`tools/make_audio.py`. Every effect is placed from the picture's own event times (`audio/cues.json`, exported by
`tools/export_cues.ts`). Everything is circular, so the end-to-start loop is seamless.

- **Bare wobble:** two soft, uneven ticks at 11.30 s and 11.68 s; the second is 4 dB quieter and lower. There is no
  sweep.
- **Coated pass:** one smooth sweep from 20.54 s, peaking as the tip passes the fork (21.1–21.7 s).
- **The field:** the same soft rotating hum, one swell per turn, in S2 and S4. "The same field" is audible as well as
  visible.
- **Other effects:** injection pour, close pass whoosh (wraps the loop), pull and dive whooshes, a low landing for the
  whole eye, cut accents, ant footfalls, plant, rear step, wet squeak and slide, a faint plip, the glint sparkle,
  journey rush, counter ticks, landing touch, swarm docking taps, and a warm shimmer on "retina".
- **Music:** an original 11-bar E-minor bed (pad, round bass, marimba-like 3-3-2 plucks, light shaker), exactly 11
  bars over the film. It is ducked under the narrator and sits 16.6 dB below the voice.
- **Master:** −14.0 LUFS integrated, −1.6 dBTP ceiling (4× oversampled), at most 0.64 dB of limiting, loop seam jump
  0.0013.

## QA

See `qa/QA_V1.md`: every final check in the brief, with evidence in `qa/v1/`.

## Rebuild

    cd source && npm ci && cd ..
    ASR_ROOT=/tmp/asr python3 tools/make_narration.py          # only if re-aligning the narration (needs the sherpa-onnx models)
    cd source && npx esbuild ../tools/export_cues.ts --bundle --platform=node --outfile=/tmp/cues.js --log-level=error && node /tmp/cues.js ../audio/cues.json && cd ..
    python3 tools/make_audio.py mix_v1
    tools/render_resilient.sh mix_v1 exports/FGW_EYEBALL_SWARM_V1_1080x1920.mp4
    python3 tools/qa_video.py exports/FGW_EYEBALL_SWARM_V1_1080x1920.mp4 qa/v1
