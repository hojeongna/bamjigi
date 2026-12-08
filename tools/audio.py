# Score and sound effects, synthesised from scratch and locked to film/timeline.json.
#   python3 tools/audio.py OUT.wav
import json, sys
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile

SR = 48000
ROOT = Path(__file__).resolve().parent.parent
TL = json.loads((ROOT / 'film' / 'timeline.json').read_text())
FPS = TL['fps']
EV = {k: (np.array(v) / FPS if isinstance(v, list) else v / FPS) for k, v in TL['events'].items()}
DUR = TL['shots'][-1][2] / FPS
N = int(DUR * SR) + SR
rng = np.random.default_rng(7)

music = np.zeros((N, 2)); sfx = np.zeros((N, 2)); hall = np.zeros((N, 2))   # hall = reverb send

def put(bus, t, x, gain=1.0, pan=0.0, send=0.0):
    i = int(round(t * SR))
    if i < 0:
        x = x[-i:]; i = 0
    n = min(len(x), N - i)
    if n <= 0:
        return
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    st = x[:n, None] * np.array([l, r]) * gain * 1.414 if x.ndim == 1 else x[:n] * gain
    bus[i:i + n] += st
    if send:
        hall[i:i + n] += st * send

def tt(d):
    return np.arange(int(d * SR)) / SR
def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)
def noise(d):
    return rng.standard_normal(int(d * SR))
def lp(x, f, o=2):
    return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, o=2):
    return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)
def bp(x, a, b, o=2):
    return sosfilt(butter(o, [a, b], 'band', fs=SR, output='sos'), x)
def env(d, a=0.01, r=0.2, curve=1.0):
    t = tt(d)
    return np.clip(t / max(a, 1e-4), 0, 1) ** curve * np.clip((d - t) / max(r, 1e-4), 0, 1)

def svf(x, f0, f1, q=1.2, peak=None):
    # state-variable band-pass whose centre glides f0 -> (peak) -> f1
    n = len(x); u = np.linspace(0, 1, n)
    f = np.interp(u, [0, 0.5, 1], [f0, peak if peak else (f0 * f1) ** 0.5, f1])
    g = np.tan(np.pi * np.minimum(f, SR * 0.45) / SR)
    k = 1 / q; out = np.empty(n); ic1 = ic2 = 0.0
    for i in range(n):
        gi = g[i]; a1 = 1 / (1 + gi * (gi + k)); v3 = x[i] - ic2
        v1 = a1 * ic1 + gi * a1 * v3; v2 = ic2 + gi * v1
        ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2; out[i] = v1
    return out

# ---------------------------------------------------------------- instruments
def box(m, d=1.8):
    t = tt(d); f = hz(m)
    x = sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t / tau) for r, a, tau in ((1, 1.0, 0.7), (2.0, 0.25, 0.35), (3.01, 0.16, 0.18), (5.4, 0.1, 0.06), (8.9, 0.04, 0.03)))
    return x * env(d, 0.002, 0.3) * 0.5

def piano(m, d=2.6, v=0.8):
    t = tt(d); f = hz(m); x = np.zeros_like(t)
    for h in range(1, 11):
        fh = f * h * np.sqrt(1 + 0.0004 * h * h)
        if fh > 10000: break
        tau = 1.9 / (1 + 0.45 * h) * (220 / f) ** 0.25
        x += np.sin(2 * np.pi * fh * t + h) * np.exp(-t / tau) / h ** (1.55 - 0.4 * v)
        x += 0.5 * np.sin(2 * np.pi * fh * 1.0017 * t) * np.exp(-t / (tau * 1.5)) / h ** (1.9 - 0.4 * v)
    x += lp(noise(d), 2500) * np.exp(-t / 0.008) * 0.25
    return x * env(d, 0.004, 0.25) * 0.3 * v

def saw(f, t, vib=0.0, rate=5.5, phase=0.0):
    ph = f * t + (vib * f / rate / (2 * np.pi)) * (-np.cos(2 * np.pi * rate * t)) * np.clip(t / 0.4, 0, 1) + phase
    return 2 * (ph % 1.0) - 1

def strings(m, d, a=0.35, r=0.45, bright=2600):
    t = tt(d); f = hz(m)
    L = sum(saw(f * c, t, 0.006, 5.2 + i, rng.random()) for i, c in enumerate((0.994, 1.0, 1.0065)))
    R = sum(saw(f * c, t, 0.006, 5.6 + i, rng.random()) for i, c in enumerate((0.9955, 1.0015, 1.005)))
    e = env(d, a, r)
    return np.stack([lp(L, bright) * e, lp(R, bright) * e], 1) * 0.11

def stacc(m, d=0.17, bright=3200):
    t = tt(d); f = hz(m)
    x = saw(f * 0.996, t, phase=rng.random()) + saw(f * 1.004, t, phase=rng.random())
    return lp(x, bright) * env(d, 0.008, 0.09) * np.exp(-t / 0.14) * 0.22

def brass(m, d, v=1.0, a=0.06):
    t = tt(d); f = hz(m)
    x = saw(f * 0.997, t, 0.005, 5.0) + saw(f * 1.003, t, 0.005, 5.4) + 0.5 * saw(f * 0.5, t)
    dark, lite = lp(x, 700), lp(x, 2600 + 1800 * v)
    swell = np.clip(t / (a * 3), 0, 1) * (0.75 + 0.25 * np.exp(-t / 0.5))
    return np.tanh((dark * (1 - swell) + lite * swell) * 0.8) * env(d, a, 0.18) * 0.2 * v

