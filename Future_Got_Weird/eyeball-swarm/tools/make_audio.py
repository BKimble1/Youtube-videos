#!/usr/bin/env python3
"""EYEBALL SWARM sound: synthesised effects placed from the picture's own event times (audio/cues.json, exported from
the scene code by tools/export_cues.ts), an original loop-seamless music bed, and the channel master chain (gentle voice
compressor, voice peak limiter, voice-keyed ducking, circular true-peak limiter, -14 LUFS).

Everything is circular: effects that cross the end wrap to the start (the close pass that joins the end to the opening),
filters run as if the film were periodic, and the music is exactly 11 bars of 4/4 over the film, so the loop is seamless.

Sound design, by the brief (V2 adds the injection, the dive, the robot's spin, the ant's struggle and fall, and the
swarm settling; the elapsed-time counter went with the on-screen dial):
  - the bare helix: two soft, uneven ticks where it tries to turn and fails (no sweep)
  - the coated helix: one smooth sweep as the same field carries it past the fork
  - the field itself: the same soft rotating hum in both comparisons (same rate), so "the same field" is audible too
  - music stays under the narrator (ducked by the voice)

usage: python3 tools/make_audio.py <mix_name>        (writes source/public/audio/<mix_name>.wav and audio/mix/...)
"""
import json, os, sys, hashlib
import numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import audio_lib as A
from audio_lib import SR, db, lp, hp, bp, circ, smooth, norm, rmsn, svf, impulses, compress, tp_limit, lufs
from scipy.signal import resample_poly

EP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NAME = sys.argv[1] if len(sys.argv) > 1 else 'mix_v2'
CJ = json.load(open(os.path.join(EP, 'audio/cues.json')))
DUR = CJ['DUR']
A.init(DUR, seed=23)
N = A.N
t = A.t
rng = A.rng
noise = A.noise
NARRATION = 'audio/narration/FGW_EYEBALL_SWARM_narration_V2.wav'
CUT2, CUT3, CUT4 = CJ['CUT2'], CJ['CUT3'], CJ['CUT4']
OP, CO, ANT, JY = CJ['open'], CJ['coated'], CJ['ant'], CJ['journey']

BUS = {k: np.zeros(N) for k in ('amb', 'tex', 'dot', 'accent', 'music')}
LOG = []

def place(x, at, name, lvl, bus='dot'):
    """add x at time `at` (s) with peak level lvl (dB re full scale before the master), wrapping round the loop"""
    x = norm(x) * db(lvl)
    i0 = int(round(at * SR)) % N
    n = len(x)
    end = i0 + n
    if end <= N:
        BUS[bus][i0:end] += x
    else:
        BUS[bus][i0:] += x[:N - i0]
        BUS[bus][:end - N] += x[N - i0:]
    LOG.append({'t': round(at % DUR, 3), 'sfx': name, 'level_db': lvl, 'bus': bus, 'dur': round(n / SR, 3)})

def env_lin(n, a, r):
    e = np.ones(n)
    na, nr = max(1, int(a * SR)), max(1, int(r * SR))
    e[:na] *= np.linspace(0, 1, na) ** 1.5
    e[n - nr:] *= np.linspace(1, 0, nr) ** 1.5
    return e

def tt(dur):
    return np.arange(int(dur * SR)) / SR

def whoosh(dur, f0, f1, q=1.2, shape=1.4, peak=0.5):
    """filtered-noise air movement; `peak` places the loudest point (0..1)"""
    n = int(dur * SR); u = np.linspace(0, 1, n)
    y = svf(noise(n), f0 * (f1 / f0) ** u, q)
    e = np.where(u < peak, np.sin(0.5 * np.pi * u / peak), np.cos(0.5 * np.pi * (u - peak) / (1 - peak))) ** shape
    return y * e

def soft_tick(f=1500, dcy=0.010, body=0.5):
    """a small soft tick: a damped sine and a woody low knock"""
    x = tt(0.09)
    y = np.sin(2 * np.pi * f * x) * np.exp(-x / dcy) + body * np.sin(2 * np.pi * f * 0.37 * x) * np.exp(-x / (dcy * 1.8))
    return lp(y * (1 - np.exp(-x / 0.0006)), 5000)

