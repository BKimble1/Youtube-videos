# Production report: "This Pill Stabs You From the Inside"

Future Got Weird Short about MIT's SOMA self-orienting insulin capsule (*Science*, 2019, an experimental study in pigs).
It runs 27.867 s (836 frames at 30 fps) and loops seamlessly: the last frame is the hook's first frame, with the
needle about to fire.

## Research status (read first)

Web research was **not** run for this episode. A research sub-agent was stopped by an automated safeguard, and that
work was not redone in this conversation. The science below comes from three sources: the brief, the facts already
confirmed before the agent stopped, and general knowledge. Items marked **[verify]** were not checked against a primary
source during production. Check them before publishing, together with the two links in `deliverables/UPLOAD_TEXT.md`.

| Claim as shown or said | Basis | Status |
|---|---|---|
| MIT-led research, published in *Science* in 2019 (Abramson et al., "An ingestible self-orienting system for oral delivery of macromolecules", *Science* 363:611–615, DOI 10.1126/science.aau2277) | brief; citation details from memory | chip text per brief; **[verify]** volume, pages, DOI |
| Tested in pigs; experimental, not approved for people | brief | shown as "Experimental animal study · not an approved treatment" |
| The shape is inspired by the leopard tortoise, whose high domed shell lets it right itself | brief; confirmed before the agent stopped | shown (match cut) |
| A dense (steel) base under a lighter polymer dome, so it has one stable orientation (base down) | confirmed before the agent stopped | shown; exact materials **[verify]** |
| About blueberry-sized | MIT News description | not stated on screen; the paper gives no overall dimensions in what was confirmed |
| A compressed spring held back by a disc or plug of caramelised sugar, which dissolves in stomach fluid | brief; confirmed | shown; the plug's exact geometry is illustrative |
| The needle's tip is compressed (near-pure) insulin and dissolves in the tissue | brief; confirmed | shown; dissolving time compressed |
| The needle goes into the stomach lining, not through the wall | brief | the tip ends in the mucosa / top of the submucosa; depth illustrative |
| Insulin reached the blood in pigs | general knowledge of the paper | the monitor reads "INSULIN IN BLOOD" with an unlabelled rising trace and no numbers; **[verify]** before keeping it |
| The 2022 liquid-injection variant (L-SOMA) | not used, per the brief | — |

**Simplified for clarity** (the description says so):
- All sizes and depths are illustrative.
- The dome interior is drawn hollow.
- The bore, the exit hole, the carrier plate and the needle shaft are schematic.
- The sugar dissolving is shown as a labelled TIME-LAPSE.
- The insulin tip dissolves in about 0.6 s on screen.

The character swallowing the device frames "When you swallow it" as a hypothetical. Every claim about evidence is
tied to the pig study, and nothing on screen states or implies approval for people.

## Shot list and timings (from `source/src/Film.tsx`, words from the 48 kHz master)

| # | Time (s) | Shot | Key syncs |
|---|---|---|---|
| S1 | 0 – 3.86 | Hook: the device standing on the stomach floor fires its needle on frame 0 (speed lines, camera jolt, tissue dent). Punch-in on "STAB", then one continuous pull-back to the whole stomach. No logo, no fade. | stab 1.36, stomach 3.04 |
| S2 | 3.86 – 6.93 | The guesser pinches the capsule and swallows (gulp). An anatomy window opens; the camera follows it down the oesophagus (peristaltic ring) into the stomach. It lands on its side, rocks, starts to roll. | swallow 4.17, curved 5.06, flip 6.15 |
| S3 | 6.93 – 7.86 | **Match cut** to a leopard tortoise in the device's exact outline, angle (52°) and position. It rocks, flails and plants its neck. **Match cut** back as both pass 52° in the same direction. | tortoise 7.34 |
| S3b | 7.86 – 8.24 | The device finishes the roll, overshoots and settles on its base. | |
| S4 | 8.2 – 11.6 | Push into a section view (circular wipe). SPRING, NEEDLE and SUGAR are labelled with glows. | spring 9.29, sugar 10.89 |
| S5 | 11.6 – 14.8 | Moisture rises through the exit hole; the sugar dissolves (TIME-LAPSE chip, building tremor). | moisture 11.64, dissolves 12.70 |
| S6 | 14.80 | The last sliver cracks and the spring fires in 3 frames. The camera whips down with the needle into the lining (no blood). STOMACH LINING label. | fires 14.85, lining 16.45 |
| S7 | 17.4 – 20.03 | Extreme macro on the tip. It turns to insulin (INSULIN label), dissolves, and a few grains drift to a capillary. | tip 17.51, insulin 19.07 |
| S8 | 20.03 – 22.92 | Lab: a pig with an x-ray window showing the device in its stomach, the "INSULIN IN BLOOD" monitor and the chip "MIT-LED RESEARCH · SCIENCE, 2019 / Experimental animal study · not an approved treatment". The pig grunts happily. | pigs 22.29 |
| S9 | 22.92 – 27.87 | The guesser: a syringe comes up (wince on "SHOT") and goes away. The capsule comes up and is swallowed. The camera dives through the window into the stomach; the device lands upright on exactly the hook's first frame. | shot 24.52, swallow 25.57, needle 26.13 |