def choir(m, d, a=0.6, r=0.8):
    t = tt(d); f = hz(m)
    out = []
    for side in (0, 1):
        x = sum(saw(f * c, t, 0.011, 4.6 + i * 0.5 + side, rng.random()) for i, c in enumerate((0.993, 1.0, 1.008))) + noise(d) * 0.35
        y = bp(x, 620, 980) + 0.6 * bp(x, 1000, 1350) + 0.25 * bp(x, 2600, 3200) + 0.4 * lp(x, 400)
        out.append(y * env(d, a, r))
    return np.stack(out, 1) * 0.12

def pad(m, d, a=0.8, r=1.0):
    t = tt(d); f = hz(m)
    L = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * f * 2.003 * t) + 0.15 * lp(saw(f * 1.004, t), 900)
    R = np.sin(2 * np.pi * f * 1.003 * t) + 0.35 * np.sin(2 * np.pi * f * 1.998 * t) + 0.15 * lp(saw(f * 0.996, t), 900)
    return np.stack([L, R], 1) * env(d, a, r)[:, None] * 0.09

def taiko(v=1.0, f=58, d=1.1):
    t = tt(d)
    ph = 2 * np.pi * np.cumsum(f * (1 + 1.4 * np.exp(-t / 0.03))) / SR
    x = np.sin(ph) * np.exp(-t / 0.28) + 0.35 * np.sin(ph * 1.62) * np.exp(-t / 0.1)
    x += bp(noise(d), 120, 2200) * np.exp(-t / 0.035) * 0.9
    return np.tanh(x * 1.4) * env(d, 0.001, 0.1) * v * 0.7

def frame_drum(v=1.0):
    d = 0.22; t = tt(d)
    return (bp(noise(d), 900, 5200) * np.exp(-t / 0.045) + 0.5 * np.sin(2 * np.pi * 190 * t) * np.exp(-t / 0.05)) * v * 0.28

def cymbal(d=3.0, v=1.0, a=0.004):
    t = tt(d)
    x = np.stack([hp(noise(d), 4200), hp(noise(d), 4200)], 1)
    return x * (np.exp(-t / (d * 0.28)) * env(d, a, 0.3))[:, None] * v * 0.17

def riser(d, f0=200, f1=5200, v=1.0):
    x = svf(noise(d), f0, f1, 1.6)
    t = tt(d)
    tone = np.sin(2 * np.pi * np.cumsum(np.linspace(110, 880, len(t))) / SR) * 0.15
    return (x * 0.6 + tone) * (t / d) ** 2.2 * v * 0.5

# ---------------------------------------------------------------- effects
def whoosh(d=0.55, f0=300, f1=700, peak=3200, v=1.0):
    x = svf(noise(d), f0, f1, 1.3, peak)
    t = tt(d)
    return x * np.sin(np.pi * np.clip(t / d, 0, 1)) ** 2.2 * v * 0.8

def boom(d=2.4, f=44, v=1.0):
    t = tt(d)
    ph = 2 * np.pi * np.cumsum(f * (1 + 2.5 * np.exp(-t / 0.06))) / SR
    x = np.sin(ph) * np.exp(-t / (d * 0.3)) + lp(noise(d), 380) * np.exp(-t / (d * 0.16)) * 1.4 + bp(noise(d), 800, 6000) * np.exp(-t / 0.05) * 0.8
    return np.tanh(x * 1.7) * env(d, 0.001, 0.2) * v * 0.62

def slash(v=1.0):
    d = 0.9; t = tt(d)
    swish = svf(noise(0.22), 1500, 9000, 1.1) * np.sin(np.pi * tt(0.22) / 0.22) ** 1.5
    ring = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t / tau) for f, a, tau in ((2093, 0.2, 0.22), (3136, 0.13, 0.16), (4699, 0.1, 0.1), (6271, 0.06, 0.07)))
    ring[:len(swish)] += swish * 1.3
    return ring * v * 0.55

def crunch(v=1.0):
    d = 0.5; t = tt(d)
    x = np.tanh(bp(noise(d), 150, 3500) * 3) * np.exp(-t / 0.09) + np.sin(2 * np.pi * 70 * t) * np.exp(-t / 0.15)
    return x * v * 0.4

def roar(d=1.6, f=62, v=1.0):
    t = tt(d)
    wob = f * (1 + 0.25 * np.sin(2 * np.pi * 3.1 * t) * np.exp(-t) + 0.35 * np.sin(np.pi * t / d) + 0.06 * lp(noise(d), 20) * 8)
    ph = np.cumsum(wob) / SR
    src = (2 * (ph % 1) - 1) + (2 * ((ph * 1.507) % 1) - 1) * 0.6 + noise(d) * 0.8
    y = bp(src, 180, 520) * 1.3 + bp(src, 700, 1100) * 0.8 + lp(src, 140) * 0.9 + bp(src, 2200, 3000) * 0.25
    am = 0.7 + 0.3 * np.sin(2 * np.pi * 27 * t)
    return np.tanh(y * am * 1.5) * env(d, 0.08, d * 0.45) * v * 0.55

def voice(f_curve, d, formants, v=1.0, a=0.05, r=0.2, breath=0.1, vib=0.0):
    t = tt(d)
    f = np.interp(t / d, *zip(*f_curve)) * (1 + vib * np.sin(2 * np.pi * 5.5 * t) * np.clip(t / d * 2 - 0.4, 0, 1))
    ph = np.cumsum(f) / SR
    src = sum(np.sin(2 * np.pi * ph * h) / h ** 1.1 for h in range(1, 9)) + noise(d) * breath
    y = sum(g * bp(src, c * 0.8, c * 1.25) for c, g in formants)
    return (y + 0.25 * np.sin(2 * np.pi * ph)) * env(d, a, r) * v * 0.4

