#!/usr/bin/env python3
"""SOMA Short sound: synthesised effects placed on the picture's event times (the same word timings and constants the
scenes use: source/src/data/timeline.json and the scene files), ambience by location, an original music bed, and the
channel master chain from the BIOSENTER mix (gentle voice compressor, voice-keyed ducking, circular true-peak limiter,
-14 LUFS). Everything is circular, so the end -> start loop (the device landing -> the needle firing) has no seam.

usage: python3 tools/make_audio.py <mix_name>   (writes source/public/audio/<mix_name>.wav and audio/mix/...)
"""
import json, os, sys, hashlib
import numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import audio_lib as A
from audio_lib import SR, db, lp, hp, bp, circ, smooth, norm, rmsn, svf, impulses, compress, tp_limit, lufs, bubble, squelch, soft_pop, bubble_burst, fades
from scipy.signal import resample_poly

EP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NAME = sys.argv[1] if len(sys.argv) > 1 else 'mix_v1'
TL = json.load(open(os.path.join(EP, 'source/src/data/timeline.json')))
DUR = TL['duration']
A.init(DUR, seed=23)
N, t, rng, noise = A.N, A.t, A.rng, A.noise
NARRATION = 'audio/narration/FGW_SOMA_narration_V1.wav'

def k(w): return ''.join(c for c in w.lower() if c.isalpha() or c == "'")
def T(w, n=0): return [x for x in TL['words'] if k(x['word']) == k(w)][n]['start']

# ---------------------------------------------------------------- picture events (mirrors the scene code)
tSw, tIt, tCurved, tFlip, tJust = T('swallow'), T('it', 1), T('curved'), T('flip'), T('just')
J = dict(cutIn=3.86, inMouth=tSw + 0.27, gulp=tSw + 0.32, gullet0=tSw + 0.42, gullet1=tCurved + 0.12, land=tCurved + 0.42,
         rollStart=tFlip - 0.05, match1=tJust - 0.02)
MATCH2 = 7.86
ROLL_DONE = MATCH2 + 0.38
TF = T('fires') - 0.05
PIGS, PAYOFF = 20.03, 22.92
tShot, tSw2 = T('shot'), T('swallow', 1)
P = dict(syrIn=23.4, syrOut=24.95, capIn=24.95, inMouth=tSw2 + 0.1, gulp=tSw2 + 0.15, gullet0=tSw2 + 0.22, gullet1=26.55, land=27.12, end=27.72)
CUES = dict(J=J, MATCH2=MATCH2, TF=TF, PIGS=PIGS, PAYOFF=PAYOFF, P=P, stab=T('stab'), stomach=T('stomach'), insulin=T('insulin'), pigs=T('pigs'))

BUS = {b: np.zeros(N) for b in ('amb', 'tex', 'dot', 'accent', 'music')}
LOG = []
def place(x, at, name, lvl, bus='dot'):
    x = norm(x) * db(lvl)
    i0 = int(round(at * SR)) % N
    e = i0 + len(x)
    if e <= N: BUS[bus][i0:e] += x
    else:
        BUS[bus][i0:] += x[:N - i0]; BUS[bus][:e - N] += x[N - i0:]
    LOG.append({'t': round(at, 3), 'sfx': name, 'level_db': lvl, 'bus': bus, 'dur': round(len(x) / SR, 3)})
def tt(d): return np.arange(int(d * SR)) / SR
def env(n, a, r): return fades(n, a, r)

# ---------------------------------------------------------------- generators
def whoosh(dur, f0, f1, q=1.2, shape=1.4):
    n = int(dur * SR); u = np.linspace(0, 1, n)
    return svf(noise(n), f0 * (f1 / f0) ** u, q) * np.sin(np.pi * u) ** shape
def metal(scale=1.0, dec=1.0):
    x = tt(0.25)
    y = sum(np.sin(2 * np.pi * f * scale * x) * np.exp(-x / (d * dec)) for f, d in [(2350, 0.05), (3870, 0.03), (5310, 0.02), (7420, 0.012)])
    return y * (1 - np.exp(-x / 0.0003))
