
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
