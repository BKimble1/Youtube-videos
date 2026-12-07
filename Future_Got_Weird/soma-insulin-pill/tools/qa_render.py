#!/usr/bin/env python3
"""Measured QA of a rendered SOMA file.
  - ffprobe (size, fps, frames, duration, codecs, colour) and a full decode (errors fail)
  - frame-to-frame change at 270x480: every large change listed as a planned cut or flagged
  - the longest near-static run (no frozen holds over 1 s)
  - loop seam: last frame vs first frame, against the typical neighbouring-frame change
  - black-bar check (cropdetect)
  - loudness of the file's own audio (ffmpeg ebur128: integrated LUFS, true peak)
  - phone-speaker simulation (300 Hz - 7 kHz band, mono): voice still dominant, the firing still the loudest effect
  - contact sheets: every 0.5 s, and frames around every cut
usage: python3 tools/qa_render.py <video.mp4> <out_dir>"""
import json, subprocess, sys, os, re
import numpy as np
from PIL import Image, ImageDraw

src, out = sys.argv[1:3]
os.makedirs(out, exist_ok=True)
EP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MM = json.load(open(os.path.join(EP, 'audio/mix/mix_measure_mix_v1.json')))
C = MM['cues']
run = lambda a: subprocess.run(a, capture_output=True, text=True)
pr = json.loads(run(['ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', src]).stdout)
vs = [s for s in pr['streams'] if s['codec_type'] == 'video'][0]
au = [s for s in pr['streams'] if s['codec_type'] == 'audio']
dec = run(['ffmpeg', '-v', 'error', '-i', src, '-f', 'null', '-'])
W, H = 270, 480
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-vf', f'scale={W}:{H}', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
fr = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3).astype(np.float32)
n = len(fr); fps = eval(vs['r_frame_rate'])
d = np.abs(np.diff(fr, axis=0)).mean(axis=(1, 2, 3))
PLANNED = [(0.0, 0.25, 'S1 hook: needle fires, camera jolt'), (C['stab'] - 0.15, C['stab'] + 0.6, 'S1 punch-in on STAB'),
           (C['J']['cutIn'] - 0.04, C['J']['cutIn'] + 0.07, 'CUT S1 -> S2 (bust)'),
           (C['J']['match1'] - 0.04, C['J']['match1'] + 0.07, 'MATCH CUT device -> tortoise'),
           (C['MATCH2'] - 0.04, C['MATCH2'] + 0.07, 'MATCH CUT tortoise -> device'),
           (8.25, 9.0, 'S4 section view wipes in'),
           (C['TF'] - 0.05, C['TF'] + 0.35, 'S6 spring fires, whip down with the needle'),
           (C['PIGS'] - 0.04, C['PIGS'] + 0.07, 'CUT -> S8 pigs'), (C['PAYOFF'] - 0.04, C['PAYOFF'] + 0.07, 'CUT -> S9 payoff'),
           (27.15, 27.35, 'S9 window view hands over to the organ view'),
           (5.25, 5.55, 'WINDOW WIPE S2: the anatomy window rim sweeps off frame during the dive'),
           (26.8, 27.12, 'WINDOW WIPE S9: the anatomy window rim sweeps off frame during the dive'),
           (C['stab'] + 0.5, C['stomach'], 'CAMERA MOVE S1 pull-back to the whole stomach'),
           (C['J']['inMouth'] - 0.1, C['J']['land'] + 0.4, 'CAMERA MOVE S2 swallow, follow down, dive into the stomach'),
           (8.95, 9.4, 'CAMERA MOVE S4 push to the spring'), (17.42, 18.4, 'CAMERA MOVE S7 push into extreme macro'),
           (C['P']['inMouth'] - 0.5, C['P']['end'], 'CAMERA MOVE S9 to the mouth, follow down, dive into the stomach')]
big = np.where(d > max(6.0, np.median(d) * 6))[0]
changes = []
for i in big:
    tt = (i + 1) / fps
    why = next((w for a, b, w in PLANNED if a <= tt <= b), None)
    changes.append({'frame': int(i + 1), 't': round(tt, 3), 'mad': round(float(d[i]), 2), 'planned': why or 'UNPLANNED - review'})
# single-frame spikes: a change far above both of its neighbourhoods (a pop, not a move)
spikes = []
for i in range(len(d)):
    nb = np.concatenate([d[max(0, i - 3):i], d[i + 1:i + 4]])
    if len(nb) and d[i] > 10 and d[i] > 2.5 * np.median(nb):
        tt = (i + 1) / fps
        spikes.append({'frame': int(i + 1), 't': round(tt, 3), 'mad': round(float(d[i]), 2), 'neighbour_median': round(float(np.median(nb)), 2),
                       'planned': next((w for a, b, w in PLANNED if a <= tt <= b and not w.startswith('CAMERA')), 'UNPLANNED SPIKE - review')})
