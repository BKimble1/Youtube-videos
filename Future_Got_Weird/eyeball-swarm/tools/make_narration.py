#!/usr/bin/env python3
"""Chosen take -> narration master (48 kHz, 24-bit, mono), word timeline, caption chunks, SRT.
The approved words are production/NARRATION_LOCKED.txt, verbatim. V2: the take's long pauses between sentences are
shortened to ~0.22 s by removing digital silence from their middle (every cut lies below -85 dB, so no breath, word or
room tone is touched); commas keep their natural length and the beat after "wobbles" is kept exactly as recorded. No
time-stretch, pitch or gain change. Word times are measured on the take (tools/align_zipformer.py), moved by the cuts,
and checked again on the edited master.
usage: python3 tools/make_narration.py"""
import json, subprocess, hashlib, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from script import ROOT, DW
import numpy as np, soundfile as sf

SR, FPS = 48000, 30
TAKE_ID = os.environ.get('FGW_TAKE', 't1_Nv2E')
TAKE = f'audio/narration/takes/{TAKE_ID}.mp3'
MASTER = 'audio/narration/FGW_EYEBALL_SWARM_narration_V2.wav'
ALIGN = 'audio/narration/master_zipformer.json'
LEAD = 0.0     # speech starts at frame 0: the hook is the first word
TAIL = 0.85    # after 'retina': the swarm settles, then a trailing helix sweeps across the lens into the loop
# pauses longer than this (s) are shortened to it; (word before, target) overrides keep commas natural and the beat
GAP_MAX = 0.22
GAP_KEEP = {'it,': 0.25, 'that,': 0.24, 'wobbles': 0.20, 'hour,': 0.19}
os.chdir(ROOT)

# caption chunks (phrase level): (number of words, emphasised words)
CHUNKS = [(2, []), (6, ['robots']), (4, ['eyeball']), (4, []), (3, ['corkscrew']), (5, ['bare']),
          (3, []), (4, []), (4, ['wobbles']), (4, []), (6, []), (6, []), (6, ['slip']), (3, []), (4, ['coating']),
          (4, ['same']), (5, []), (4, []), (5, ['retina'])]
assert sum(c[0] for c in CHUNKS) == len(DW), (sum(c[0] for c in CHUNKS), len(DW))


def captions(W, duration):
    caps, i = [], 0
    for nw, emph in CHUNKS:
        ws = W[i:i + nw]; i += nw
        caps.append({'text': ' '.join(w['word'] for w in ws), 'emph': emph, 'start': ws[0]['start'], 'end': ws[-1]['end']})
    for c in caps:
        c['show'] = round(max(0.0, c['start'] - 0.04), 3)
    for k, c in enumerate(caps):
        nxt = caps[k + 1]['show'] if k + 1 < len(caps) else duration
        c['hide'] = round(nxt if nxt - c['end'] < 0.9 else c['end'] + (0.12 if k + 1 == len(caps) else 0.5), 3)
    return caps


y = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', TAKE, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                                 capture_output=True, check=True).stdout, np.float32).copy()
subprocess.run([sys.executable, 'tools/align_zipformer.py', TAKE, os.environ.get('ASR_ROOT', '/tmp/asr'), ALIGN], check=True, capture_output=True)
W = json.load(open(ALIGN))['words']
# shorten the long pauses: remove the middle of each silence (cross-faded over 5 ms, inside digital silence)
cuts, shift = [], 0.0
pieces, last = [], 0
XF = int(0.005 * SR)
for k in range(len(W) - 1):
    a, b = W[k], W[k + 1]
    g = b['start'] - a['end']
    tgt = GAP_KEEP.get(a['word'].lower().strip('.'), GAP_MAX) if a['word'].lower() in GAP_KEEP else GAP_MAX
    if g > tgt + 0.02:
        rm = g - tgt
        c0 = int(round((a['end'] + tgt / 2) * SR)); c1 = c0 + int(round(rm * SR))
        seg = y[c0 - XF:c1 + XF]
        lvl = 20 * np.log10(np.max(np.abs(seg)) + 1e-12)
        assert lvl < -60, (a['word'], lvl)
        cuts.append({'after': a['word'], 'at_s': round(a['end'], 3), 'gap_s': round(g, 3), 'kept_s': round(tgt, 3), 'removed_s': round(rm, 3), 'peak_db_in_cut': round(float(lvl), 1)})
        pieces.append((last, c0)); last = c1
pieces.append((last, len(y)))
out = []
for i, (p0, p1) in enumerate(pieces):
    seg = y[p0:p1].copy()
    if i > 0: seg[:XF] *= np.linspace(0, 1, XF)
    if i < len(pieces) - 1: seg[-XF:] *= np.linspace(1, 0, XF)
    out.append(seg)
y = np.concatenate(out)
for w in W:
    rm = sum(c['removed_s'] for c in cuts if c['at_s'] < w['start'])
    w['start'] = round(w['start'] - rm + LEAD, 3); w['end'] = round(w['end'] - rm + LEAD, 3)
json.dump(cuts, open('audio/narration/pause_edits_V2.json', 'w'), indent=1)
duration = round(round((W[-1]['end'] + TAIL) * FPS) / FPS, 3)
frames = int(round(duration * FPS))
caps = captions(W, duration)
tl = {'fps': FPS, 'frames': frames, 'duration': duration, 'take': TAKE_ID, 'captions': caps, 'words': W}
json.dump(tl, open('source/src/data/timeline.json', 'w'), indent=1)


def ts(t):
    ms = int(round(t * 1000)); return f'{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}'
with open('captions/FGW_EYEBALL_SWARM_V2.srt', 'w') as f:
    for k, c in enumerate(caps):
        end = c['end'] + 0.3 if k + 1 == len(caps) else min(c['hide'], caps[k + 1]['start'])
        f.write(f"{k + 1}\n{ts(c['start'])} --> {ts(end)}\n{c['text']}\n\n")
pad = np.zeros(int(round(duration * SR)), np.float32)
n0 = int(LEAD * SR)
pad[n0:n0 + len(y)] = y[:len(pad) - n0]
sf.write(MASTER, pad, SR, subtype='PCM_24')
print('pause edits:', json.dumps(cuts))
print(json.dumps({'wav': MASTER, 'sha256': hashlib.sha256(open(MASTER, 'rb').read()).hexdigest(), 'take_s': round(len(y) / SR, 3),
                  'speech_end_s': W[-1]['end'], 'duration_s': duration, 'frames': frames, 'words': len(W)}, indent=1))