def twang(f0=180, dur=0.5):
    """a released steel spring: a falling, buzzing coil resonance"""
    x = tt(dur)
    f = f0 * (1 + 1.6 * np.exp(-x / 0.03))
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = (np.sin(ph) + 0.6 * np.sin(2.01 * ph) + 0.35 * np.sin(3.03 * ph) + 0.2 * np.sin(5.1 * ph)) * np.exp(-x / 0.11)
    y *= 1 + 0.3 * np.sin(2 * np.pi * 38 * x)
    return y * (1 - np.exp(-x / 0.0008))
def thump(f0=110, f1=42, dur=0.4, tau=0.09):
    x = tt(dur)
    f = f0 * (f1 / f0) ** np.clip(x / 0.15, 0, 1)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x / tau) * (1 - np.exp(-x / 0.002))
def stab(big=1.0):
    """the needle firing: steel snap, spring twang, a short air cut, and the wet push into tissue"""
    out = np.zeros(int(0.9 * SR))
    s = metal(1.0, 0.6); out[:len(s)] += 1.0 * norm(s)
    tw = twang(150, 0.6); out[:len(tw)] += 0.7 * norm(tw) * big
    w = whoosh(0.09, 5200, 1400, 1.0, 1.0); out[:len(w)] += 0.5 * norm(w)
    i = int(0.055 * SR)
    th = thump(140, 45, 0.5, 0.1 * big); out[i:i + len(th)] += 1.1 * norm(th) * big
    sq = squelch(0.2, 1300, 380, 3.0, 2200); out[i:i + len(sq)] += 0.55 * norm(sq)
    return out
def clunk(f0=420, wet=0.5):
    """the device landing on the mucosa: a soft dull plastic-steel knock, a little wet"""
    x = tt(0.3)
    k = (np.sin(2 * np.pi * f0 * x) + 0.5 * np.sin(2 * np.pi * f0 * 2.3 * x)) * np.exp(-x / 0.03) * (1 - np.exp(-x / 0.0006))
    th = thump(120, 60, 0.3, 0.05)
    sq = np.zeros(len(x)); s = squelch(0.14, 900, 300); sq[:len(s)] = s
    return norm(k) + 0.8 * norm(th) + wet * norm(sq)
def rock(dur, n_taps=4, f0=520):
    out = np.zeros(int(dur * SR))
    for j in range(n_taps):
        c = clunk(f0 * (1 + 0.05 * j), 0.25) * (0.8 ** j)
        i = int(dur * (j / n_taps) * SR); m = min(len(out) - i, len(c)); out[i:i + m] += c[:m]
    return out
def roll(dur):
    n = int(dur * SR); u = np.linspace(0, 1, n)
    g = svf(impulses(60 + 60 * u, 0.0012), 700, 4.0) + 0.5 * svf(noise(n), 450, 2.0)
    return g * np.sin(np.pi * u) ** 0.8
def gulp():
    x = tt(0.45)
    y = svf(noise(len(x)), 220 * (2.2 ** (x / 0.45)), 4.0) * np.sin(np.pi * x / 0.45) ** 1.5
    b = bubble(150, 0.04, -0.3)[: len(x) - int(0.12 * SR)]
    y[int(0.12 * SR):int(0.12 * SR) + len(b)] += 2.5 * rmsn(b) * np.sqrt(np.mean(y ** 2))
    return lp(y, 1200)
def peristalsis(dur):
    n = int(dur * SR); u = np.linspace(0, 1, n)
    y = svf(noise(n), 260 + 120 * np.sin(2 * np.pi * 3 * u), 3.0) * (0.6 + 0.4 * np.sin(2 * np.pi * 3 * u) ** 2)
    return lp(y, 900) * np.sin(np.pi * u) ** 0.6
def fizz(dur, rate0=20, rate1=160, f=(1800, 7500)):
    """dissolving sugar: a quickening crackle of tiny fizz grains"""
    n = int(dur * SR); u = np.linspace(0, 1, n)
    p = impulses(rate0 * (rate1 / rate0) ** u, 0.0004)
    return bp(p, f[0], f[1]) * (0.3 + 0.7 * u) * fades(n, 0.05, 0.05)
def trickle(dur):
    out = bubble_burst(dur, 12)
    n = len(out); u = np.linspace(0, 1, n)
    return lp(out, 2400) + 0.3 * norm(svf(noise(n), 900, 2.0)) * np.sin(np.pi * u)