def howl(d=2.4):
    return voice([(0, 300), (0.18, 520), (0.35, 610), (0.75, 580), (1, 390)], d, [(650, 1.0), (1100, 0.6), (2600, 0.12)], 1.0, 0.18, 0.7, 0.08, 0.018)
def bark(v=1.0, p=1.0):
    x = voice([(0, 280 * p), (0.25, 430 * p), (1, 230 * p)], 0.19, [(700, 1.0), (1300, 0.9), (2500, 0.35)], v, 0.008, 0.09, 0.5)
    return np.tanh(x * 2.2) * 0.55
def whimper(v=1.0):
    return voice([(0, 700), (0.4, 960), (1, 640)], 0.55, [(900, 0.8), (1900, 0.5)], v, 0.08, 0.2, 0.15, 0.05)
def growl(d=1.5):
    t = tt(d); x = voice([(0, 78), (0.5, 96), (1, 84)], d, [(300, 1.2), (850, 0.5)], 1.0, 0.25, 0.4, 0.9)
    return np.tanh(x * (0.55 + 0.45 * np.sin(2 * np.pi * 23 * t)) * 4) * 0.28

def breath(d=1.6, v=1.0, f=900):
    t = tt(d)
    return bp(noise(d), f * 0.5, f * 1.6) * np.sin(np.pi * t / d) ** 2 * v * 0.09

def chirp(p=1.0):
    d = 0.09; t = tt(d)
    f = 3200 * p + 1500 * np.sin(np.pi * t / d) + 300 * np.sin(2 * np.pi * 60 * t)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / d) ** 2 * 0.09

def thunder(v=1.0):
    d = 2.0; t = tt(d)
    x = lp(noise(d), 240) * (0.6 + 0.4 * np.abs(lp(noise(d), 14) * 12)) * np.exp(-t / 0.55) * 2.2
    x += hp(noise(d), 1500) * np.exp(-t / 0.05) * 0.7
    return np.tanh(x) * env(d, 0.003, 0.3) * v * 0.6

def shimmer(d=2.0, base=86, n=40, v=1.0):
    out = np.zeros((int((d + 1.2) * SR), 2))
    scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21]
    for i in range(n):
        s = box(base + scale[int(rng.integers(len(scale)))], 1.0)
        at = int((i / n * d + rng.random() * 0.06) * SR); p = rng.random() * 1.6 - 0.8
        out[at:at + len(s), 0] += s * (1 - p) * 0.5; out[at:at + len(s), 1] += s * (1 + p) * 0.5
    return out * v * 0.16

def air(d, lo, hi, v, a=1.0, r=1.0):
    x = np.stack([bp(noise(d), lo, hi), bp(noise(d), lo, hi)], 1)
    return x * env(d, a, r)[:, None] * v

def thud(v=1.0, d=0.35):
    # a body or a paw meeting a wooden floor
    t = tt(d)
    return (np.sin(2 * np.pi * 70 * t) * np.exp(-t / 0.07) + 0.6 * lp(noise(d), 600) * np.exp(-t / 0.035)) * env(d, 0.003, 0.1) * v * 0.35

def clink(m, v=1.0):
    # a piece of crayon armour snapping on: bright strike, bell tail
    d = 1.4; t = tt(d)
    x = box(m, d) * 1.1 + box(m + 7, d) * 0.7 + box(m + 12, d) * 0.5
    x[:len(t)] += hp(noise(d), 3000) * np.exp(-t / 0.018) * 0.35
    return x * v * 0.55

# ---------------------------------------------------------------- the score
B = 60 / 72      # calm beat
Q = 60 / 144     # action beat
# Bori's theme, D major: (beat, midi, length in beats)
THEME = [(0, 69, 1), (1, 74, 1), (2, 78, 2), (4, 76, 1), (5, 74, 1), (6, 71, 2), (8, 69, 1), (9, 71, 1), (10, 74, 1), (11, 76, 1), (12, 74, 4)]

def melody(t0, beat, inst, gain=1.0, octave=0, upto=99, send=0.35, pan=0.0, stretch=1.0):
    for b, m, l in THEME:
        if b >= upto: break
        put(music, t0 + b * beat, inst(m + octave, l * beat * stretch), gain, pan, send)

# --- 1. a child asleep (0 - 10 s): music box
melody(0.5, B * 0.78, lambda m, d: box(m, 2.2), 0.62, 0, send=0.55)
for t0, ch in ((0.5, (50, 57, 66)), (3.1, (47, 54, 62)), (5.7, (43, 50, 59)), (8.2, (45, 52, 61))):
    for m in ch:
        put(music, t0, pad(m, 2.9, 0.9, 1.1), 0.5, send=0.3)
put(sfx, 0.0, air(10.4, 90, 700, 0.012, 1.0, 0.8))
for k in range(4):
    put(sfx, 2.9 + k * 2.1, breath(1.5, 0.5, 700), pan=-0.2)
put(sfx, EV['lick'], bp(noise(0.18), 500, 2400) * env(0.18, 0.02, 0.08) * 0.12)
put(sfx, EV['lick'] + 0.24, bp(noise(0.15), 500, 2200) * env(0.15, 0.02, 0.07) * 0.1)
put(sfx, EV['sigh'], breath(1.1, 1.3, 420), pan=0.15)
# the old dog's slow, uneven steps and the way his hips drop
for i, at in enumerate((0.86, 1.3, 1.68, 2.16, 2.5, 3.02)):
    put(sfx, at, thud(0.3 if i % 2 else 0.42, 0.25), pan=0.5 - i * 0.12, send=0.15)
