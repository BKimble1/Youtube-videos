# Future Got Weird: "This Pill Stabs You From the Inside" (SOMA insulin capsule)

A 27.9 s vertical Short, 1080×1920 and native 2160×3840 at 30 fps. It covers MIT's self-orienting insulin capsule
(SOMA, *Science* 2019, an experimental study in pigs). It was built with the house pipeline: Remotion SVG animation,
the Weird Crew "guesser", the channel's ElevenLabs narrator, the caption treatment, and the synthesised sound and mix
chain from the BIOSENTER episode.

## Files

| What | Where |
|---|---|
| Final 1080×1920 | `deliverables/FGW_SOMA_Pill_1080x1920.mp4` |
| Final 2160×3840 (native, rendered at 2×) | `deliverables/FGW_SOMA_Pill_2160x3840.mp4` |
| Thumbnail | `deliverables/FGW_SOMA_Pill_thumbnail_1080x1920.png` |
| Title, description, pinned comment | `deliverables/UPLOAD_TEXT.md` |
| Production report (science notes, transitions, QA) | `production/REPORT.md` |
| QA evidence (sheets, measurements) | `production/qa/` |
| Locked narration text | `production/NARRATION_LOCKED.txt` |
| Narration master (48 kHz / 24-bit), takes, provenance | `audio/narration/` |
| Word timings, transcript | `audio/narration/word_timings.csv`, `captions/FGW_SOMA_Pill.srt`, `captions/FGW_SOMA_Pill_transcript.txt` |
| Final mix, stems, measurements, effects log | `audio/mix/`, `audio/sfx_log_mix_v1.json` |
| Remotion source | `source/` (`src/Film.tsx` is the timeline; `src/scenes/*`, `src/art/*`) |
| Tools | `tools/` (narration, alignment, ASR, sound design and mix, render QA) |

## Rebuild

```bash
cd source && npm ci
# narration timeline (already built): ASR_ROOT=<sherpa models> python3 ../tools/make_narration.py
python3 ../tools/make_audio.py mix_v1          # -> source/public/audio/mix_v1.wav
npx remotion render src/index.ts SomaV1 out/FGW_SOMA_Pill_1080x1920.mp4 --props='{"audio":"mix_v1","captions":true}' \
  --codec=h264 --crf=16 --x264-preset=slow --pixel-format=yuv420p --color-space=bt709 --audio-codec=aac --audio-bitrate=320k
# native 4K: the same command with --scale=2
npx remotion still src/index.ts Thumb out/thumb.png
python3 ../tools/qa_render.py out/FGW_SOMA_Pill_1080x1920.mp4 ../production/qa/1080
```
`node stills.mjs <out.png> SomaV1 "t1,t2,..." [cols] [scale]` renders a contact sheet of any frames. Each frame is a
separate document, so SVG ids never collide.