def chime(fs, dur=1.4, dcy=0.45):
    x = tt(dur)
    y = sum(np.sin(2 * np.pi * f * x + k) * np.exp(-x / (dcy / (1 + 0.3 * k))) / (k + 1) for k, f in enumerate(fs))
    return y * (1 - np.exp(-x / 0.006))

def low_hit(f0=78, f1=44, dur=0.9, dcy=0.18):
    x = tt(dur)
    return np.sin(2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-x / 0.07)) / SR) * np.exp(-x / dcy) * (1 - np.exp(-x / 0.003))

# ---------------------------------------------------------------- shot 1: the injection, the close pass, the pull and the dive
# the close pass: one helix sweeping across the lens; it starts PASS_IN before the end and wraps into the opening
d = OP['pass_in'] + 1.25
place(whoosh(d, 700, 2600, 1.6, 1.2, peak=(OP['pass_in'] + 0.5) / d), DUR - OP['pass_in'], 'close pass across the lens (wraps the loop)', -22, 'tex')
x = tt(0.5)
place(chime([2637.0, 3951.1], 0.5, 0.12) * np.sin(np.pi * x / 0.5), 0.22, 'close pass catches the light (glint)', -32, 'dot')
# the pull back out to the whole eye (already moving on the first frame)
place(whoosh(OP['wide'] + 0.2, 2400, 320, 1.1, 1.3, peak=0.45), 0.0, 'pull back out to the whole eye (whoosh down)', -25, 'tex')
place(low_hit(70, 40, 1.0, 0.22) + 0.25 * chime([987.8, 1479.98, 1975.5], 1.0, 0.35), OP['wide'] - 0.05, 'the whole eye in its dish: soft low landing', -19, 'accent')
# the injection: a soft pressurised push down the pipette, and the robots fizzing out of the tip into the gel
x = tt(2.0); u = x / 2.0
push = svf(noise(len(x)), 700 + 500 * u, 1.3) * (0.7 + 0.3 * np.abs(np.sin(2 * np.pi * 4.1 * x)))
fizz = bp(impulses(np.full(len(x), 140.0), 0.0006), 2500, 8000)
inj = (rmsn(push) + 0.55 * rmsn(fizz)) * np.sin(np.pi * np.clip(u * 1.15, 0, 1)) ** 0.8 * (1 - np.exp(-x / 0.05))
place(inj, 0.35, 'injection: a pressurised push and robots fizzing from the tip', -27, 'tex')
# the dive into the plume (the micro transition), and the robots resolving out of it
place(whoosh(OP['resolved'] - OP['dive'] + 0.25, 280, 2800, 1.2, 1.3, peak=0.72), OP['dive'] - 0.08, 'dive into the plume (whoosh up)', -24, 'tex')
place(chime([1567.98, 2349.3, 3135.96], 0.9, 0.22), OP['resolved'] - 0.12, 'the points of light resolve into robots', -33, 'dot')
# the track through the school: two soft air passes as robots slide by close to the lens
for k, tp_ in enumerate((OP['resolved'] + 0.35, OP['resolved'] + 0.95)):
    place(whoosh(0.55, 500, 1500, 1.4, 1.5, peak=0.5), tp_, f'robot passes close by ({k + 1})', -33, 'tex')
# the close-up: the robot turning about its long axis, a soft fine whirr at its spin rate (it is not a motor: it is
# the field's rotation heard through the robot), and a gentle lift as it screws forward on "corkscrew"
def whirr(dur, rate, f0=180.0):
    x = tt(dur)
    w = 2 * np.pi * rate * x
    body = sum(a * np.sin(2 * np.pi * f0 * h * x) for h, a in ((1, 1.0), (2, 0.4), (3, 0.18)))
    air = svf(noise(len(x)), 1100 + 300 * np.cos(w), 3.5)
    return (rmsn(body) + 0.5 * rmsn(air)) * (0.7 + 0.3 * np.cos(w)) * env_lin(len(x), 0.3, 0.3)