put(sfx, 4.45, thud(0.35), send=0.2)
put(sfx, 4.86, thud(0.8), send=0.25)
put(sfx, 4.9, breath(0.8, 1.0, 450), pan=0.1)

# --- 2. the nightmare (10 - 18 s)
ec = EV['eclipse']
for m, g in ((26, 1.0), (33, 0.6), (38.1, 0.5), (27, 0.35)):
    put(music, ec, strings(m, EV['burst'] - ec, 2.5, 0.2, 500), g * 1.5, send=0.3)
put(sfx, ec, air(EV['burst'] - ec, 40, 160, 0.09, 3.0, 0.2))
put(sfx, ec - 0.2, whoosh(1.8, 90, 150, 900, 0.7), send=0.5)
put(sfx, EV['eyesOpen'], boom(2.0, 38, 0.7), send=0.5)
for i, m in enumerate((73, 74, 79, 80)):
    put(music, EV['eyesOpen'] + i * 0.02, strings(m, 1.8, 0.05, 1.2, 5000), 0.5, send=0.5)
put(sfx, EV['whimper'], whimper(0.55), pan=-0.25, send=0.2)
put(sfx, EV['dogEyes'], piano(38, 2.2, 1.0), 0.9, send=0.5)
t = EV['dogEyes']
step = 0.52
while t < EV['stand']:
    put(sfx, t, taiko(0.35, 48, 0.5)); put(sfx, t + 0.16, taiko(0.22, 44, 0.5))
    t += step; step *= 0.9
put(sfx, 14.2, breath(0.55, 1.2, 600))
put(sfx, EV['struggle'] + 0.18, breath(0.5, 1.8, 650)); put(sfx, 14.95, whimper(0.35))
put(sfx, 15.14, thud(1.0, 0.45), send=0.25)
put(sfx, 15.4, breath(0.5, 1.9, 700))
for at in (16.3, 16.62):
    put(sfx, at, thud(0.45, 0.25), send=0.2)
put(sfx, EV['stand'], taiko(0.9), send=0.4)
put(sfx, EV['growl'], growl(1.55), 1.0, send=0.1)
put(sfx, EV['ignite'] - 0.3, riser(EV['burst'] - EV['ignite'] + 0.3, 300, 7000, 1.2), send=0.3)
put(music, EV['ignite'], strings(62, EV['burst'] - EV['ignite'], 0.5, 0.05, 4000), 1.2)

# --- 3. transformation and title (18.3 - 26.7 s)
b0 = EV['burst']
put(sfx, b0, boom(3.0, 40, 1.15), send=0.5); put(music, b0, cymbal(3.5, 1.1), send=0.4)
for m in (50, 57, 62, 66, 69):
    put(music, b0, strings(m, 5.0, 0.05, 0.7, 3600), 0.8, send=0.35)
    put(music, b0, choir(m, 5.0, 0.3, 0.8), 0.7, send=0.5)
put(music, b0 + 0.1, shimmer(2.2, 86, 52, 1.0), send=0.5)
put(sfx, EV['swirl'], whoosh(1.3, 250, 900, 4200, 0.8), pan=-0.4, send=0.3)
put(sfx, EV['swirl'] + 0.35, whoosh(1.1, 300, 1200, 5000, 0.6), pan=0.5, send=0.3)
put(sfx, EV['howl'], howl(2.35), 1.15, send=0.7)
# heart, stars, moon: each piece of her drawing lands with its own bell
for at, m, g in zip(EV['armor'], (74, 78, 81), (1.0, 0.8, 0.75)):
    put(music, at, clink(m, g), 1.0, 0.0, 0.5)
    put(sfx, at, thud(0.8), send=0.3)
for i in range(10):
    put(music, b0 + i * Q * 1.0, taiko(0.35 + i * 0.05), send=0.3)
put(music, EV['leap'] - 0.9, riser(0.9, 500, 8000, 0.9))
lp0 = EV['leap']
put(sfx, lp0, whoosh(0.8, 200, 600, 3500, 1.2), send=0.3)
tstart = 23.333
melody(tstart, Q * 0.62, lambda m, d: brass(m - 12, d + 0.12, 1.0), 1.0, 0, upto=12, send=0.35)
melody(tstart, Q * 0.62, lambda m, d: brass(m, d + 0.1, 0.7), 0.55, 0, upto=12, send=0.4, pan=0.2)
put(music, tstart + 12 * Q * 0.62, brass(62, 1.0, 1.0), 1.1, send=0.4)
put(music, tstart + 12 * Q * 0.62, brass(74, 1.0, 0.8), 0.8, send=0.4)
for k, i in enumerate((0, 2, 4, 5, 6)):
    put(music, tstart + i * Q, taiko(1.0 if k % 2 == 0 else 0.7), send=0.35)
for i in range(6):
    put(sfx, EV['strokes'] + i * 0.2, whoosh(0.2, 900, 1600, 5200, 0.35), pan=-0.5 + i * 0.2)
put(music, tstart, cymbal(2.4, 0.8), send=0.3)

# --- 4. battle (26.7 - 44.7 s), D minor at 144
A0 = 640 / FPS
CHORDS = [(38, (62, 65, 69)), (38, (62, 65, 69)), (34, (62, 65, 70)), (36, (60, 64, 67)), (38, (62, 65, 69)), (31, (62, 67, 70)),
          (34, (62, 65, 70)), (33, (61, 64, 69)), (38, (62, 65, 69)), (36, (60, 64, 67)), (33, (61, 64, 69))]