def riser(dur, f0=90, f1=420):
    n = int(dur * SR); u = np.linspace(0, 1, n)
    f = f0 * (f1 / f0) ** (u ** 1.6)
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = np.sin(ph) + 0.5 * np.sin(1.5 * ph + 0.3) + 0.3 * svf(noise(n), f * 4, 3.0)
    return y * u ** 2.2 * (1 - np.exp(-(1 - u) * 400))
def tick_clock(dur, rate=14):
    n = int(dur * SR); out = np.zeros(n)
    for j in range(int(dur * rate)):
        x = tt(0.02); c = np.sin(2 * np.pi * 3200 * x) * np.exp(-x / 0.003)
        i = int(j / rate * SR); m = min(n - i, len(c)); out[i:i + m] += c * (1 if j % 2 else 0.6)
    return out * fades(n, 0.08, 0.1)
def shimmer(dur=1.0, notes=(1318.5, 1975.5, 2637.0, 3136.0), tau=0.35):
    x = tt(dur)
    y = sum(np.sin(2 * np.pi * f * x + j) * np.exp(-x / tau) * (1 - np.exp(-x / (0.004 + 0.03 * j))) / (j + 1) ** 0.5 for j, f in enumerate(notes))
    return y
def ui_tick(f=1900):
    x = tt(0.07)
    return (np.sin(2 * np.pi * f * x) + 0.4 * np.sin(4 * np.pi * f * x)) * np.exp(-x / 0.014) * (1 - np.exp(-x / 0.0008))
def oink():
    """a pig's grunt: pulsed glottal buzz through nasal formants, two syllables"""
    out = np.zeros(int(0.5 * SR))
    for j, (at, d, f0) in enumerate([(0.0, 0.16, 105), (0.2, 0.22, 120)]):
        x = tt(d); u = x / d
        src = impulses(f0 * (1 + 0.15 * np.sin(np.pi * u)), 0.0006) + 0.3 * noise(len(x))
        y = svf(src, 420, 5.0) + 0.7 * svf(src, 1100, 6.0) + 0.3 * svf(src, 2400, 6.0)
        y *= np.sin(np.pi * u) ** 0.7
        i = int(at * SR); out[i:i + len(y)] += y
    return lp(out, 3500)
def beep(f=1320):
    x = tt(0.14)
    return np.sin(2 * np.pi * f * x) * env(len(x), 0.004, 0.04)
def cloth(dur):
    n = int(dur * SR); u = np.linspace(0, 1, n)
    return bp(noise(n), 500, 3500) * np.sin(np.pi * u) ** 1.2 * (0.7 + 0.3 * np.abs(lp(noise(n), 25)) / 0.2)
def glint():
    return shimmer(0.6, (2960, 3951, 5274), 0.12)

# ---------------------------------------------------------------- S1 hook (the needle fires on frame 0: wraps from the end)
place(stab(0.8), -0.06 % DUR, 'hook: needle fires into the lining', -10, 'accent')
place(whoosh(0.28, 600, 2600, 1.3), CUES['stab'] - 0.12, 'punch-in whoosh (STAB)', -24, 'tex')
place(whoosh(1.2, 2400, 180, 1.0, 1.0), CUES['stab'] + 0.5, 'pull-back whoosh to the whole stomach', -23, 'tex')
place(thump(70, 38, 1.0, 0.3), T('stomach') - 0.1, 'low bloom on "stomach"', -24, 'accent')
# ---------------------------------------------------------------- S2 swallow
place(cloth(0.45), T('when') + 0.02, 'hand brings the capsule up', -32, 'tex')
x = tt(0.05); place(np.sin(2 * np.pi * 2600 * x) * np.exp(-x / 0.006), J['inMouth'] - 0.02, 'capsule taps the lip', -30, 'dot')
place(gulp(), J['gulp'], 'gulp', -20, 'dot')
place(peristalsis(J['gullet1'] - J['gullet0']), J['gullet0'], 'down the oesophagus (peristaltic squeeze)', -26, 'tex')
place(whoosh(J['land'] - J['gullet1'] + 0.05, 1800, 300, 1.4), J['gullet1'] - 0.03, 'drop into the stomach', -27, 'tex')
place(clunk(380, 0.7), J['land'], 'lands on its side', -15, 'dot')
place(rock(0.62, 3, 520), J['land'] + 0.15, 'rocking', -24, 'dot')
place(roll(J['match1'] - J['rollStart'] + 0.05), J['rollStart'], 'starts to roll', -27, 'tex')
# ---------------------------------------------------------------- S3 tortoise
for at, nm in [(J['match1'] + 0.18, 'tortoise rocks back'), (T('tortoise') - 0.02, 'tortoise rocks (sand scrape)'), (7.55, 'tortoise rocks again')]:
    n = int(0.25 * SR); u = np.linspace(0, 1, n)
    place(bp(noise(n), 900, 5000) * np.sin(np.pi * u) ** 0.8 + 0.4 * clunk(260, 0.0)[:n], at, nm, -24, 'dot')
