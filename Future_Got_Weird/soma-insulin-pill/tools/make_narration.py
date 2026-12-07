#!/usr/bin/env python3
"""Chosen take -> narration master (48 kHz, 24-bit, mono), word timeline, caption chunks, SRT.
The locked words (production/NARRATION_LOCKED.txt) are spoken verbatim by take t1_tPvC. The take's samples are not
stretched, pitched or gain-changed. Two short beats of silence are inserted inside existing silent gaps (the take's own
floor there is -87 dBFS): +0.50 s after "dissolves the sugar," (the sugar gives way before the spring fires) and
+0.30 s after "stomach lining." (a beat before the insulin reveal). A tail of silence after the last word carries the
closing swallow into the loop. Word times are measured on the master with tools/align_zipformer.py.
usage: python3 tools/make_narration.py"""
import json, subprocess, hashlib, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from script import ROOT, DW
import numpy as np, soundfile as sf

SR, FPS = 48000, 30
TAKE_ID = 't1_tPvC'
TAKE = f'audio/narration/takes/{TAKE_ID}.mp3'
MASTER = 'audio/narration/FGW_SOMA_narration_V1.wav'
ALIGN = 'audio/narration/master_zipformer.json'
INSERTS = [(13.86, 0.50), (16.50, 0.30)]   # (cut point in take seconds, inserted silence seconds)
TAIL = 1.45
os.chdir(ROOT)

# caption chunks (phrase level): (number of words, emphasised words)
CHUNKS = [(4, []), (3, ['stab']), (5, ['stomach']), (4, ['swallow']), (3, ['curved']), (4, ['flip']), (4, ['tortoise']),
          (5, ['spring']), (7, ['sugar']), (5, ['moisture']), (3, ['dissolves']), (5, ['fires']), (4, ['lining']),
          (6, ['tip']), (4, ['insulin']), (5, []), (3, ['pigs']), (3, []), (5, ['shot']), (6, ['swallow'])]
assert sum(c[0] for c in CHUNKS) == len(DW), (sum(c[0] for c in CHUNKS), len(DW))

y = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', TAKE, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                                 capture_output=True, check=True).stdout, np.float32).copy()
parts, prev = [], 0
for t, d in INSERTS:
    k = int(round(t * SR))
    assert np.abs(y[k - 2400:k + 2400]).max() < 1e-3, ('insert point not silent', t)
    parts += [y[prev:k], np.zeros(int(round(d * SR)), np.float32)]; prev = k
parts.append(y[prev:])
z = np.concatenate(parts)
tmp = '/tmp/_soma_master_nopad.wav'
sf.write(tmp, z, SR, subtype='PCM_24')
subprocess.run([sys.executable, 'tools/align_zipformer.py', tmp, os.environ.get('ASR_ROOT', '/tmp/asr'), ALIGN], check=True, capture_output=True)
W = json.load(open(ALIGN))['words']
duration = round(round((W[-1]['end'] + TAIL) * FPS) / FPS, 3)
frames = int(round(duration * FPS))


def captions(W):
    caps, i = [], 0
    for nw, emph in CHUNKS:
        ws = W[i:i + nw]; i += nw
        caps.append({'text': ' '.join(w['word'] for w in ws), 'emph': emph, 'start': ws[0]['start'], 'end': ws[-1]['end']})
    for c in caps:
        c['show'] = round(max(0.0, c['start'] - 0.04), 3)
    for k, c in enumerate(caps):
        nxt = caps[k + 1]['show'] if k + 1 < len(caps) else duration
        c['hide'] = round(nxt if nxt - c['end'] < 0.9 else c['end'] + (0.25 if k + 1 == len(caps) else 0.5), 3)
    return caps


caps = captions(W)
tl = {'fps': FPS, 'frames': frames, 'duration': duration, 'take': TAKE_ID, 'inserts': INSERTS, 'captions': caps, 'words': W}
json.dump(tl, open('source/src/data/timeline.json', 'w'), indent=1)


def ts(t):
    ms = int(round(t * 1000)); return f'{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}'
with open('captions/FGW_SOMA_Pill.srt', 'w') as f:
    for k, c in enumerate(caps):
        end = c['end'] + 0.3 if k + 1 == len(caps) else min(c['hide'], caps[k + 1]['start'])
        f.write(f"{k + 1}\n{ts(c['start'])} --> {ts(end)}\n{c['text']}\n\n")
pad = np.zeros(int(round(duration * SR)), np.float32)
pad[:len(z)] = z[:len(pad)]
sf.write(MASTER, pad, SR, subtype='PCM_24')
with open('audio/narration/word_timings.csv', 'w') as f:
    f.write('index,word,start_s,end_s,start_frame\n')
    for i, w in enumerate(W): f.write(f"{i},{w['word']},{w['start']},{w['end']},{int(w['start'] * FPS)}\n")
print(json.dumps({'wav': MASTER, 'sha256': hashlib.sha256(open(MASTER, 'rb').read()).hexdigest(), 'take_s': round(len(y) / SR, 3),
                  'speech_end_s': W[-1]['end'], 'duration_s': duration, 'frames': frames, 'words': len(W)}, indent=1))