bar = 4 * Q
for k, (root, ch) in enumerate(CHORDS):
    t0 = A0 + k * bar
    if t0 >= EV['charge_orb']: break
    lift = 12 if k >= 8 else 0
    intro = k < 2
    for i in range(8):
        n = (0, 0, 12, 0, 7, 0, 12, 7)[i]
        put(music, t0 + i * Q / 2, stacc(root + 12 + n, 0.19, 1800), 0.8 if i % 2 == 0 else 0.55, -0.25, 0.12)
        if not intro:
            put(music, t0 + i * Q / 2, stacc(ch[(0, 1, 2, 1, 0, 2, 1, 2)[i]] + lift, 0.16), 0.55, 0.35, 0.25)
    for m in ch:
        put(music, t0, strings(m - 12 + lift, bar + 0.1, 0.12, 0.15, 2000), 0.55, send=0.25)
    put(music, t0, brass(root + 12, bar * 0.9, 0.6, 0.04), 0.65, send=0.2)
    for b, v in ((0, 1.0), (1.5, 0.55), (2, 0.8), (3, 0.5), (3.5, 0.65)):
        put(music, t0 + b * Q, taiko(v * (0.65 if intro else 0.9), 56 if b != 3.5 else 70), 1.0, 0.0, 0.18)
    for i in range(16):
        if not intro and (i % 4 == 2 or i % 8 == 7 or (k >= 6 and i % 2 == 1)):
            put(music, t0 + i * Q / 4, frame_drum(0.8 if i % 4 == 2 else 0.45), 1.0, 0.3, 0.15)
# the heroic line over the fight
for t0, notes in ((A0 + 2 * bar, ((0, 69, 1.5), (1.5, 74, 1.5), (3, 77, 4), (7, 76, 1))), (A0 + 4 * bar, ((0, 74, 3), (3, 70, 1), (4, 74, 2), (6, 77, 2))),
                  (A0 + 6 * bar, ((0, 77, 1.5), (1.5, 76, 1.5), (3, 74, 1), (4, 73, 4))), (A0 + 8 * bar, ((0, 74, 1), (1, 77, 1), (2, 81, 2), (4, 79, 1), (5, 81, 1), (6, 84, 2)))):
    for b, m, l in notes:
        put(music, t0 + b * Q, brass(m - 12, l * Q + 0.08, 1.0, 0.035), 0.75, 0.12, 0.3)
put(sfx, A0, boom(1.8, 46, 0.6), send=0.4)
put(sfx, EV['roar1'], roar(1.7, 58, 1.05), send=0.45)
for i, s in enumerate(EV['strikes']):
    put(sfx, s - 0.35, whoosh(0.42, 140, 300, 1600, 1.0), pan=(-0.6, 0.6, -0.3, 0.4)[i])
    put(sfx, s, boom(1.0, 52, 0.7), pan=(-0.4, 0.4, -0.2, 0.2)[i], send=0.25)
    put(sfx, s + 0.01, crunch(0.8))
for i, s in enumerate(EV['dodges']):
    put(sfx, s - 0.22, whoosh(0.46, 400, 700, 4800, 0.95), pan=(0.7, -0.7, 0.5, -0.5)[i])
    put(sfx, s + 0.08, bp(noise(0.12), 1500, 6000) * env(0.12, 0.003, 0.1) * 0.12)
for i, s in enumerate(EV['slashes']):
    put(sfx, s - 0.28, whoosh(0.34, 500, 1200, 6000, 0.9), pan=(0.5, -0.5, 0.0)[i])
    put(sfx, s, slash(1.15), pan=(0.2, -0.2, 0.0)[i], send=0.35)
    put(sfx, s + 0.13, boom(1.4, 48, 0.95), send=0.3)
    put(sfx, s + 0.13, crunch(1.0))
    put(music, s, cymbal(1.2, 0.6), send=0.3)
for i in range(12):
    put(sfx, EV['climbStart'] + 0.15 + i * 0.2, whoosh(0.2, 600, 900, 3200, 0.32), pan=(-1) ** i * 0.4)
for i in range(6):
    put(sfx, 40.35 + i * 0.45, crunch(0.55), pan=(-1) ** i * 0.3)
put(sfx, EV['roar2'], roar(1.5, 76, 1.2), send=0.5)
co = EV['charge_orb']
put(sfx, co, riser(EV['blast'] - co, 90, 3000, 1.4), send=0.3)
for m in (26, 27, 38, 44):
    put(music, co, strings(m, EV['struck'] - co, 0.4, 0.02, 1400), 1.1)
for i in range(10):
    put(music, co + i * Q / 4, taiko(0.25 + i * 0.07, 62, 0.4))
bl = EV['blast']
put(sfx, bl, roar(0.6, 130, 0.8))
put(sfx, bl, svf(noise(0.55), 600, 200, 0.8, 2600) * env(0.55, 0.01, 0.1) * 0.8)
st = EV['struck']
put(sfx, st, boom(3.2, 34, 1.25), send=0.6); put(sfx, st, crunch(1.2), send=0.4)
put(sfx, st + 0.1, np.sin(2 * np.pi * 3150 * tt(2.0)) * np.exp(-tt(2.0) / 0.6) * env(2.0, 0.05, 0.3) * 0.045)
put(sfx, st + 0.28, whimper(0.6), pan=-0.3, send=0.5)
# the armour comes apart
for off, m in ((0.3, 81), (0.5, 78), (0.8, 74)):
    put(sfx, st + off, clink(m - 1, 0.5), 1.0, (off - 0.5) * 1.2, 0.6)