place(bp(impulses(np.full(int(0.9 * SR), 22.0), 0.002), 600, 3000), J['match1'] + 0.02, 'leg scrabble on sand', -31, 'tex')
# ---------------------------------------------------------------- S3b roll completes
place(roll(ROLL_DONE - MATCH2 + 0.05), MATCH2, 'roll completes', -25, 'tex')
place(clunk(300, 0.6), MATCH2 + (ROLL_DONE - MATCH2) * 0.86, 'settles upright on its base', -16, 'dot')
# ---------------------------------------------------------------- S4 inside
place(whoosh(0.55, 400, 3200, 1.6), 8.3, 'section view wipes in', -25, 'tex')
place(metal(1.4, 0.8), 8.88, 'section reveal glint', -29, 'dot')
place(twang(420, 0.35) * 0.6, T('spring'), 'the spring: a tiny tense ping', -25, 'dot')
place(ui_tick(1800), 9.3, 'label: SPRING', -29, 'dot')
place(ui_tick(1950), 9.95, 'label: NEEDLE', -30, 'dot')
place(ui_tick(2100), 10.9, 'label: SUGAR', -29, 'dot')
place(shimmer(0.7, (880, 1318.5, 1760), 0.2), T('sugar') - 0.05, 'sugar glow', -30, 'dot')
# ---------------------------------------------------------------- S5 dissolve (time-lapse, tension)
place(trickle(0.95), 11.7, 'moisture seeps in through the exit hole', -24, 'tex')
place(tick_clock(2.65, 14), 11.75, 'time-lapse clock (fast)', -33, 'dot')
place(fizz(TF - 12.55, 18, 170), 12.55, 'sugar dissolving (fizz)', -25, 'tex')
place(riser(TF - 13.0), 13.0, 'tension riser to the release', -26, 'tex')
for j, at in enumerate(np.arange(13.4, TF - 0.1, 0.33)):
    place(rock(0.12, 1, 900 + 60 * j)[: int(0.1 * SR)], at, 'spring strains (creak)', -32 + j, 'dot')