place(whirr(CUT2 - OP['close'] + 0.1, 1 / CJ['PER']), OP['close'], 'the robot spinning about its axis (soft whirr)', -31, 'tex')
place(whoosh(0.7, 600, 1300, 2.0, 1.4, peak=0.4), OP['corkscrew'] - 0.05, 'it screws forward (gentle lift)', -32, 'tex')

# ---------------------------------------------------------------- cuts
place(low_hit(90, 55, 0.5, 0.1), CUT2, 'cut: the bare comparison', -27, 'dot')
x = tt(0.6)
leaf = svf(noise(len(x)), 2600 - 1400 * x / 0.6, 2.0) * np.exp(-x / 0.12)
place(leaf + 0.4 * low_hit(110, 70, 0.6, 0.08), CUT3, 'cut: the pitcher plant (leafy brush)', -28, 'tex')
place(chime([2093.0, 3135.96, 4186.0], 1.2, 0.3), CUT4 - 0.01, 'cut: the rim glint becomes the film highlight', -26, 'accent')

# ---------------------------------------------------------------- the field (same hum, same rate, both comparisons)
rot = 1 / CJ['PER']  # field rotations per second
def field_hum(t0, t1, name):
    dur = t1 - t0 + 0.4
    x = tt(dur)
    w = 2 * np.pi * rot * x
    base = sum(a * np.sin(2 * np.pi * f * x) for f, a in [(98.0, 1.0), (196.0, 0.45), (294.0, 0.2), (392.0, 0.1)])
    am = 0.75 + 0.25 * np.cos(w)  # one gentle swell per field turn
    air = lp(svf(noise(len(x)), 520 + 120 * np.cos(w), 3.0), 1500)
    y = (rmsn(base) + 0.35 * rmsn(air)) * am * env_lin(len(x), 0.25, 0.4)
    place(y, t0, name, -30, 'tex')
field_hum(CJ['FIELD2'], CUT3 - 0.3, 'field on: soft rotating hum (bare)')
field_hum(CJ['FIELD4'], JY['compress'] + 0.3, 'the same field: the same hum (coated)')

# the bare helix: two soft, uneven ticks (it rocks and catches in the gel), nothing else
(t1, a1), (t2, a2) = CJ['ticks']
place(soft_tick(1350, 0.011, 0.6), t1, 'bare helix: tick 1 (catches)', -16, 'accent')
place(soft_tick(1180, 0.009, 0.5), t2, 'bare helix: tick 2 (softer, uneven)', -16 + 20 * np.log10(a2), 'accent')

# the coated helix: one smooth sweep through the gel, peaking as it passes the fork
d = CO['clear'] + 0.55 - (CJ['FIELD4'] + 0.12)
pk = (CO['reach'] + 0.25 - (CJ['FIELD4'] + 0.12)) / d
x = tt(d); u = x / d
sweep = whoosh(d, 380, 1900, 2.2, 1.0, peak=pk)
tone = np.sin(2 * np.pi * np.cumsum(330 + 160 * u) / SR) * np.sin(np.pi * u) ** 1.5
place(rmsn(sweep[:len(tone)]) + 0.18 * rmsn(tone), CJ['FIELD4'] + 0.12, 'coated helix: one smooth sweep past the fork', -16, 'accent')
# the film catching the light as it is coated ("a coating like that")
place(chime([2349.3, 3520.0], 0.8, 0.25), CO['coat'] + 0.15, 'coating shimmer along the helix', -33, 'dot')

# ---------------------------------------------------------------- shot 3: the ant
for k, tf in enumerate(ANT['footfalls']):
    place(soft_tick(3100 + 200 * (k % 2), 0.003, 0.2), tf, f'ant footfall {k + 1}', -38 + 0.4 * min(k, 6), 'dot')