# --- 5. falling, remembering (45.8 - 51.8 s)
put(sfx, 45.4, air(2.2, 300, 1200, 0.035, 0.6, 0.6))
for b, m in ((0, 69), (1, 74), (2, 78)):
    put(music, 45.9 + b * 0.42, piano(m, 2.4, 0.55), 0.9, send=0.7)
put(music, 45.8, pad(47, 1.6, 0.6, 0.4), 0.7)
m1, m2, m3, wh, wk = EV['memory1'], EV['memory2'], EV['memory3'], EV['whisper'], EV['wake']
for tm in (m1, m2, m3, wh):
    put(sfx, tm - 0.22, riser(0.22, 1200, 7000, 0.35), send=0.4)
    put(music, tm, shimmer(0.35, 90, 7, 0.8), send=0.5)
mel = ((69, 74, 78), (76, 74, 71), (69, 71, 74))
chs = ((50, 57, 62, 66), (43, 55, 59, 62), (47, 54, 59, 62))
for k, tm in enumerate((m1, m2, m3)):
    for i, m in enumerate(mel[k]):
        put(music, tm + 0.05 + i * 0.4, box(m + 12 if k < 2 else m, 1.4), 0.8, send=0.5)
        put(music, tm + 0.05 + i * 0.4, piano(m, 1.3, 0.6), 0.6, send=0.4)
    for m in chs[k]:
        put(music, tm, strings(m, 1.4, 0.2, 0.3, 2000), 0.75, send=0.35)
put(sfx, m1 + 0.4, bark(0.25, 1.9), pan=0.3, send=0.2)
put(sfx, m1 + 0.75, bark(0.2, 2.05), pan=0.3, send=0.2)
put(sfx, m2, air(1.33, 1500, 6000, 0.014, 0.2, 0.2))
for i in range(7):
    put(sfx, m2 + i * 0.18, chirp(0.9 + rng.random() * 0.4), 0.6, rng.random() * 1.4 - 0.7, 0.3)
put(sfx, m3 + 0.22, thunder(0.9), send=0.4)
put(sfx, m3 + 0.55, thunder(0.55), pan=0.4, send=0.4)
put(sfx, m3, air(1.33, 800, 5000, 0.022, 0.1, 0.2))
# the whisper: a small child's voice-like sigh, "bo-ri-ya"
for i, (off, f, dd) in enumerate(((0.16, 360, 0.16), (0.34, 400, 0.15), (0.52, 340, 0.3))):
    put(sfx, wh + off, voice([(0, f), (1, f * 0.93)], dd, [(500 if i != 1 else 350, 1.0), (1000 if i != 1 else 2300, 0.5)], 0.22, 0.04, 0.08, 1.6), send=0.5)
put(music, wh, strings(35, wk - wh, 0.3, 0.1, 700), 1.2)
put(music, wh, strings(74, wk - wh, 0.8, 0.1, 3000), 0.35, send=0.5)
put(sfx, wk + 0.02, taiko(0.65, 44, 0.8), send=0.4); put(sfx, wk + 0.2, taiko(0.45, 40, 0.8), send=0.4)
put(sfx, wk + 0.16, slash(0.35), send=0.5)
put(music, wk + 0.1, riser(EV['ignite2'] - wk - 0.1, 300, 8000, 1.3), send=0.3)

# --- 6. the last charge (52.5 - 56.5 s), D major, everything
ig = EV['ignite2']
put(sfx, ig, boom(2.4, 44, 1.1), send=0.5); put(music, ig, cymbal(2.8, 1.0), send=0.4)
put(sfx, ig + 0.15, howl(1.0), 0.8, send=0.6)
# her heart reaches him first, then the rest snaps back on
for at, m, g in ((wk + 0.3, 74, 1.2), (ig + 0.08, 78, 0.8), (ig + 0.3, 81, 0.75)):
    put(music, at, clink(m, g), 1.0, 0.0, 0.55)
imp = EV['impact']
for k, (root, ch) in enumerate(((38, (62, 66, 69)), (43, (62, 67, 71))) ):
    t0 = ig + k * 4 * Q
    d = min(4 * Q, imp - t0)
    for m in ch:
        put(music, t0, strings(m, d + 0.1, 0.06, 0.12, 4200), 0.8, send=0.3)
        put(music, t0, choir(m, d + 0.1, 0.15, 0.15), 0.8, send=0.4)
    for i in range(int(d / (Q / 2))):
        put(music, t0 + i * Q / 2, stacc(root + (0, 12)[i % 2], 0.18, 2200), 0.9, -0.2, 0.1)
        put(music, t0 + i * Q / 2, taiko(0.9 if i % 2 == 0 else 0.45, 56), send=0.2)
        put(music, t0 + i * Q / 2 + Q / 4, frame_drum(0.6), 1.0, 0.3)
for b, m, l in ((0, 81, 1), (1, 86, 1), (2, 90, 2), (4, 88, 1), (5, 86, 1), (6, 83, 1.4)):
    put(music, ig + b * Q, brass(m - 12, l * Q + 0.1, 1.0, 0.03), 0.85, 0.0, 0.35)
    put(music, ig + b * Q, brass(m - 24, l * Q + 0.1, 0.9, 0.03), 0.7, -0.15, 0.3)
for i, p in enumerate(EV['passes']):
    put(sfx, p - 0.25, whoosh(0.6, 300, 900, 5200, 1.3), pan=(-0.6, 0.6, 0.0)[i])
    put(sfx, p + 0.05, slash(0.6), pan=(0.5, -0.5, 0.0)[i], send=0.3)
    put(sfx, p + 0.25, crunch(0.7))