### Transitions (all verified frame by frame in `production/qa/1080/sheet_cuts.png` and the temporal scan)

| Time | Transition | How it was verified |
|---|---|---|
| 3.867 | Hard cut, hook → bust | planned cut (frame 116) |
| 6.933 | Match cut, device → tortoise | same outline (the tortoise is drawn on the device's own outline) at the same angle (52°), same camera, same ground line |
| 7.867 | Match cut, tortoise → device | both passing 52° in the same direction; the device's roll continues |
| 20.033 | Hard cut, stomach macro → lab | planned cut |
| 22.933 | Hard cut, lab → bust | planned cut |
| 27.833 → 0 | **Loop seam**: the device lands upright on the hook's first frame (same camera, pose and dent) | last vs first frame: see QA |

The anatomy window opens out smoothly, ending at camera zoom 3, so the bust never pops away during the two dives.
This was fixed after the first review render, where frames 134, 161 and 807 popped.

## Narration

The narration is the exact locked text (`production/NARRATION_LOCKED.txt`), read by the channel's ElevenLabs
narrator voice. The settings, the chosen take and the reasons are in `audio/narration/voice_provenance.json`. It was
generated once (two variations); nothing was regenerated.

The master edits were two silences inserted inside existing gaps (+0.50 s after "dissolves the sugar," for the tension
beat, +0.30 s after "stomach lining."). The words themselves were not edited.

## Sound (`tools/make_audio.py`, log `audio/sfx_log_mix_v1.json`)

Every effect is synthesised and placed at the picture's own event times: the same word timings and constants the
scenes use. The mix uses an original, loopable music bed in E minor (12 bars over the film). The music drops away
under the tension and the firing, then returns. Ambience changes per location: gut, room, savanna and lab.

The master chain is the BIOSENTER one: a gentle voice compressor, voice-keyed ducking, a circular true-peak limiter
and −14 LUFS. The loudest effect is the spring firing at 14.80 s, as the brief asks.

| t (s) | effect | level (dB) | bus |
|---|---|---|---|
| 1.24 | punch-in whoosh (STAB) | -24 | tex |
| 1.86 | pull-back whoosh to the whole stomach | -23 | tex |
| 2.94 | low bloom on "stomach" | -24 | accent |
| 4.00 | hand brings the capsule up | -32 | tex |
| 4.42 | capsule taps the lip | -30 | dot |
| 4.49 | gulp | -20 | dot |
| 4.59 | down the oesophagus (peristaltic squeeze) | -26 | tex |
| 5.15 | drop into the stomach | -27 | tex |
| 5.48 | lands on its side | -15 | dot |
| 5.63 | rocking | -24 | dot |
| 6.10 | starts to roll | -27 | tex |
| 6.95 | leg scrabble on sand | -31 | tex |
| 7.11 | tortoise rocks back | -24 | dot |
| 7.32 | tortoise rocks (sand scrape) | -24 | dot |
| 7.55 | tortoise rocks again | -24 | dot |
| 7.86 | roll completes | -25 | tex |
| 8.19 | settles upright on its base | -16 | dot |
| 8.30 | section view wipes in | -25 | tex |
| 8.88 | section reveal glint | -29 | dot |
| 9.29 | the spring: a tiny tense ping | -25 | dot |
| 9.30 | label: SPRING | -29 | dot |
| 9.95 | label: NEEDLE | -30 | dot |
| 10.84 | sugar glow | -30 | dot |
| 10.90 | label: SUGAR | -29 | dot |
| 11.70 | moisture seeps in through the exit hole | -24 | tex |
| 11.75 | time-lapse clock (fast) | -33 | dot |
| 12.55 | sugar dissolving (fizz) | -25 | tex |
| 13.00 | tension riser to the release | -26 | tex |
| 13.40 | spring strains (creak) | -32 | dot |
| 13.73 | spring strains (creak) | -31 | dot |
| 14.06 | spring strains (creak) | -30 | dot |
| 14.39 | spring strains (creak) | -29 | dot |
| 14.77 | last of the sugar cracks | -22 | dot |
| 14.80 | SPRING FIRES: snap, twang, needle into the lining | -6 | accent |
| 14.82 | camera whip down with the needle | -20 | tex |
| 16.40 | lining highlight | -30 | dot |
| 17.45 | push into extreme macro | -26 | tex |
| 19.02 | INSULIN reveal (crystalline) | -19 | accent |
| 19.35 | tip dissolving into the tissue | -30 | tex |
| 19.91 | cut to the lab | -26 | tex |
| 20.20 | study chip | -28 | dot |
| 20.38 | x-ray window opens | -29 | tex |
| 20.65 | monitor beep | -32 | dot |
| 22.27 | pig grunt (happy) | -22 | dot |
| 23.40 | syringe comes up | -27 | tex |
| 24.42 | syringe needle glint | -26 | dot |
| 24.54 | wince sting (descending) | -28 | dot |
| 24.95 | syringe away / capsule in | -28 | tex |
| 25.65 | capsule taps the lip | -30 | dot |
| 25.72 | gulp | -20 | dot |
| 25.79 | down the oesophagus | -27 | tex |
| 25.95 | final dive into the stomach | -20 | tex |
| 27.12 | lands upright (loops into the firing) | -17 | dot |
| 27.81 | hook: needle fires into the lining | -10 | accent |

## QA: eight passes (evidence in `production/qa/`)

**1. Science**
- Every on-screen claim is in the table above. The only on-screen citation is the brief's chip.
- The device is never shown as approved. The pig chip carries "Experimental animal study · not an approved treatment". L-SOMA is not shown.
- The needle stops in the lining (mucosa into the top of the submucosa); it never reaches the muscle layers or the outside of the wall. No blood.
- **Open:** the **[verify]** items above. Web research was not run.

**2. Animation** (sheets: `sheet_every_0.5s.png`, `sheet_cuts.png`, `sheet_firing.png`)
- The roll runs without slip on the device's own outline (`restOnFloor`). The landing rock is a damped wobble.
- The spring fires in 3 frames (14.80–14.90 s). The tissue dents and the camera jolts.
- The measured scan of the final file found **0 unplanned large changes** and **0 unplanned single-frame spikes**.
- The longest near-static run is **4 frames** (no frozen holds).
- The first review render had three window pops: frames 134, 161 and 807. They were fixed and re-verified.
- **Noted, not fixed:** the tortoise is a simple 2D cartoon on screen for about 0.9 s, and its legs read best in motion. The pig scene's camera moves only slightly (6% push).

**3. Retention**
- Frame 0 is the needle already firing; the first sound is the snap.
- There is a visual change at least every 0.5–1.5 s: the punch-in, pull-back, swallow, window, landing, two match cuts, section wipe, three labels, time-lapse, firing, macro, insulin, lab, syringe, swallow and dive.
- No outro. The last frame is the first frame.

**4. Silent viewing** (captions on, sound off)
- Captions carry every word in the house style. The key words (STAB, STOMACH, SWALLOW, CURVED, FLIP, TORTOISE, SPRING, SUGAR, MOISTURE, DISSOLVES, FIRES, LINING, TIP, INSULIN, PIGS, SHOT, SWALLOW) are yellow capitals.
- On-screen labels carry the mechanism: SPRING, NEEDLE, SUGAR, TIME-LAPSE, STOMACH LINING, INSULIN, LEOPARD TORTOISE, and the study chip.

**5. Audio** (`audio/mix/mix_measure_mix_v1.json`, `production/qa/asr_final_mix.json`)
- **Mix:** −14.0 LUFS integrated, −1.6 dBTP (4× oversampled) in the mix and in the encoded 1080p file (ffmpeg ebur128).
- **Levels:** voice −17.0 LUFS. Effects sit 13.3 dB under the voice and music 17.4 dB under it. The limiter applies at most 0.8 dB of gain reduction.
- **Loudest effect:** the spring firing at 14.80 s (−3.6 dBFS peak on the effects stem).
- **Loop:** the hook's snap wraps from the end into frame 0.
- **ASR of the final mix:**
  - Whisper: **0 word errors** against the locked text.
  - Zipformer: 1 error, "insolent" for "insulin". That is the same model quirk as on the dry narration (`voice_provenance.json`).
- **Not done:** the mix was not listened to in real time (no playback here). It was checked by measurement and transcription only.

**6. Mobile and phone** (`qa_render.json`)
- **Phone-speaker simulation** (300 Hz–7 kHz band): −16.0 LUFS. The voice stays on top. The loudest 100 ms moments are "SHOT" (24.6 s), "SWALLOW" (4.4 s) and the firing (14.7 s).
- **Safe zones:**
  - Captions: top zone (y 300, x 110–870).
  - Labels are kept left of x 900, outside the Shorts button column. The STOMACH LINING and INSULIN chips were moved in for this.
  - The pig chip is at y 505. Nothing important sits below y 1500 except the TIME-LAPSE chip (y 1470), centred.
- `cropdetect`: 1080:1920:0:0 (no bars).

**7. Comparison with previous Shorts** (BIOSENTER sheet, eel, dead spider, cyborg cockroach)
- **Same as the house style:**
  - caption treatment and positions
  - gut palette (warm maroon depths, salmon mucosa)
  - Weird Crew guesser rig
  - ElevenLabs narrator
  - −14 LUFS master chain
  - a hook that starts mid-action
  - "tested in pigs" honesty chip
  - a seamless loop, no outro
- **Difference:** BIOSENTER uses a 3D-shaded robot and a dark blueprint pig diagram. This episode is flat 2D SVG throughout, with a lab-pen pig. It reads more like a cartoon explainer and less volumetric than BIOSENTER.

**8. Final render** (`production/qa/1080/qa_render.json`, `production/qa/2160/qa_render.json`)

| | 1080×1920 | 2160×3840 (native, `--scale=2`) |
|---|---|---|
| File | `deliverables/FGW_SOMA_Pill_1080x1920.mp4` (13.8 MB) | `deliverables/FGW_SOMA_Pill_2160x3840.mp4` (31.4 MB) |
| Video | H.264 High, yuv420p, BT.709 (space/primaries/transfer), 30 fps, CRF 16 slow | same |
| Frames / duration | 836 decoded, 27.88 s container, no decode errors | 836, 27.88 s, no decode errors |
| Audio | AAC 48 kHz stereo, 317 kb/s | same |
| Loudness (from the file) | −14.0 LUFS, −1.6 dBTP | −14.0 LUFS, −1.6 dBTP |
| Unplanned changes / spikes | 0 / 0 | 0 / 0 |
| Longest near-static run | 4 frames | 5 frames |
| Loop seam (last vs first frame, mean abs diff) | 1.95 (0.08× a typical frame change) | 1.81 (0.07×) |
| Black bars | none (1080:1920:0:0) | none (2160:3840:0:0) |

The 4K file is a native vector render at twice the resolution, not an upscale: lines and text are sharp at 2160 px.
Render times were 8 min (1080p) and 55 min (4K).

## Known limits and next steps
1. **Verify the [verify] items and both links** before posting (no web research was possible during production).
2. The mix was judged by measurement and ASR, not by ear. Give it one listen on a phone and on headphones.
3. The "INSULIN IN BLOOD" monitor (S8) is generic. If the paper's pig data are not to be summarised that way, change
   the label in `source/src/scenes/Pigs.tsx` or remove the trace.
4. Alternative title: "This Pill Injects You From Inside Your Stomach" (in `deliverables/UPLOAD_TEXT.md`).