place(soft_tick(2600, 0.004, 0.35), ANT['stop'], 'front feet step onto the wet slope', -27, 'dot')
# the slip: a quick wet squeak as the front feet go
x = tt(0.2); u = x / 0.2
squeak = np.sin(2 * np.pi * np.cumsum(1700 + 1300 * u ** 0.7) / SR) * np.sin(np.pi * u) ** 0.8
place(squeak + 0.5 * svf(noise(len(x)), 2400, 4.0) * np.sin(np.pi * u), ANT['slip'], 'front feet slip (wet squeak)', -24, 'accent')
# the struggle: tiny scrabbling taps (all six legs pedalling, no grip) that thin out as it slides
tsc = ANT['slip'] + 0.04
k = 0
while tsc < ANT['edge'] - 0.05:
    u = (tsc - ANT['slip']) / (ANT['edge'] - ANT['slip'])
    place(soft_tick(2900 + 700 * rng.random(), 0.0025, 0.15), tsc, f'scrabble tap {k + 1}', -37 - 6 * u - 2 * rng.random(), 'dot')
    tsc += 0.035 + 0.03 * rng.random()
    k += 1
# the slide down the wet slope: a slick descending glide
d = ANT['edge'] - ANT['slide'] + 0.12
x = tt(d); u = x / d
glide = np.sin(2 * np.pi * np.cumsum(1400 * 0.4 ** u) / SR) * np.sin(np.pi * np.clip(u * 1.1, 0, 1)) ** 0.7 * (1 - u) ** 0.5
wetsl = svf(noise(len(x)), 1600 * 0.5 ** u, 3.0) * np.sin(np.pi * u)
place(0.5 * rmsn(glide) + rmsn(wetsl), ANT['slide'], 'slides down the wet slope (slick glide)', -22, 'accent')
# the fall into the pitcher: air falling away, then a faint plip far below
place(whoosh(0.6, 1300, 380, 1.6, 1.6, peak=0.3), ANT['edge'] - 0.02, 'falls into the pitcher (air falling away)', -31, 'tex')
place(A.bubble(520, 0.03, 0.4), ANT['edge'] + 0.5, 'faint plip, far down inside', -37, 'dot')
# the glint the camera pushes into
d = CUT4 - (ANT['edge'] + 0.05)
x = tt(d); u = x / d
sp = sum(np.sin(2 * np.pi * f * (1 + 0.1 * u) * x) for f in (3520.0, 4698.6, 5274.0)) * u ** 2
place(sp * (1 - np.exp(-(1 - u) * 40)), ANT['edge'] + 0.05, 'wet glint brightening (rising sparkle)', -35, 'dot')

# ---------------------------------------------------------------- shot 5: the journey, the landing, the swarm
d = JY['land'] - JY['compress'] + 0.2
x = tt(d); u = x / d
rush = whoosh(d, 350, 2200, 0.9, 1.0, peak=0.55)
place(rush, JY['compress'] - 0.05, 'half an hour compressed (rush toward the retina)', -23, 'tex')
place(np.pad(soft_tick(900, 0.02, 0.8), (0, int(0.4 * SR) - int(0.09 * SR))) + 0.5 * low_hit(120, 70, 0.4, 0.06), JY['land'] - 0.02, 'the hero touches the retina', -24, 'accent')
for k, ta in enumerate(JY['arrivals']):
    if k % 2: continue  # half of them: a soft scatter, not a machine-gun
    place(soft_tick(1800 + 900 * rng.random(), 0.004, 0.3), ta, f'swarm docking {k + 1}', -40 - 5 * rng.random(), 'dot')
# the swarm settling across the retina: a soft glittering swell that carries over the loop into the opening
d = DUR - JY['land'] + 0.9
x = tt(d); u = x / d
gl = bp(impulses(np.full(len(x), 60.0), 0.0005), 3000, 9000) + 0.6 * svf(noise(len(x)), 2600, 6.0)
place(gl * np.sin(np.pi * u) ** 1.2, JY['land'] + 0.05, 'the swarm settles: soft glittering swell (into the loop)', -31, 'tex')
place(chime([1318.5, 1975.5, 2637.0, 3951.1], 1.8, 0.6), JY['retina'] - 0.02, '"retina": warm shimmer', -27, 'accent')