put(sfx, imp - 0.6, riser(0.6, 400, 9000, 1.5))
for i in range(5):
    put(sfx, imp - 0.08 + i * 0.125, crunch(0.9 - i * 0.08), pan=(-1) ** i * 0.4)
    put(sfx, imp - 0.08 + i * 0.125, slash(0.45), pan=(-1) ** i * -0.4)
put(sfx, imp - 0.08, boom(0.7, 55, 1.0))
ex = EV['explode']
put(sfx, ex - 0.12, svf(noise(0.12), 9000, 300, 1.0) * 0.4)
put(sfx, ex, boom(4.0, 32, 1.4), send=0.7); put(music, ex, cymbal(4.5, 1.2), send=0.5)
put(sfx, ex + 0.02, roar(1.8, 90, 0.55), send=0.8)
put(music, ex + 0.2, shimmer(2.6, 86, 60, 1.1), send=0.6)
for m, g in ((38, 1.0), (50, 0.9), (57, 0.8), (62, 0.8), (66, 0.7), (74, 0.6)):
    put(music, ex, choir(m, 3.4, 0.08, 1.4), g, send=0.6)
    put(music, ex, strings(m, 3.4, 0.08, 1.4, 3000), g * 0.7, send=0.4)

# --- 7. farewell (59.2 - 64.2 s)
cm = 59.3
for t0, ch in ((cm, (50, 57, 66)), (cm + 2 * B, (47, 54, 62)), (cm + 4 * B, (43, 55, 59))):
    for m in ch:
        put(music, t0, strings(m, 2 * B + 0.6, 0.5, 0.7, 1900), 0.75, send=0.4)
melody(cm + 0.1, B * 0.62, lambda m, d: piano(m, d + 1.4, 0.6), 1.0, 0, upto=11, send=0.55)
put(music, EV['touch'], shimmer(0.9, 93, 12, 1.0), send=0.7)
put(music, EV['touch'], box(86, 2.5), 0.7, send=0.7)
put(music, EV['touch'], choir(74, 1.8, 0.5, 0.8), 0.45, send=0.6)

# --- 8. morning, and the quiet (64.2 - 75.8 s)
put(sfx, 63.9, air(12.0, 120, 900, 0.01, 1.0, 1.0))
for i in range(34):
    at = EV['birds'] + rng.random() * 6.0
    p = rng.random() * 1.6 - 0.8; base = 0.8 + rng.random() * 0.6
    for j in range(int(rng.integers(1, 4))):
        put(sfx, at + j * 0.11, chirp(base * (1 + 0.04 * j)), 0.55 * (1 - (at - EV['birds']) / 9), p, 0.35)
for t0, m in ((64.6, 74), (65.43, 78), (66.26, 81), (67.1, 78), (68.0, 76), (68.9, 74), (69.8, 76)):
    put(music, t0, piano(m, 2.2, 0.45), 0.75, send=0.5)
for t0, ch in ((64.4, (50, 57, 66)), (67.0, (43, 55, 62))):
    for m in ch:
        put(music, t0, pad(m, 2.9, 1.0, 1.0), 0.45, send=0.3)
put(sfx, EV['wakeUp'], breath(1.2, 1.0, 1100))
for i, (off, f, dd) in enumerate(((0.05, 390, 0.15), (0.23, 420, 0.14), (0.42, 380, 0.17), (0.7, 440, 0.14), (0.88, 410, 0.13), (1.05, 370, 0.24))):
    put(sfx, EV['call'] + off, voice([(0, f), (1, f * 0.95)], dd, [(600 if i % 2 == 0 else 380, 1.0), (1200 if i % 2 == 0 else 2200, 0.5)], 0.17, 0.03, 0.07, 1.2), send=0.3)
rl = EV['realise']
put(music, rl, piano(62, 3.0, 0.5), 0.9, send=0.8)
put(music, rl + 1.25, piano(61, 2.6, 0.4), 0.8, send=0.8)
hg = EV['hug']
for t0, ch, d in ((hg - 0.2, (47, 54, 59, 62), 1.45), (hg + 1.25, (43, 50, 59, 62), 1.2)):
    for m in ch:
        put(music, t0, strings(m, d + 0.5, 0.55, 0.5, 1700), 0.85, send=0.45)
for t0, m in ((hg, 71), (hg + 0.55, 74), (hg + 1.1, 73), (hg + 1.65, 69)):
    put(music, t0, piano(m, 2.2, 0.55), 0.95, send=0.6)
put(sfx, hg + 0.35, whimper(0.0))
for i in range(3):
    put(sfx, hg + 0.5 + i * 0.62, breath(0.38, 1.1, 1400))

# --- 9. he runs on ahead (75.8 - 81.7 s): the theme, wide open
mt = EV['motes']
put(music, mt, shimmer(2.2, 86, 34, 0.9), send=0.7)
for m in (45, 57, 61, 64):
    put(music, mt - 0.1, strings(m, 2.3, 1.2, 0.2, 2200), 0.8, send=0.4)
tu = EV['turn']
for m in (50, 57, 62, 66):
    put(music, tu - 0.15, strings(m, 2.0, 0.4, 0.2, 2600), 0.8, send=0.4)
for b, m in ((0, 69), (1, 74), (2, 78)):
    put(music, tu - 0.1 + b * 0.36, piano(m, 2.0, 0.65), 1.0, send=0.6)
