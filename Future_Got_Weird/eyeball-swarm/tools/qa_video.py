#!/usr/bin/env python3
"""Post-render QA on the exported MP4 (reads the video, writes evidence to qa/):
  1. temporal scan: mean absolute change between consecutive frames, and the share of pixels that change a lot; spikes
     away from the planned cuts are flagged (fibre flicker, pops, scale jumps)
  2. phone-size opening sheet: the first 6.5 s at 360x640 (the size a phone shows a Short in the feed)
  3. muted comparison sheet: shot 2 and shot 4 at matching moments side by side (is the fork difference obvious?)
  4. loop strip: the last 1.0 s followed by the first 1.0 s, played twice (end -> start -> end -> start)
usage: python3 tools/qa_video.py <video.mp4> <qa_dir>
"""
import json, os, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw

VID, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
W, H = 270, 480  # analysis size
cmd = ['ffmpeg', '-v', 'error', '-i', VID, '-vf', f'scale={W}:{H}:flags=area', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']
raw = subprocess.run(cmd, capture_output=True, check=True).stdout
F = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3).astype(np.float32)
n = len(F)
EP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
cues = json.load(open(os.path.join(EP, 'audio/cues.json')))
cuts = [round(cues[k] * 30) for k in ('CUT2', 'CUT3', 'CUT4')]
# 1. temporal scan (luma)
Y = F @ np.array([0.2126, 0.7152, 0.0722], np.float32)
d = np.abs(np.diff(Y, axis=0))
mad = d.mean(axis=(1, 2))
big = (d > 40).mean(axis=(1, 2))
rows = []
med = np.median(mad)
for i in range(n - 1):
    f = i + 1
    local = np.median(mad[max(0, i - 6):i + 7])
    spike = mad[i] > 3 * max(local, 0.5) and mad[i] > 4
    rows.append({'frame': f, 't': round(f / 30, 3), 'mad': round(float(mad[i]), 3), 'big_px': round(float(big[i]), 4), 'cut': f in cuts, 'spike': bool(spike and f not in cuts)})
flag = [r for r in rows if r['spike']]
seam = float(np.abs(Y[0] - Y[-1]).mean())
json.dump({'frames': n, 'cuts': cuts, 'median_mad': round(float(med), 3), 'loop_seam_mad': round(seam, 3), 'flagged': flag, 'rows': rows}, open(os.path.join(OUT, 'temporal_scan.json'), 'w'), indent=1)
print('frames', n, 'median change', round(float(med), 2), 'loop seam change', round(seam, 2), '| flagged (not cuts):', [(r['frame'], r['mad']) for r in flag])
print('cut frames change:', [(r['frame'], r['mad']) for r in rows if r['cut']])
# 1b. motion in every second: the share of the frame that moves (> 6 levels between consecutive frames), per 1 s window,
# and its quietest half-second; a held composition shows as a near-zero window
moving = (d > 6).mean(axis=(1, 2))
win = []
for s0 in range(0, n - 1, 30):
    m = moving[s0:s0 + 30]
    q = min(float(moving[k:k + 15].mean()) for k in range(s0, max(s0 + 1, min(n - 16, s0 + 16))))
    win.append({'second': s0 // 30, 'moving_share_mean': round(float(m.mean()), 4), 'quietest_half_second': round(q, 4)})
json.dump(win, open(os.path.join(OUT, 'motion_per_second.json'), 'w'), indent=1)
print('motion per second (share of frame moving, quietest 0.5 s):', [(w['second'], w['moving_share_mean'], w['quietest_half_second']) for w in win])

def grab(frames, size):
    cmd = ['ffmpeg', '-v', 'error', '-i', VID, '-vf', f"select='{'+'.join(f'eq(n,{k})' for k in frames)}',scale={size[0]}:{size[1]}:flags=area", '-vsync', '0', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']
    r = subprocess.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(r, np.uint8).reshape(-1, size[1], size[0], 3)

def sheet(frames, size, cols, path, labels=None):
    imgs = grab(sorted(set(frames)), size)
    lut = dict(zip(sorted(set(frames)), imgs))
    rws = (len(frames) + cols - 1) // cols
    S = Image.new('RGB', (cols * size[0], rws * size[1]), (17, 17, 17))
    dr = ImageDraw.Draw(S)
    for k, f in enumerate(frames):
        x, y = (k % cols) * size[0], (k // cols) * size[1]
        S.paste(Image.fromarray(lut[f]), (x, y))
        dr.rectangle([x, y, x + 120, y + 16], fill=(0, 0, 0))
        dr.text((x + 3, y + 2), labels[k] if labels else f'{f} {f / 30:.2f}s', fill=(255, 216, 74))
    S.save(path)
# 2. phone-size opening (360x640)
sheet([0, 6, 12, 18, 24, 30, 45, 60, 68, 75, 82, 90, 105, 120, 140, 160, 175, 195], (360, 640), 6, os.path.join(OUT, 'phone_opening.png'))
# 3. muted comparison: matching moments after the field comes on, bare (top) vs coated (bottom)
f2, f4 = round(cues['FIELD2'] * 30), round(cues['FIELD4'] * 30)
offs = [0, 10, 20, 30, 40, 50]
fr = [f2 + o for o in offs] + [f4 + o for o in offs]
sheet(fr, (270, 480), 6, os.path.join(OUT, 'muted_compare.png'), [f'bare +{o / 30:.2f}s' for o in offs] + [f'coated +{o / 30:.2f}s' for o in offs])
# 4. the loop, twice: last 30 frames then first 30 frames, every 5th
tail = list(range(n - 30, n, 5)); head = list(range(0, 30, 5))
sheet(tail + head + tail + head, (216, 384), 12, os.path.join(OUT, 'loop_twice.png'), [f'end {f}' for f in tail] + [f'start {f}' for f in head] + [f'end {f}' for f in tail] + [f'start {f}' for f in head])
print('sheets ->', OUT)