# ---------------------------------------------------------------- ambience by place (cut with the picture)
def mask(spans, ramp=0.015):
    m = np.zeros(N)
    for a, b in spans:
        m = np.maximum(m, A.window(a, b, ramp))
    return m
# inside the gel: a low soft pressure drone with a slow drift (periodic, so it loops)
gel = circ(lambda y: lp(y, 160, 3), noise(N)) * (1 + 0.3 * A.per(4) + 0.15 * A.per(11, 1.3))
gel = rmsn(gel) + 0.12 * rmsn(circ(lambda y: bp(y, 600, 1400, 2), noise(N)))
lab_a, lab_b = 0.45, OP['dive'] + 0.4
gelm = mask([(0, CUT3), (CUT4, DUR)])
gelm *= 1 - 0.8 * A.window(lab_a, lab_b, 0.4) * (t < CUT2)
gelm[:int(0.02 * SR)] = 1; gelm[-int(0.02 * SR):] = 1
BUS['amb'] += gel * gelm * db(-34)
# the lab at whole-eye scale: room tone and the coils' faint hum
labm = A.window(lab_a, lab_b, 0.35)
room = rmsn(circ(lambda y: lp(y, 2200, 2), noise(N))) + 0.5 * rmsn(np.sin(2 * np.pi * 100 * t) + 0.3 * np.sin(2 * np.pi * 200 * t))
BUS['amb'] += room * labm * db(-42)
# the jungle around the pitcher: a soft insect bed (chirps, filtered), cut with the shot
jm = mask([(CUT3, CUT4)])
ch = np.zeros(N)
for k in range(3):
    fc = 4200 + 900 * k
    am = (0.5 + 0.5 * np.sin(2 * np.pi * (11 + 3 * k) * t)) ** 4 * (0.5 + 0.5 * np.sin(2 * np.pi * (0.7 + 0.2 * k) * t + k))
    ch += svf(noise(N), fc, 8.0) * am
bed = rmsn(ch) + 0.5 * rmsn(circ(lambda y: lp(y, 500, 2), noise(N)))
BUS['amb'] += bed * jm * db(-40)

# ---------------------------------------------------------------- music: 11 bars of 4/4 over the film (a seamless loop)
BEATS = 44
BEAT = DUR / BEATS
def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
# E minor, curious and light: Em9 Em9 Cmaj9 Cmaj9 G6 D/F# Am9 Bsus4 Em9 Cmaj9 B7sus -> (loop) Em9
CH = {'Em9': [52, 55, 59, 62, 66], 'Cmaj9': [48, 52, 55, 59, 62], 'G6': [43, 50, 55, 59, 64], 'D/F#': [42, 50, 54, 57, 62],
      'Am9': [45, 48, 52, 55, 59], 'Bsus4': [47, 52, 54, 59], 'B7sus': [47, 52, 54, 57]}
ROOT = {'Em9': 40, 'Cmaj9': 36, 'G6': 43, 'D/F#': 42, 'Am9': 33, 'Bsus4': 35, 'B7sus': 35}
BARS = ['Em9', 'Em9', 'Cmaj9', 'Cmaj9', 'G6', 'D/F#', 'Am9', 'Bsus4', 'Em9', 'Cmaj9', 'B7sus']
mus_pad = np.zeros(N); mus_bass = np.zeros(N); mus_mar = np.zeros(N); mus_hat = np.zeros(N)
def add_wrap(buf, x, i0):
    i0 %= N
    e = i0 + len(x)
    if e <= N: buf[i0:e] += x
    else:
        buf[i0:] += x[:N - i0]; buf[:e - N] += x[N - i0:]