bk = EV['bark']
put(sfx, bk, bark(1.15, 1.18), send=0.65); put(sfx, bk + 0.36, bark(1.0, 1.25), send=0.7)
rn = EV['run']
put(sfx, rn, whoosh(1.1, 250, 800, 3000, 0.7), send=0.5)
put(music, rn, cymbal(2.6, 0.7, 0.2), send=0.4); put(music, rn, taiko(0.8, 50), send=0.5)
for k, (t0, ch) in enumerate(((rn, (50, 57, 62, 66, 69)), (rn + 0.8, (43, 55, 59, 62, 71)), (rn + 1.6, (45, 57, 64, 69, 73)))):
    for m in ch:
        put(music, t0, strings(m, 1.05, 0.08, 0.2, 3800), 0.75, send=0.35)
        put(music, t0, choir(m, 1.05, 0.12, 0.2), 0.65, send=0.5)
    put(music, t0, taiko(0.55, 52), send=0.5)
for b, m, l in ((0, 78, 1), (1, 81, 1), (2, 86, 2), (4, 85, 2)):
    put(music, rn + b * 0.4, brass(m - 12, l * 0.4 + 0.15, 0.85, 0.07), 0.8, 0.1, 0.45)
    put(music, rn + b * 0.4, strings(m, l * 0.4 + 0.3, 0.08, 0.2, 4500), 0.8, -0.1, 0.45)

# --- 10. every night after (81.7 - 88 s)
for m in (50, 57, 66):
    put(music, 81.65, pad(m, 3.0, 0.8, 1.0), 0.8, send=0.4)
    put(music, 83.9, pad(m - (0 if m != 50 else 7), 3.2, 0.9, 1.0), 0.8, send=0.4)
put(sfx, 81.7, air(6.2, 2500, 5200, 0.004, 0.8, 1.5))
melody(81.9, B * 0.5, lambda m, d: box(m + 12, 2.4), 0.7, 0, upto=12, send=0.7)
for i in range(18):
    put(music, EV['stars'] + 0.1 + i * 0.1, box((86, 90, 93, 98, 95)[i % 5], 1.2), 0.2, (i / 18) * 1.4 - 0.7, 0.7)
put(sfx, EV['line'] + 0.5, svf(noise(0.7), 7000, 2500, 3.0) * env(0.7, 0.15, 0.4) * 0.12, pan=-0.4, send=0.6)
en = EV['endTitle']
for m, g in ((38, 1.0), (50, 0.8), (62, 0.7), (66, 0.7), (69, 0.6)):
    put(music, en, strings(m, DUR - en, 0.25, 0.9, 2000), g * 0.8, send=0.5)
put(music, en, piano(74, 2.0, 0.6), 1.0, send=0.7)
put(music, en + 0.04, box(86, 2.0), 0.7, send=0.7)

# ---------------------------------------------------------------- mix
def ir(d, bright):
    t = tt(d)
    x = np.stack([lp(noise(d), bright), lp(noise(d), bright)], 1) * np.exp(-t / (d / 6.5))[:, None]
    x[:int(0.018 * SR)] = 0
    return x / np.sqrt((x ** 2).sum(0))

IR = ir(2.8, 5200)
wet = np.stack([fftconvolve(hall[:, c], IR[:, c])[:N] for c in (0, 1)], 1)
mix = music * 0.9 + sfx * 1.0 + wet * 0.5
mix = np.stack([hp(mix[:, c], 32) for c in (0, 1)], 1)
mix -= 0.34 * np.stack([lp(mix[:, c], 130, 1) for c in (0, 1)], 1)     # tame the low end
# the instant of the killing blow: the world holds its breath just before it
def gate(a, b, floor):
    t = np.arange(N) / SR
    g = 1 - (1 - floor) * np.clip((t - a) / 0.02, 0, 1) * np.clip((b - t) / 0.02, 0, 1)
    return g[:, None]
mix *= gate(imp - 0.2, imp - 0.09, 0.12)
# a gentle bus compressor so the quiet scenes stay audible next to the battle
def rms_env(x, win=0.25):
    p = (x ** 2).mean(1)
    k = int(win * SR)
    return np.sqrt(np.maximum(np.convolve(p, np.ones(k) / k, 'same') if k < 2000 else fftconvolve(p, np.ones(k) / k, 'same'), 1e-12))
e = rms_env(mix, 0.3)
ref = 0.13
gain = np.where(e > ref, (e / ref) ** -0.36, np.minimum((ref / np.maximum(e, 0.012)) ** 0.07, 1.15))
mix *= gain[:, None]
# scene-by-scene ride so the quiet parts feel quiet
RIDE = [(0, -4.5), (9.8, -4.5), (12.0, -2.5), (18.2, 0), (44.8, 0), (45.9, -4), (51.6, -3), (52.4, 0), (58.0, 0), (60.0, -2.5), (64.0, -3.5), (70.6, -5), (73.4, -5), (74.4, -2), (79.0, -1.5), (80.2, 0), (82.0, -1.5), (88.0, -2)]
mix *= (10 ** (np.interp(np.arange(N) / SR, *zip(*RIDE)) / 20))[:, None]
mix = np.tanh(mix * 1.15) / 1.15
mix = mix[:int(DUR * SR)]
fade = np.clip((DUR - np.arange(len(mix)) / SR) / 0.7, 0, 1)
mix *= fade[:, None]
mix *= 0.89 / np.abs(mix).max()
wavfile.write(sys.argv[1], SR, (mix * 32767).astype(np.int16))
print(f'{sys.argv[1]}: {len(mix) / SR:.2f}s peak {np.abs(mix).max():.3f}')
