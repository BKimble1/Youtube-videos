# Future Got Weird: They Injected a Swarm of Tiny Robots Into an Eyeball 😳

## V2 (final publish)

**Deliverables:**

- `exports/FGW_EYEBALL_SWARM_V2_FINAL_PUBLISH_2160x3840.mp4`: the primary master. A true 4K render from the vector
  source (Remotion at device scale 2), not an upscale. H.264 High, level 5.2, CRF 14, 30 fps, 750 frames (25.0 s).
- `exports/FGW_EYEBALL_SWARM_V2_1080x1920.mp4`: the same frames, downsampled with lanczos, at CRF 16.
- Both carry AAC 320 kb/s at 48 kHz.

**Report:** `production/V2_REPORT.md` covers every change from V1, shot by shot.

**QA:** `qa/QA_V2.md`, with evidence in `qa/v2/`.

## V1

**Deliverable:** `exports/FGW_EYEBALL_SWARM_V1_1080x1920.mp4`.

- 1080×1920, H.264, 30 fps, 796 frames (26.53 s).
- AAC 320 kb/s, 48 kHz.
- Narration ("Test Voice"), burned-in captions, original music and synthesised SFX.

**Report:** `production/V1_REPORT.md` covers:

- shots and transitions;
- how the picture follows the paper (Wu et al., *Sci. Adv.* 2018, doi:10.1126/sciadv.aat4388);
- deliberate departures;
- sound.

**QA:** `qa/QA_V1.md`, with evidence in `qa/v1/`:

- phone-size opening sheet;
- muted bare/coated comparison;
- the loop played twice;
- frame-to-frame temporal scan;
- caption keep-out.

## Layout

| Path | What |
|---|---|
| `source/` | Remotion project. Compositions: `EyeballSwarm` (the film) and `Sheet` (contact sheets for review). |
| `source/src/shots.ts` | Cuts, the field, the bare wobble, and the coated helix's motion, all derived from the measured word times. |
| `source/src/scenes/` | One file per region, plus the backdrop: `opening.tsx` + `eyeDiagram.tsx` (S1), `compare.tsx` (S2, S4, S5), `pitcher.tsx` (S3), `closePass.tsx` (the loop). |
| `source/src/gel/` | The helix and fibre renderers, and the painter-sorted item drawer. |
| `source/src/Captions.tsx` | Captions in the channel style: Nunito Black, white with a dark stroke, key words yellow. |
| `audio/narration/` | The chosen take, its ASR checks, the master WAV, and `voice_provenance.json`. |
| `audio/cues.json` | Picture event times for the mix (`tools/export_cues.ts`). |
| `audio/mix/` | The mix, stems and measurements. |
| `captions/FGW_EYEBALL_SWARM_V2.srt` | Sidecar captions (V1's are kept beside it). |
| `tools/` | Narration alignment, cue export, mix, resumable render, keep-out check, video QA. |

## Rebuild

    cd source && npm ci && cd ..
    cd source && npx esbuild ../tools/export_cues.ts --bundle --platform=node --outfile=/tmp/cues.js --log-level=error && node /tmp/cues.js ../audio/cues.json && cd ..
    ASR_ROOT=/tmp/asr python3 tools/make_narration.py      # only if the take changes: tightens pauses, writes the timeline
    python3 tools/make_audio.py mix_v2
    SCALE=2 SMALL=exports/FGW_EYEBALL_SWARM_V2_1080x1920.mp4 tools/render_resilient.sh mix_v2 exports/FGW_EYEBALL_SWARM_V2_FINAL_PUBLISH_2160x3840.mp4 source/out/frames_v2_4k

Notes:

- The render needs Chromium at the path in `source/remotion.config.ts`.
- The Python steps need numpy, scipy, soundfile and pyloudnorm.
- The render writes JPEG frames to `source/out/` in resumable 62-frame chunks, then encodes with x264 (CRF 14 at 4K, 16 at 1080).

Checks:

    cd source && npx esbuild ../tools/keepout.ts --bundle --platform=node --outfile=/tmp/ko.js --log-level=error && node /tmp/ko.js && cd ..
    python3 tools/qa_video.py exports/FGW_EYEBALL_SWARM_V2_1080x1920.mp4 qa/v2
    cd source && npx remotion still src/index.ts Sheet /tmp/sheet.png --props='{"fs":[0,30,200,320,450,500,600,700],"cols":4}' --scale=2   # a contact sheet of any frames