place(metal(0.8, 0.3), TF - 0.03, 'last of the sugar cracks', -22, 'dot')
# ---------------------------------------------------------------- S6 fire (the strongest sound in the film)
place(stab(1.0), TF, 'SPRING FIRES: snap, twang, needle into the lining', -6, 'accent')
place(whoosh(0.3, 3000, 300, 1.0, 0.8), TF + 0.02, 'camera whip down with the needle', -20, 'tex')
place(shimmer(0.8, (659.3, 987.8, 1318.5), 0.25), T('lining') - 0.05, 'lining highlight', -30, 'dot')
# ---------------------------------------------------------------- S7 insulin
place(whoosh(0.9, 300, 2200, 1.5), 17.45, 'push into extreme macro', -26, 'tex')
place(shimmer(1.2, (1046.5, 1568.0, 2093.0, 2637.0), 0.4), CUES['insulin'] - 0.05, 'INSULIN reveal (crystalline)', -19, 'accent')
place(fizz(0.75, 30, 90, (3000, 9000)), 19.35, 'tip dissolving into the tissue', -30, 'tex')
# ---------------------------------------------------------------- S8 pigs
place(whoosh(0.35, 2600, 500, 1.2), PIGS - 0.12, 'cut to the lab', -26, 'tex')
place(whoosh(0.4, 500, 2400, 2.0), PIGS + 0.35, 'x-ray window opens', -29, 'tex')
place(ui_tick(1600), PIGS + 0.17, 'study chip', -28, 'dot')
place(np.concatenate([beep(1320), np.zeros(int(0.08 * SR)), beep(1760)]), PIGS + 0.62, 'monitor beep', -32, 'dot')
place(oink(), CUES['pigs'] - 0.02, 'pig grunt (happy)', -22, 'dot')
# ---------------------------------------------------------------- S9 payoff
place(whoosh(0.4, 400, 1800, 1.3), P['syrIn'], 'syringe comes up', -27, 'tex')
place(glint(), tShot - 0.1, 'syringe needle glint', -26, 'dot')
x = tt(0.4); place(np.sin(2 * np.pi * np.cumsum(520 - 260 * x / 0.4) / SR) * env(len(x), 0.01, 0.15), tShot + 0.02, 'wince sting (descending)', -28, 'dot')
place(whoosh(0.4, 1800, 400, 1.3), P['syrOut'], 'syringe away / capsule in', -28, 'tex')
x = tt(0.05); place(np.sin(2 * np.pi * 2600 * x) * np.exp(-x / 0.006), P['inMouth'] - 0.02, 'capsule taps the lip', -30, 'dot')
place(gulp(), P['gulp'], 'gulp', -20, 'dot')
place(peristalsis(P['gullet1'] - P['gullet0']), P['gullet0'], 'down the oesophagus', -27, 'tex')
place(whoosh(P['end'] - 25.95, 2600, 180, 0.9, 0.9), 25.95, 'final dive into the stomach', -20, 'tex')
place(clunk(360, 0.6), P['land'], 'lands upright (loops into the firing)', -17, 'dot')

# ---------------------------------------------------------------- ambience by location
def mask(spans, ramp=0.012):
    m = np.zeros(N)
    for a, b in spans: m = np.maximum(m, A.window(a, b, ramp))
    return m
gutm = mask([(0, J['cutIn']), (MATCH2, PIGS), (26.6, DUR)]); gutm[:int(0.02 * SR)] = 1; gutm[-int(0.02 * SR):] = 1
gutm = np.maximum(gutm, 0.55 * mask([(J['gullet0'], J['match1']), (P['gullet0'], 26.6)], 0.15))
rumble = circ(lambda y: lp(y, 140, 3), noise(N)) * (1 + 0.35 * A.per(5) + 0.2 * A.per(13, 1.0))
wet = circ(lambda y: bp(y, 300, 1100, 2), noise(N)) * (0.5 + 0.5 * smooth(np.abs(noise(N)), 0.7))
gut = rmsn(rumble) + 0.25 * rmsn(wet)
for tg in (2.2, 10.0, 16.8):
    g = np.zeros(int(0.5 * SR))
    for j in range(5):
        b = bubble(180 + 160 * rng.random(), 0.03, 0.3); i = int((0.06 * j + 0.03 * rng.random()) * SR); g[i:i + len(b)] += b * (0.5 + 0.5 * rng.random())
    i0 = int(tg * SR); gut[i0:i0 + len(g)] += lp(g, 900) * 3.0
BUS['amb'] += gut * gutm * db(-31)
roomm = mask([(J['cutIn'], J['match1']), (PAYOFF, 26.6)]) * (1 - 0.5 * mask([(J['gullet0'] + 0.2, J['match1']), (P['gullet0'] + 0.2, 26.6)], 0.2))
room = circ(lambda y: lp(y, 2200, 2), noise(N))
BUS['amb'] += rmsn(room) * roomm * db(-44)
outm = mask([(J['match1'], MATCH2)])
wind = circ(lambda y: bp(y, 200, 1400, 2), noise(N)) * (0.7 + 0.3 * A.per(9))
insects = np.sin(2 * np.pi * 4300 * t) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 23 * t))) * 0.25
BUS['amb'] += (rmsn(wind) + insects) * outm * db(-36)
labm = mask([(PIGS, PAYOFF)])
hum = circ(lambda y: lp(y, 2600, 2), noise(N)) + 0.08 * np.sin(2 * np.pi * 120 * t)
BUS['amb'] += rmsn(hum) * labm * db(-41)