bar_len = 4 * BEAT
for b, chn in enumerate(BARS):
    # pad: soft detuned triangle-ish tones (odd harmonics), crossfaded across bars
    d = bar_len + 0.6
    x = tt(d)
    e = env_lin(len(x), 0.4, 0.6)
    y = np.zeros(len(x))
    for m in CH[chn][1:]:
        for det in (-0.06, 0.06):
            f = hz(m + det)
            for k in (1, 3, 5):
                y += np.sin(2 * np.pi * f * k * x + rng.random() * 6.28) / k ** 2
    add_wrap(mus_pad, y * e, int((b * bar_len - 0.3) * SR))
    # bass: round notes on beats 1 and 3 (and a pickup on the "and" of 4)
    for q, acc in ((0, 1.0), (2, 0.8), (3.5, 0.45)):
        x = tt(BEAT * 1.4)
        f = hz(ROOT[chn])
        note = (np.sin(2 * np.pi * f * x) + 0.3 * np.sin(4 * np.pi * f * x)) * np.exp(-x / 0.35) * (1 - np.exp(-x / 0.006))
        add_wrap(mus_bass, note * acc, int((b * bar_len + q * BEAT) * SR))
    # marimba-like plucks: a 3-3-2 figure over chord tones, an octave and a fifth up
    pat = [0, 3, 6, 8, 11, 14]
    tones = CH[chn][1:]
    for j, q in enumerate(pat):
        m = tones[(j * 2 + b) % len(tones)] + 12 + (12 if j % 3 == 2 else 0)
        x = tt(0.45)
        f = hz(m)
        pl = (np.sin(2 * np.pi * f * x) + 0.35 * np.sin(2 * np.pi * 3.93 * f * x) * np.exp(-x / 0.02)) * np.exp(-x / 0.13) * (1 - np.exp(-x / 0.0015))
        add_wrap(mus_mar, pl * (1.0 if j % 3 == 0 else 0.7), int((b * bar_len + q * BEAT / 4) * SR))
    # a very light shaker on the eighths
    for q in range(8):
        x = tt(0.07)
        sh = hp(noise(len(x)), 6000) * np.exp(-x / 0.018) * (1 - np.exp(-x / 0.002))
        add_wrap(mus_hat, sh * (0.6 if q % 2 else 0.35), int((b * bar_len + q * BEAT / 2) * SR))
mus_pad = circ(lambda y: lp(y, 1500, 2), mus_pad)
mus_mar = circ(lambda y: lp(y, 5200, 2), mus_mar)
swell = 0.85 + 0.15 * A.per(1, -1.0)
music = rmsn(mus_pad) * 0.5 * swell + rmsn(mus_bass) * 0.6 + rmsn(mus_mar) * 0.42 + rmsn(mus_hat) * 0.08
BUS['music'] += music * db(-27)

# ---------------------------------------------------------------- voice and master
v, vsr = sf.read(os.path.join(EP, NARRATION))
if v.ndim > 1: v = v.mean(1)
assert vsr == SR and len(v) == N, (vsr, len(v), N)
meter = A.meter
VREF = -16.0
v0 = v * db(-18.0 - meter.integrated_loudness(v))
vc, comp_curve = compress(v0)
voice = vc * db(VREF - meter.integrated_loudness(vc))
vpk = 20 * np.log10(np.max(np.abs(voice)) + 1e-12)
voice, vlim = tp_limit(voice, vpk - 1.5, look=0.002, rel=0.05)
voice = voice * db(VREF - meter.integrated_loudness(voice))
env_b = smooth(np.abs(voice), 8.0)
env_h = smooth(np.abs(hp(voice, 3200, 4)), 16.0)
k_b = np.clip(env_b / np.percentile(env_b, 90) * 1.4, 0, 1)
k_h = np.clip(env_h / np.percentile(env_h, 97) * 1.3, 0, 1)
DUCK = {'amb': (0.3, 0.55), 'tex': (0.4, 0.75), 'dot': (0.25, 0.7), 'accent': (0.15, 0.6), 'music': (0.5, 0.7)}
def ducked(x, bus):
    d_b, d_h = DUCK[bus]
    lo = circ(lambda y: lp(y, 2400, 4), x)
    return (lo + (x - lo) * (1 - d_h * k_h)) * (1 - d_b * k_b)