static = d < 0.15
best = cur = 0
for s in static:
    cur = cur + 1 if s else 0; best = max(best, cur)
seam = float(np.abs(fr[-1] - fr[0]).mean())
crop = re.findall(r'crop=(\d+:\d+:\d+:\d+)', run(['ffmpeg', '-v', 'info', '-i', src, '-vf', 'cropdetect=24:2:0', '-frames:v', '400', '-f', 'null', '-']).stderr)
crops = sorted(set(crop))
eb = run(['ffmpeg', '-v', 'info', '-nostats', '-i', src, '-af', 'ebur128=peak=true', '-f', 'null', '-']).stderr
I = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', eb)[-1]); TP = float(re.findall(r'Peak:\s+(-?[\d.]+) dBFS', eb)[-1])
# phone speaker: band-limit the file's audio and find the loudest 100 ms moments
pa = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-ac', '1', '-ar', '16000', '-af', 'highpass=f=300,highpass=f=300,lowpass=f=7000', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
y = np.frombuffer(pa, np.float32); w = 1600
r = 20 * np.log10(np.sqrt((y[:len(y) // w * w].reshape(-1, w) ** 2).mean(1)) + 1e-9)
top = [(round(i * 0.1, 1), round(float(r[i]), 1)) for i in np.argsort(-r)[:6]]
eb2 = run(['ffmpeg', '-v', 'info', '-nostats', '-i', src, '-af', 'highpass=f=300,highpass=f=300,lowpass=f=7000,ebur128', '-f', 'null', '-']).stderr
Iphone = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', eb2)[-1])
# contact sheets
def sheet(ts, name, cols=8):
    ims = [Image.fromarray(fr[min(n - 1, int(round(t * fps)))].astype(np.uint8)) for t in ts]
    rows = (len(ims) + cols - 1) // cols
    S = Image.new('RGB', (cols * W, rows * H), (20, 20, 20)); dr = ImageDraw.Draw(S)
    for k, (im, t) in enumerate(zip(ims, ts)):
        x, yy = (k % cols) * W, (k // cols) * H; S.paste(im, (x, yy)); dr.rectangle([x, yy, x + 84, yy + 16], fill=(0, 0, 0)); dr.text((x + 3, yy + 3), f'{t:.2f}s f{int(round(t * fps))}', fill=(255, 255, 0))
    S.save(os.path.join(out, name))
sheet(list(np.arange(0, n / fps, 0.5)), 'sheet_every_0.5s.png')
cuts = [C['J']['cutIn'], C['J']['match1'], C['MATCH2'], C['PIGS'], C['PAYOFF']]
sheet([c + k / fps for c in cuts for k in (-2, -1, 0, 1)], 'sheet_cuts.png', 8)
sheet([(n - 3) / fps, (n - 2) / fps, (n - 1) / fps, 0, 1 / fps, 2 / fps, 3 / fps, 4 / fps], 'sheet_loop_seam.png', 8)
sheet([C['TF'] + k / fps for k in range(-3, 9)], 'sheet_firing.png', 6)
res = {'file': os.path.basename(src), 'bytes': int(pr['format']['size']), 'width': vs['width'], 'height': vs['height'], 'codec': vs['codec_name'], 'profile': vs.get('profile'),
       'pix_fmt': vs['pix_fmt'], 'color_space': vs.get('color_space'), 'color_primaries': vs.get('color_primaries'), 'color_transfer': vs.get('color_transfer'),
       'fps': vs['r_frame_rate'], 'frames_decoded': n, 'duration_s': float(pr['format']['duration']),
       'audio': [{'codec': a['codec_name'], 'sr': a['sample_rate'], 'ch': a['channels'], 'bit_rate': a.get('bit_rate')} for a in au],
       'decode_errors': dec.stderr.strip()[:500] or None, 'median_frame_change': round(float(np.median(d)), 3),
       'large_changes': changes, 'unplanned_large_changes': sum(c['planned'].startswith('UNPLANNED') for c in changes),
       'spikes': spikes, 'unplanned_spikes': sum(x['planned'].startswith('UNPLANNED') for x in spikes), 'longest_static_run_frames': int(best), 'loop_seam_mad': round(seam, 2), 'loop_seam_vs_p95_neighbour': round(seam / float(np.percentile(d, 95)), 2),
       'cropdetect': crops, 'integrated_lufs': I, 'true_peak_dbfs': TP, 'phone_band_integrated_lufs': Iphone, 'phone_band_loudest_100ms': top}
json.dump(res, open(os.path.join(out, 'qa_render.json'), 'w'), indent=1)
print(json.dumps(res, indent=1))