# ---------------------------------------------------------------- music: 12 bars of 4/4 over the film (seamless loop)
BEATS = 48
BEAT = DUR / BEATS
def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
# E minor, curious: Em9 Em9 Cmaj7 Cmaj7 Am9 Am9 Bsus4 B Em9 Cmaj7 Am9 Bsus4 -> (loop) Em9
CH = {'Em9': [52, 55, 59, 62, 66], 'Cmaj7': [48, 52, 55, 59], 'Am9': [45, 48, 52, 55, 59], 'Bsus4': [47, 52, 54, 59], 'B': [47, 51, 54, 59]}
ROOT = {'Em9': 40, 'Cmaj7': 36, 'Am9': 33, 'Bsus4': 35, 'B': 35}
BARS = ['Em9', 'Em9', 'Cmaj7', 'Cmaj7', 'Am9', 'Am9', 'Bsus4', 'B', 'Em9', 'Cmaj7', 'Am9', 'Bsus4']
mus_pad, mus_bass, mus_arp = np.zeros(N), np.zeros(N), np.zeros(N)
def add_wrap(buf, x, i0):
    i0 %= N; e = i0 + len(x)
    if e <= N: buf[i0:e] += x
    else: buf[i0:] += x[:N - i0]; buf[:e - N] += x[N - i0:]
bar = 4 * BEAT
for b, ch in enumerate(BARS):
    x = tt(bar + 0.6); e = fades(len(x), 0.35, 0.6); y = np.zeros(len(x))
    for m in CH[ch]:
        for det in (-0.07, 0.0, 0.07):
            f = hz(m + det)
            for kk in range(1, 8): y += np.sin(2 * np.pi * f * kk * x + rng.random() * 6.28) / kk ** 1.3
    add_wrap(mus_pad, y * e, int((b * bar - 0.3) * SR))
    for q in range(8):
        x = tt(BEAT * 0.5); f = hz(ROOT[ch]); acc = 1.0 if q % 2 == 0 else 0.5
        add_wrap(mus_bass, (np.sin(2 * np.pi * f * x) + 0.4 * np.sin(4 * np.pi * f * x)) * np.exp(-x / 0.1) * (1 - np.exp(-x / 0.004)) * acc, int((b * bar + q * BEAT * 0.5) * SR))
    for q, on in enumerate([1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0]):
        if not on: continue
        m = CH[ch][(q * 2 + b) % len(CH[ch])] + 24; x = tt(0.4); f = hz(m)
        add_wrap(mus_arp, (np.sin(2 * np.pi * f * x) + 0.2 * np.sin(4 * np.pi * f * x)) * np.exp(-x / 0.09) * (1 - np.exp(-x / 0.0015)), int((b * bar + q * BEAT / 4) * SR))
mus_pad = circ(lambda y: lp(y, 1000, 2), mus_pad)
mus_arp = circ(lambda y: lp(y, 4200, 2), mus_arp)
music = rmsn(mus_pad) * 0.55 + rmsn(mus_bass) * 0.7 + rmsn(mus_arp) * 0.3
# the music holds its breath under the tension and drops out at the firing, then comes back
mg = 1 - 0.75 * A.window(13.2, TF + 0.25, 0.5)
BUS['music'] += music * mg * db(-28)

# ---------------------------------------------------------------- voice and master (BIOSENTER chain)
v, vsr = sf.read(os.path.join(EP, NARRATION))
if v.ndim > 1: v = v.mean(1)
assert vsr == SR and len(v) == N, (vsr, len(v), N)
meter = A.meter
VREF = -16.0
v0 = v * db(-18.0 - meter.integrated_loudness(v))
vc, _ = compress(v0)
voice = vc * db(VREF - meter.integrated_loudness(vc))
vpk = 20 * np.log10(np.max(np.abs(voice)) + 1e-12)
voice, vlim = tp_limit(voice, vpk - 3.0, look=0.002, rel=0.05)
voice = voice * db(VREF - meter.integrated_loudness(voice))
env_b = smooth(np.abs(voice), 8.0)
env_h = smooth(np.abs(hp(voice, 3200, 4)), 16.0)
k_b = np.clip(env_b / np.percentile(env_b, 90) * 1.4, 0, 1)
k_h = np.clip(env_h / np.percentile(env_h, 97) * 1.3, 0, 1)
DUCK = {'amb': (0.3, 0.55), 'tex': (0.4, 0.75), 'dot': (0.25, 0.7), 'accent': (0.12, 0.5), 'music': (0.45, 0.7)}
def ducked(x, bus):
    d_b, d_h = DUCK[bus]
    lo = circ(lambda y: lp(y, 2400, 4), x)
    return (lo + (x - lo) * (1 - d_h * k_h)) * (1 - d_b * k_b)