DC = lambda x: circ(lambda y: hp(y, 25, 2), x)
FXG = {'amb': 0.0, 'tex': 3.0, 'dot': 3.0, 'accent': 3.0, 'music': 0.0}
fx = {b: DC(ducked(BUS[b], b)) * db(FXG[b]) for b in BUS}
lufs_st = lambda x: meter.integrated_loudness(np.stack([x, x], 1))
CEIL = -1.6
pre = voice + sum(fx.values())
g = db(-14.0 - lufs_st(pre))
for _ in range(5):
    mix, glim = tp_limit(pre * g, CEIL)
    err = -14.0 - lufs_st(mix)
    if abs(err) < 0.02: break
    g *= db(err)
mix, glim = tp_limit(pre * g, CEIL)
glim_at = [round(float(i / SR), 2) for i in np.argsort(glim)[:1]] + [round(float(x), 2) for x in [20 * np.log10(np.percentile(glim, 1))]]
mix2 = np.stack([mix, mix], 1)
os.makedirs(os.path.join(EP, 'source/public/audio'), exist_ok=True)
os.makedirs(os.path.join(EP, 'audio/mix/stems'), exist_ok=True)
sf.write(os.path.join(EP, f'source/public/audio/{NAME}.wav'), mix2, SR, subtype='PCM_24')
sf.write(os.path.join(EP, f'audio/mix/FGW_EYEBALL_SWARM_{NAME.upper()}.wav'), mix2, SR, subtype='PCM_24')
voice_out = voice * g * glim
stems = {'voice': voice_out, 'sfx': sum(fx[b] for b in ('tex', 'dot', 'accent')) * g * glim, 'amb': fx['amb'] * g * glim, 'music': fx['music'] * g * glim}
for nm, x in stems.items():
    sf.write(os.path.join(EP, f'audio/mix/stems/{NAME}_{nm}.wav'), x, SR, subtype='PCM_24')
tp = 20 * np.log10(np.max(np.abs(resample_poly(np.concatenate([mix[-256:], mix, mix[:256]]), 4, 1))) + 1e-12)
vl = lufs(voice_out)
res = {'name': NAME, 'duration_s': DUR, 'integrated_lufs_stereo': round(float(meter.integrated_loudness(mix2)), 2),
       'true_peak_dbtp_4x': round(float(tp), 2), 'limiter_max_gr_db': round(float(20 * np.log10(glim.min())), 2),
       'voice_peak_limiter_max_gr_db': round(float(20 * np.log10(vlim.min())), 2), 'voice_peak_limiter_ms_active': round(float((vlim < 0.999).sum() / SR * 1000), 1),
       'voice_lufs_mono': vl, 'effects_lufs_mono': lufs(stems['sfx']), 'ambience_lufs_mono': lufs(stems['amb']), 'music_lufs_mono': lufs(stems['music']),
       'music_under_voice_db': round(vl - lufs(stems['music']), 2), 'effects_under_voice_db': round(vl - lufs(stems['sfx']), 2),
       'limiter_min_at_s_and_p1_db': glim_at, 'loop_seam_jump': round(float(abs(mix[0] - mix[-1])), 6), 'events': len(LOG),
       'sha256': hashlib.sha256(open(os.path.join(EP, f'source/public/audio/{NAME}.wav'), 'rb').read()).hexdigest()}
json.dump(res, open(os.path.join(EP, f'audio/mix/mix_measure_{NAME}.json'), 'w'), indent=1)
json.dump(sorted(LOG, key=lambda e: e['t']), open(os.path.join(EP, f'audio/sfx_log_{NAME}.json'), 'w'), indent=1)
for e in sorted(LOG, key=lambda e: e['t']):
    if 'docking' in e['sfx'] or 'counter tick' in e['sfx']:
        continue
    print(f"{e['t']:7.2f}  {e['sfx']:52s} {e['level_db']:6.1f} dB  [{e['bus']}]")
print(json.dumps(res, indent=1))
