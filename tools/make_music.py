# موسيقى «خط الصقيع»: ألحان أصلية، وكل آلة مولّدة بالكود. لا عينات خارجية ولا حقوق لأحد.
# التشغيل: python3 tools/make_music.py   (يحتاج numpy و scipy و numba و ffmpeg)
import numpy as np, subprocess, sys, os
from numba import njit
from scipy.signal import butter, sosfilt, fftconvolve
SR = 44100; rng = np.random.default_rng(7)
N = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def hz(s):
    k = N[s[0]]; i = 1
    while s[i] in '#b': k += 1 if s[i] == '#' else -1; i += 1
    return 440 * 2 ** ((k + 12 * (int(s[i:]) + 1) - 69) / 12)

@njit(fastmath=True)
def tone(n, f, K, amp, det, ph, cut0, cut1, tc, vib, vr, vd, scoop, tilt):
    # جمع توافقيات مع مرشّح يتفتح مع الزمن. كل عازف له انحراف وطور واهتزاز خاص
    o = np.zeros(n); V = len(det); B = 64
    for v in range(V):
        p = ph[v]; r = 1 + det[v]; pv = ph[v] * 3
        g = np.zeros(K); g2 = np.zeros(K)
        for i in range(n):
            t = i / 44100
            if i % B == 0:
                cut = cut1 + (cut0 - cut1) * np.exp(-t / tc)
                for k in range(K):
                    h = f * (k + 1); x = h / cut
                    g[k] = amp[k] / (1 + x ** tilt) if h < 17000 else 0.0
            vb = vib * min(1.0, max(0.0, (t - vd) * 4)) * np.sin(2 * np.pi * vr * t + pv)
            p += 2 * np.pi * f * r * (1 + vb - scoop * np.exp(-t / .03)) / 44100
            s1 = np.sin(p); c2 = 2 * np.cos(p); a = 0.0; b = s1; y = g[0] * s1   # تكرار تشيبيشيف بدل حساب كل جيب
            for k in range(1, K):
                q = c2 * b - a; a = b; b = q; y += g[k] * q
            o[i] += y
    return o / V ** .6

def env(n, a, r, d=0., s=1.):
    e = np.ones(n); A = max(1, int(a * SR)); Rn = max(1, int(r * SR)); e[:A] = np.sin(np.linspace(0, np.pi / 2, A))[:n] if A <= n else np.linspace(0, 1, A)[:n]
    if d: t = np.arange(n) / SR; e *= s + (1 - s) * np.exp(-np.maximum(0, t - a) / d)
    m = min(Rn, n); e[-m:] *= np.cos(np.linspace(0, np.pi / 2, m)); return e