DC = lambda x: circ(lambda y: hp(y, 25, 2), x)
FXG = {'amb': 0.0, 'tex': 5.0, 'dot': 5.5, 'accent': 5.0, 'music': 0.0}
fx = {b: DC(ducked(BUS[b], b)) * db(FXG[b]) for b in BUS}
lufs_st = lambda x: meter.integrated_loudness(np.stack([x, x], 1))
CEIL = -1.6
pre = voice + sum(fx.values())
g = db(-14.0 - lufs_st(pre))
for _ in range(6):
    mix, glim = tp_limit(pre * g, CEIL)
    err = -14.0 - lufs_st(mix)
    if abs(err) < 0.02: break
    g *= db(err)
mix, glim = tp_limit(pre * g, CEIL)
mix2 = np.stack([mix, mix], 1)
os.makedirs(os.path.join(EP, 'source/public/audio'), exist_ok=True)
os.makedirs(os.path.join(EP, 'audio/mix/stems'), exist_ok=True)
sf.write(os.path.join(EP, f'source/public/audio/{NAME}.wav'), mix2, SR, subtype='PCM_24')
sf.write(os.path.join(EP, f'audio/mix/FGW_SOMA_{NAME.upper()}.wav'), mix2, SR, subtype='PCM_24')
voice_out = voice * g * glim
stems = {'voice': voice_out, 'sfx': sum(fx[b] for b in ('tex', 'dot', 'accent')) * g * glim, 'amb': fx['amb'] * g * glim, 'music': fx['music'] * g * glim}
for nm, x in stems.items():
    sf.write(os.path.join(EP, f'audio/mix/stems/{NAME}_{nm}.wav'), x, SR, subtype='PCM_24')
tp = 20 * np.log10(np.max(np.abs(resample_poly(np.concatenate([mix[-256:], mix, mix[:256]]), 4, 1))) + 1e-12)
vl = lufs(voice_out)
# loudest momentary moments of the effects (the firing should be the strongest)
sfx = stems['sfx']; w = int(0.2 * SR)
pk = [(round(e['t'], 2), e['sfx'], round(20 * np.log10(np.max(np.abs(sfx[max(0, int(e['t'] * SR)):int(e['t'] * SR) + w])) + 1e-12), 1)) for e in LOG if e['bus'] in ('dot', 'accent')]
pk = sorted(pk, key=lambda r: -r[2])[:5]
res = {'name': NAME, 'duration_s': DUR, 'integrated_lufs_stereo': round(float(meter.integrated_loudness(mix2)), 2),
       'true_peak_dbtp_4x': round(float(tp), 2), 'limiter_max_gr_db': round(float(20 * np.log10(glim.min())), 2),
       'voice_lufs_mono': vl, 'effects_lufs_mono': lufs(stems['sfx']), 'ambience_lufs_mono': lufs(stems['amb']), 'music_lufs_mono': lufs(stems['music']),
       'music_under_voice_db': round(vl - lufs(stems['music']), 2), 'effects_under_voice_db': round(vl - lufs(stems['sfx']), 2),
       'loudest_effects_peak_dbfs': pk, 'loop_seam_jump': round(float(abs(mix[0] - mix[-1])), 6), 'events': len(LOG), 'cues': CUES,
       'sha256': hashlib.sha256(open(os.path.join(EP, f'source/public/audio/{NAME}.wav'), 'rb').read()).hexdigest()}
json.dump(res, open(os.path.join(EP, f'audio/mix/mix_measure_{NAME}.json'), 'w'), indent=1)
json.dump(sorted(LOG, key=lambda e: e['t']), open(os.path.join(EP, f'audio/sfx_log_{NAME}.json'), 'w'), indent=1)
print(json.dumps({k: v for k, v in res.items() if k != 'cues'}, indent=1))