def voice(f, dur, V, spread, p, cut0, cut1, tc, a, r, vib=.004, vr=5.2, vd=.25, scoop=0., tilt=4., d=0., s=1., form=None):
    n = int((dur + r) * SR); K = int(min(48, 16000 // f)); k = np.arange(1, K + 1); A = k ** -p
    if form: A = A * sum(g * np.exp(-((k * f - F) / w) ** 2) for F, w, g in form) + A * .04
    det = rng.uniform(-spread, spread, V); return tone(n, f, K, A.astype(float), det, rng.uniform(0, 6.28, V), cut0, cut1, tc, vib, vr, vd, scoop, tilt) * env(n, a, r, d, s)
def brass(f, d, v): return .20 * v * voice(f, d * .94, 4, .0028, .75, 500, 1100 + 2300 * v, .05, .03, .12, scoop=.018, tilt=3.2, d=.25, s=.82)
def horn(f, d, v): return .30 * v * voice(f, d * .97, 4, .0026, 1., 350, 700 + 900 * v, .07, .05, .16, scoop=.012, tilt=3.4, d=.4, s=.85)
def trom(f, d, v): return .24 * v * voice(f, d * .92, 4, .003, .7, 300, 800 + 1500 * v, .05, .035, .13, scoop=.015, tilt=3.2, d=.3, s=.8)
def strs(f, d, v): return .15 * v * voice(f, d, 7, .0055, 1., 1800, 3400, .1, .09, .2, vib=.0045, tilt=2.4)
def spic(f, d, v): return .22 * v * voice(f, min(d, .11), 6, .005, .9, 4200, 1300, .05, .006, .07, vib=0, tilt=2.6, d=.07, s=.25)
def bass(f, d, v): return .30 * v * voice(f, d * .9, 4, .003, .95, 900, 520, .1, .02, .12, vib=.002, tilt=3., d=.3, s=.6)
OH = [(430, 130, 1.), (820, 140, .55), (2500, 300, .10)]; AH = [(680, 160, 1.), (1120, 170, .6), (2600, 320, .16)]
def choir(f, d, v, F=OH): return .34 * v * voice(f, d, 9, .0075, .55, 9000, 9000, .1, .12, .28, vib=.007, vr=5., vd=.1, form=F)
def bell(f, d, v): t = np.arange(int(1.1 * SR)) / SR; return .07 * v * sum(a * np.sin(2 * np.pi * f * m * t) * np.exp(-t * q) for m, a, q in [(1, 1, 4), (2.76, .5, 7), (5.4, .25, 12)])

def noise(n): return rng.standard_normal(n)
def bp(x, lo, hi, o=2): return sosfilt(butter(o, [lo, hi], 'band', fs=SR, output='sos'), x)
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)
def snare(v):
    n = int(.24 * SR); t = np.arange(n) / SR; o = np.zeros(n + 900)
    for q in range(4):   # أربعة طبالين لا يضربون في اللحظة نفسها تمامًا
        j = int(rng.uniform(0, 380)); y = bp(noise(n), 1700, 9000) * np.exp(-t * rng.uniform(22, 30)) * 1.1 + .55 * np.sin(2 * np.pi * (192 + q * 5) * t) * np.exp(-t * 34) + .3 * np.sin(2 * np.pi * 331 * t) * np.exp(-t * 45) + hp(noise(n), 5000) * np.exp(-t * 180) * .5; o[j:j + n] += y
    return o * .13 * v ** 1.3
def taiko(v, f=62):
    n = int(1.1 * SR); t = np.arange(n) / SR; p = 2 * np.pi * np.cumsum(f * (1 + .9 * np.exp(-t * 26))) / SR; return v * (.85 * np.sin(p) * np.exp(-t * 5.2) + .28 * np.sin(p * 1.59) * np.exp(-t * 11) + lp(noise(n), 900) * np.exp(-t * 38) * .8 + bp(noise(n), 1500, 5000) * np.exp(-t * 130) * .35) * .62
def timp(f, v):
    n = int(1.6 * SR); t = np.arange(n) / SR; b = 1 + .02 * np.exp(-t * 14); return v * .42 * (sum(a * np.sin(2 * np.pi * f * m * np.cumsum(b) / SR) * np.exp(-t * q) for m, a, q in [(1, 1, 2.8), (1.504, .6, 3.6), (1.98, .4, 5), (2.44, .22, 7)]) + lp(noise(n), 700) * np.exp(-t * 60) * .9)
MET = rng.uniform(2200, 11000, 34)
def crash(v, d=2.4):
    n = int(d * SR); t = np.arange(n) / SR; m = sum(np.sin(2 * np.pi * f * t + i) for i, f in enumerate(MET)) / 12; return v * .16 * (hp(noise(n), 3800) * np.exp(-t * 2.2) + m * np.exp(-t * 3)) * np.minimum(1, t * 900)
def swell(d, v): n = int(d * SR); t = np.linspace(0, 1, n); return v * .13 * hp(noise(n), 3000) * t ** 3

class Song:
    def __init__(s, bpm, bars): s.b = 60 / bpm; s.n = int((bars * 4 * s.b + 3.2) * SR); s.L = np.zeros((2, s.n)); s.W = np.zeros((2, s.n))
    def put(s, y, beat, pan=0., wet=.3, g=1.):
        i = max(0, int((beat * s.b) * SR)); y = y[:s.n - i] * g; a = (pan + 1) * np.pi / 4
        for c, k in ((0, np.cos(a)), (1, np.sin(a))): s.L[c, i:i + len(y)] += y * k; s.W[c, i:i + len(y)] += y * k * wet
    def line(s, inst, txt, beat, v=.8, pan=0., wet=.35, oct=0, g=1.):   # "D4:1 E4:.5 -:1"
        for q in txt.split():
            nm, d = q.split(':'); d = float(d)
            if nm != '-':
                for x in nm.split('+'): s.put(inst(hz(x) * 2 ** oct, d * s.b, v * (1.08 if beat % 4 == 0 else 1) * rng.uniform(.95, 1.03)), beat + rng.uniform(-.008, .012), pan, wet, g)
            beat += d
        return beat
    def snares(s, beat, pat, v=1.):   # x قوي، o خفيف، . صمت، r لفّة. كل حرف ربع نبضة
        for i, c in enumerate(pat):
            if c in 'xo': s.put(snare(v * (1 if c == 'x' else .42)), beat + i / 4, .08, .22)
            if c == 'r':
                for j in range(3): s.put(snare(v * (.34 + .06 * j)), beat + i / 4 + j / 12, .08, .22)
    def mix(s, name):
        n = int(2.6 * SR); t = np.arange(n) / SR; out = np.zeros_like(s.L)
        for c in (0, 1):   # صدى قاعة: ضجيج يتلاشى، وأعاليه أسرع تلاشيًا
            ir = lp(noise(n), 6500) * np.exp(-t * 2.7) + hp(noise(n), 2500) * np.exp(-t * 6) * .5; ir[:int(.018 * SR)] = 0; ir /= np.sqrt((ir ** 2).sum()); w = fftconvolve(s.W[c], ir)[:s.n]; out[c] = s.L[c] + hp(w, 160) * .85
        out = np.array([hp(x, 38) for x in out]); out = np.array([x - .5 * lp(x, 130) + .55 * hp(x, 1100) + .7 * hp(x, 3000) for x in out]); out /= np.abs(out).max(); k = 1.6; out = np.tanh(out * k) / np.tanh(k); f = int(1.4 * SR); out[:, -f:] *= np.linspace(1, 0, f) ** 2
        os.makedirs('/tmp/mus', exist_ok=True); raw = (out.T * 30000).astype('<i2').tobytes(); d = os.path.join(os.path.dirname(__file__), '..', 'music'); os.makedirs(d, exist_ok=True)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=9', '-ar', '44100', '-b:a', '128k', os.path.join(d, name + '.mp3')], input=raw, check=True); print(name, round(s.n / SR, 1), 's')

def chord(s, ns, beat, d, v, inst=strs, g=1.):
    for i, x in enumerate(ns.split()): s.put(inst(hz(x), d * s.b, v), beat, (-.5, -.15, .2, .5)[i % 4], .4, g)
def bassline(s, root, beat, v=.8, pat=(0, 1, 2, 3), alt=None):
    for p in pat: s.put(bass(hz(alt if alt and p == 2 else root), .8 * s.b, v), beat + p, .12, .2)

# ---------- الأمريكيون: مارش بسلّم كبير ----------
def us():
    s = Song(122, 32); A = ['D', 'G', 'E', 'A', 'D', 'G', 'A', 'D']; B = ['B', 'G', 'D', 'A', 'B', 'G', 'E', 'A']
    TR = {'D': 'A3 D4 F#4', 'G': 'G3 B3 D4', 'E': 'G3 B3 E4', 'A': 'A3 C#4 E4', 'B': 'F#3 B3 D4'}; BS = {'D': ('D2', 'A2'), 'G': ('G2', 'D2'), 'E': ('E2', 'B2'), 'A': ('A2', 'E2'), 'B': ('B2', 'F#2')}
    mA = 'D4:1 E4:.5 F#4:.5 A4:2 G4:1 F#4:.5 G4:.5 B4:2 A4:1 G4:.5 F#4:.5 E4:1 G4:1 E4:1.5 F#4:.5 A4:2 D4:1 E4:.5 F#4:.5 A4:1 D5:1 D5:1 C#5:.5 B4:.5 B4:2 C#5:1 B4:.5 A4:.5 E4:1 A4:1 D5:3 -:1'
    mB = 'D5:1.5 C#5:.5 B4:2 D5:1 B4:1 G4:2 F#4:1 A4:1 D5:2 E5:1.5 D5:.5 C#5:2 F#5:1.5 E5:.5 D5:2 D5:1 E5:.5 D5:.5 B4:2 G4:1 B4:1 E5:2 E5:1 D5:1 C#5:1 A4:1'
    M1, M2 = 'x.oox.oox.ooxoxo', 'x.oox.oox.oorrrr'
    # مقدمة: طبول وحدها ثم نداء الأبواق
    for i in range(4): s.snares(i * 4, M1 if i % 2 == 0 else M2, .8); s.put(taiko(.8), i * 4, 0, .3); s.put(taiko(.55), i * 4 + 2, 0, .3)
    s.line(horn, 'D4+A3:1 -:.5 D4+A3:.5 A4+D4:2 -:.5 A4+D4:.5 D4+A3:.5 A4+D4:.5 D5+F#4:2', 8, .85, -.2); s.put(swell(2 * s.b, 1), 14)
    def rhythm(b0, H, v, full):
        for i, h in enumerate(H):
            b = b0 + i * 4; s.snares(b, M2 if i % 4 == 3 else M1, .62 * v); bassline(s, BS[h][0], b, .85 * v, alt=BS[h][1]); s.put(taiko(.8 * v), b, 0, .3); s.put(taiko(.5 * v), b + 2, 0, .3); s.put(timp(hz(BS[h][0]), .7 * v), b, .25, .35)
            chord(s, TR[h], b, 4, .62 * v)
            T = TR[h].split()
            if full:
                for j in range(8): s.put(spic(hz(T[(0, 1, 2, 1)[j % 4]]) * 2, .2, .75 * v), b + j / 2, -.45, .3)
            for j in (1, 3):
                for x in T: s.put(trom(hz(x), .3 * s.b, .5 * v), b + j, .4, .3)
    rhythm(16, A, .85, False); s.put(crash(.8), 16, .3, .4); s.line(horn, mA, 16, .95, -.25); s.line(trom, mA, 16, .4, .3, oct=-1)
    rhythm(48, B, .95, True); s.put(crash(.9), 48, -.3, .4); s.line(brass, mB, 48, .82, .18); s.line(strs, mB, 48, .85, -.3)
    s.put(swell(4 * s.b, 1.2), 76)
    rhythm(80, A, 1.05, True); s.put(crash(1.1), 80, .3, .4); s.put(crash(.8), 96, -.3, .4); s.line(brass, mA, 80, 1., .15); s.line(horn, mA, 80, .8, -.25, oct=0); s.line(strs, mA, 80, .9, -.3, oct=1); s.line(bell, mA, 80, .8, .4, oct=2)
    cm = 'F#4:2 A4:2 D4:2 G4:2 G4:4 E4:2 C#4:2 A3:2 F#4:2 G4:2 D4:2 E4:2 C#4:2 F#4:3 -:1'; s.line(trom, cm, 80, .55, .35)
    # خاتمة
    b = 112
    for i, (c, r) in enumerate([('D4 F#4 A4 D5', 'D2'), ('D4 G4 B4 D5', 'G2'), ('E4 A4 C#5 E5', 'A2')]):
        chord(s, c, b + i * 2, 1.7, 1, brass, .8); s.put(bass(hz(r), 1.6 * s.b, 1), b + i * 2, 0, .3); s.put(timp(hz(r), 1), b + i * 2, .2, .4); s.put(taiko(.9), b + i * 2, 0, .3); s.snares(b + i * 2, 'x..ox.oo' if i < 2 else 'rrrrrrrr', .8)
    for q, g in ((120, 1), ):
        chord(s, 'D4 F#4 A4 D5', q, 5, 1, brass); chord(s, 'D3 A3 D4 F#4', q, 5, 1, trom); chord(s, 'D4 A4 D5 F#5', q, 5.5, .9); s.put(bass(hz('D2'), 5 * s.b, 1), q, 0, .3); s.put(crash(1.2, 3), q, 0, .5); s.put(taiko(1.1), q, 0, .4); s.put(timp(hz('D2'), 1.1), q, .2, .4)
        for j in range(14): s.put(timp(hz('D2'), .3 + j * .03), q + 1 + j / 5, .2, .4)
        s.put(taiko(1.2), q + 4, 0, .4); s.put(crash(1, 2), q + 4, 0, .5); s.put(snare(1), q + 4, .1, .3)
    s.mix('us')

# ---------- السوفييت: نشيد ثقيل بسلّم صغير وكورال رجالي ----------
def su():
    s = Song(104, 30); A = ['C', 'Ab', 'F', 'G', 'C', 'Bb', 'F', 'C']; B = ['Ab', 'Eb', 'Bb', 'C', 'Ab', 'F', 'G', 'G']
    TR = {'C': 'G3 C4 Eb4', 'Ab': 'Ab3 C4 Eb4', 'F': 'Ab3 C4 F4', 'G': 'G3 B3 D4', 'Bb': 'F3 Bb3 D4', 'Eb': 'G3 Bb3 Eb4'}; R = {'C': 'C2', 'Ab': 'Ab1', 'F': 'F2', 'G': 'G1', 'Bb': 'Bb1', 'Eb': 'Eb2'}; R5 = {'C': 'G1', 'Ab': 'Eb2', 'F': 'C2', 'G': 'D2', 'Bb': 'F2', 'Eb': 'Bb1'}
    mA = 'C4:2 G3:1 C4:1 Eb4:2 D4:1 C4:1 F4:1.5 Eb4:.5 D4:1 C4:1 D4:3 G3:1 Eb4:2 F4:1 G4:1 F4:2 D4:1 Bb3:1 Ab4:1.5 G4:.5 F4:1 D4:1 C4:3 -:1'
    mB = 'C5:2 Bb4:1 Ab4:1 G4:3 Eb4:1 F4:1 G4:1 Ab4:1 F4:1 G4:3 -:1 C5:2 D5:1 Eb5:1 C5:2 Ab4:2 B4:2 D5:2 G4:2 G4:1 B3:1'
    def march(b0, H, v, full):
        for i, h in enumerate(H):
            b = b0 + i * 4; s.put(taiko(1. * v, 54), b, 0, .35); s.put(taiko(.85 * v, 54), b + 2, 0, .35); s.put(taiko(.4 * v, 70), b + 3.5, .2, .35); s.snares(b, '....x..o....xoxo' if i % 4 != 3 else '....x..o....rrrr', .8 * v)
            for p, r in ((0, R[h]), (1, R5[h]), (2, R[h]), (3, R5[h])): s.put(bass(hz(r), .7 * s.b, .95 * v), b + p, .1, .2); s.put(trom(hz(r) * 2, .45 * s.b, .55 * v), b + p, .3, .3)
            s.put(timp(hz(R[h]), .8 * v), b, .25, .4); chord(s, TR[h], b, 4, .6 * v)
            if full:
                T = TR[h].split()
                for j in range(16): s.put(spic(hz(T[(0, 2, 1, 2)[j % 4]]) * 2, .12, (.8 if j % 4 == 0 else .5) * v), b + j / 4, -.45, .3)
    for i in range(4): s.put(taiko(.9, 54), i * 4, 0, .4); s.put(taiko(.8, 54), i * 4 + 2, 0, .4); s.snares(i * 4, '....o..o....oooo' if i < 3 else 'rrrrrrrrrrrrrrrr', .7); s.put(bass(hz('C2'), 3.6 * s.b, .8), i * 4, 0, .3)
    s.line(choir, 'C3+G3:4 C3+Ab3:4 C3+G3:4 B2+G3:4', 0, .75, 0, .5); s.put(swell(4 * s.b, 1), 12)
    march(16, A, .9, False); s.put(crash(.8), 16, .3, .4); s.line(choir, mA, 16, 1., -.1, .5, oct=-1); s.line(choir, mA, 16, .75, .1, .5); s.line(horn, mA, 16, .7, -.3)
    march(48, B, .95, True); s.put(crash(.9), 48, -.3, .4); s.line(brass, mB, 48, .7, .2); s.line(strs, mB, 48, 1., -.3); s.line(horn, mB, 48, .7, -.2, oct=-1); s.put(swell(4 * s.b, 1.2), 76)
    march(80, A, 1.08, True); s.put(crash(1.1), 80, .3, .4); s.put(crash(.8), 96, -.3, .4)
    for o, v in ((-1, 1.), (0, .95)): s.line(lambda f, d, q: choir(f, d, q, AH), mA, 80, v, .05 * o, .5, oct=o)
    s.line(brass, mA, 80, .85, .2); s.line(trom, mA, 80, .9, .3, oct=-1); s.line(strs, mA, 80, .8, -.35, oct=1)
    b = 112
    for q in (b, b + 1, b + 2): chord(s, 'G3 C4 Eb4 G4', q, .5, 1, brass); s.put(taiko(1.1, 54), q, 0, .4); s.put(snare(1), q, .1, .3); s.put(bass(hz('C2'), .5 * s.b, 1), q, 0, .3)
    b += 4; chord(s, 'G3 C4 E4 G4', b, 3.4, 1, brass); chord(s, 'C3 G3 C4 E4', b, 3.6, 1, lambda f, d, v: choir(f, d, v, AH)); chord(s, 'C4 G4 C5 E5', b, 3.6, .9); s.put(bass(hz('C2'), 3.4 * s.b, 1), b, 0, .3); s.put(crash(1.2, 3), b, 0, .5); s.put(taiko(1.2, 54), b, 0, .4); s.put(timp(hz('C2'), 1.1), b, .2, .4)
    s.mix('su')

# ---------- المعركة: أوتار سريعة وطبول ----------
def war():
    s = Song(140, 36); H = ['E', 'C', 'G', 'D', 'E', 'C', 'A', 'B']; TR = {'E': 'E3 G3 B3', 'C': 'E3 G3 C4', 'G': 'D3 G3 B3', 'D': 'D3 F#3 A3', 'A': 'E3 A3 C4', 'B': 'D#3 F#3 B3'}; R = {'E': 'E2', 'C': 'C2', 'G': 'G1', 'D': 'D2', 'A': 'A1', 'B': 'B1'}
    m1 = 'E4:3 F#4:1 G4:3 E4:1 B4:3 A4:1 F#4:3 D4:1 G4:2 A4:1 B4:1 C5:3 B4:1 A4:2 C5:2 B4:4'; m2 = 'B4:1.5 E5:1.5 D5:1 C5:3 G4:1 D5:1.5 B4:1.5 G4:1 A4:3 F#4:1 E5:1.5 F#5:1.5 G5:1 E5:3 D5:1 C5:2 E5:2 D#5:4'
    def drive(b0, n, v, st, dr):
        for i in range(n):
            h = H[i % 8]; b = b0 + i * 4; T = TR[h].split(); O = (0, 1, 2, 1, 0, 2, 1, 2)
            if st:
                for j in range(16): s.put(spic(hz(T[O[j % 8]]), .1, (1 if j in (0, 3, 6, 8, 11, 14) else .5) * v), b + j / 4, -.35, .25);
                for j in range(16): s.put(spic(hz(T[O[(j + 2) % 8]]) * 2, .1, (.8 if j % 4 == 0 else .38) * v), b + j / 4, .35, .3)
            for j in (0, 1.5, 3): s.put(bass(hz(R[h]), .55 * s.b, .95 * v), b + j, 0, .2)
            if dr:
                for j, q in ((0, 1.), (.75, .55), (1.5, .85), (2, .5), (2.75, .55), (3, .85), (3.5, .6)): s.put(taiko(q * v, 58 if q > .8 else 78), b + j, rng.uniform(-.25, .25), .35)
                s.snares(b, '....x.o.....x.oo' if i % 4 != 3 else '....x.o.xoxorrrr', .75 * v)
    drive(0, 4, .7, True, False)
    for i in range(4): s.put(taiko(1.), i * 4, 0, .45)
    s.put(swell(4 * s.b, 1.2), 12); drive(16, 8, .9, True, True); s.put(crash(1), 16, .3, .4); s.line(horn, m1, 16, .95, -.2); s.line(trom, m1, 16, .75, .25, oct=-1)
    for i in range(8): chord(s, TR[H[i]], 48 + i * 4, 4, .7)
    s.put(crash(.9), 48, -.3, .4); drive(48, 8, .95, True, True); s.line(brass, m2, 48, .8, .2); s.line(horn, m2, 48, .8, -.25, oct=-1)
    # هدوء قصير ثم عودة
    for i in range(4): s.put(taiko(.9), 80 + i * 4, 0, .5); s.put(taiko(.5), 80 + i * 4 + 1.5, .2, .5)
    s.line(strs, 'E5+B4:8 C5+G4:4 B4+D#5:4', 80, .85, -.2, .5); s.line(lambda f, d, v: choir(f, d, v, OH), 'E4+B3:8 C4+G3:4 B3+F#3:4', 80, .8, .1, .55); s.snares(88, 'o...o...o.o.o.o.oooooooorrrrrrrr', .7); s.put(swell(6 * s.b, 1.5), 90)
    drive(96, 8, 1.08, True, True); s.put(crash(1.2), 96, .3, .4); s.put(crash(.9), 112, -.3, .4); s.line(brass, m1, 96, 1., .15); s.line(horn, m1, 96, .85, -.25); s.line(strs, m1, 96, 1., -.3, oct=1); s.line(trom, m1, 96, .85, .3, oct=-1)
    for i in range(8): chord(s, TR[H[i]], 96 + i * 4, 4, .7)
    b = 128
    for q in (b, b + 1.5, b + 3, b + 4, b + 5.5): chord(s, 'E4 G4 B4 E5', q, .5, 1, brass); s.put(taiko(1.1), q, 0, .4); s.put(snare(1), q, .1, .3); s.put(bass(hz('E2'), .5 * s.b, 1), q, 0, .3)
    b = 136; chord(s, 'E4 G4 B4 E5', b, 3, 1.05, brass); chord(s, 'E3 B3 E4 G4', b, 3, 1, trom); chord(s, 'E4 B4 E5 G5', b, 3.4, 1); s.put(bass(hz('E2'), 3 * s.b, 1), b, 0, .3); s.put(crash(1.3, 3), b, 0, .5); s.put(taiko(1.3), b, 0, .4)
    s.mix('war')

for k in sys.argv[1:] or ('us', 'su', 'war'): globals()[k]()
