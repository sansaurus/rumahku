"""Original, procedurally synthesised music bed, closing chord and sound effects
(no samples, no third-party audio). The bed is long enough for any narration
length; the video fades it out and places the closing chord at the very end.

usage: python3 scripts/make_audio.py
"""
import wave
from pathlib import Path

import numpy as np

SR = 48000
ROOT = Path(__file__).resolve().parent.parent / "public" / "audio"
rng = np.random.default_rng(42)


def write(path: Path, x: np.ndarray):
    path.parent.mkdir(parents=True, exist_ok=True)
    if x.ndim == 1:
        x = np.stack([x, x], 1)
    peak = np.max(np.abs(x)) or 1
    x = x / peak * 0.89
    data = (np.clip(x, -1, 1) * 32767).astype("<i2")
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())
    print("wrote", path.relative_to(ROOT.parent.parent), f"{len(x) / SR:.2f}s")


def t(sec):
    return np.arange(int(sec * SR)) / SR


def env(n, a=0.005, d=0.2, shape=4.0):
    e = np.ones(n)
    na = max(1, int(a * SR))
    e[:na] = np.linspace(0, 1, na)
    e[na:] = np.exp(-np.arange(n - na) / SR * shape / max(d, 1e-3))
    return e


def onepole_lp(x, cutoff):
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = np.zeros_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc = (1 - a) * x[i] + a * acc
        y[i] = acc
    return y


def bandpass(x, lo, hi):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    m = ((f >= lo) & (f <= hi)).astype(float)
    # soft edges
    m = np.convolve(m, np.hanning(64) / np.hanning(64).sum(), mode="same")
    return np.fft.irfft(X * m, len(x))


def sweep_bandpass(x, f0, f1, width=0.6, chunks=40):
    out = np.zeros_like(x)
    n = len(x)
    win = np.hanning(2 * (n // chunks) + 2)
    step = n // chunks
    for c in range(chunks):
        fc = f0 * (f1 / f0) ** (c / max(1, chunks - 1))
        s = max(0, c * step - step // 2)
        e = min(n, s + 2 * step)
        seg = x[s:e]
        if len(seg) < 64:
            continue
        out[s:e] += bandpass(seg, fc * (1 - width / 2), fc * (1 + width / 2)) * win[: len(seg)]
    return out


# ── SFX ──────────────────────────────────────────────────────────────────────
def sfx():
    d = ROOT / "sfx"
    # paper rustle
    n = int(0.32 * SR)
    x = bandpass(rng.normal(0, 1, n), 1800, 7000)
    am = np.interp(np.arange(n), np.linspace(0, n, 14), rng.uniform(0.2, 1, 14))
    write(d / "paper.wav", x * am * env(n, 0.01, 0.25, 3))
    # swoosh
    n = int(0.45 * SR)
    x = sweep_bandpass(rng.normal(0, 1, n), 300, 3200)
    write(d / "swoosh.wav", x * np.sin(np.linspace(0, np.pi, n)) ** 1.5)
    # page turn: longer flutter swoosh
    n = int(0.75 * SR)
    x = sweep_bandpass(rng.normal(0, 1, n), 2500, 500) + 0.6 * bandpass(rng.normal(0, 1, n), 2000, 6000)
    flutter = 0.6 + 0.4 * np.abs(np.sin(np.linspace(0, 9 * np.pi, n)))
    write(d / "page.wav", x * flutter * np.sin(np.linspace(0, np.pi, n)) ** 1.2)
    # pop
    tt = t(0.12)
    f = 900 * np.exp(-tt * 28) + 260
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(tt), 0.002, 0.08, 4)
    write(d / "pop.wav", x)
    # pencil scribble
    n = int(0.55 * SR)
    x = bandpass(rng.normal(0, 1, n), 2500, 9000)
    am = (np.sin(2 * np.pi * 17 * np.arange(n) / SR + rng.uniform(0, 6)) > -0.2).astype(float)
    am = onepole_lp(am, 120)
    write(d / "scribble.wav", x * am * np.sin(np.linspace(0, np.pi, n)) ** 0.5)
    # stamp thud
    tt = t(0.3)
    f = 160 * np.exp(-tt * 18) + 55
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(tt), 0.001, 0.22, 4)
    click = bandpass(rng.normal(0, 1, len(tt)), 800, 5000) * env(len(tt), 0.0005, 0.03, 5)
    write(d / "stamp.wav", body + 0.5 * click)
    # notification ding-dong (two bell tones)
    def bell(freq, dur):
        tt = t(dur)
        return sum(a * np.sin(2 * np.pi * freq * r * tt) * np.exp(-tt * k) for r, a, k in [(1, 1, 2.2), (2.76, 0.35, 4), (5.4, 0.15, 7), (2, 0.2, 3)])
    a = bell(1318.5, 1.1)
    b = bell(1046.5, 1.3)
    x = np.zeros(int(1.5 * SR))
    x[: len(a)] += a
    o = int(0.16 * SR)
    x[o : o + len(b)] += b[: len(x) - o]
    write(d / "ding.wav", x)
    # tap
    tt = t(0.05)
    write(d / "tap.wav", (np.sin(2 * np.pi * 1800 * tt) * 0.6 + bandpass(rng.normal(0, 1, len(tt)), 1500, 6000)) * env(len(tt), 0.0005, 0.02, 4))
    # boing
    tt = t(0.5)
    f = 220 + 140 * np.sin(2 * np.pi * 9 * tt) * np.exp(-tt * 5)
    write(d / "boing.wav", np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(tt), 0.005, 0.4, 3))
    # sparkle
    n = int(0.9 * SR)
    x = np.zeros(n)
    for i in range(9):
        fq = rng.choice([2093, 2349, 2637, 3136, 3520])
        s = int(i * 0.07 * SR)
        tt = t(0.4)
        tone = np.sin(2 * np.pi * fq * tt) * np.exp(-tt * 10)
        x[s : s + len(tone)] += tone[: n - s] * (0.9 ** i)
    write(d / "sparkle.wav", x)


# ── Music ────────────────────────────────────────────────────────────────────
BPM = 100
BEAT = 60 / BPM
NOTE = {n: 440 * 2 ** ((i - 9) / 12) for i, n in enumerate(["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"])}


def hz(name, octave):
    return NOTE[name] * 2 ** (octave - 4)


CHORDS = [("C", ["C", "E", "G"]), ("G", ["G", "B", "D"]), ("A", ["A", "C", "E"]), ("F", ["F", "A", "C"])]


def pluck(freq, dur, bright=0.5):
    """Karplus–Strong plucked string (ukulele-ish)."""
    n = int(dur * SR)
    p = max(2, int(SR / freq))
    buf = rng.uniform(-1, 1, p) * 0.8
    buf = onepole_lp(buf, 2000 + bright * 5000)
    out = np.zeros(n)
    idx = 0
    damp = 0.996
    for i in range(n):
        v = buf[idx]
        nxt = buf[(idx + 1) % p]
        buf[idx] = damp * 0.5 * (v + nxt)
        out[i] = v
        idx = (idx + 1) % p
    return out * env(n, 0.002, dur, 2.5)


def music(total):
    n = int(total * SR)
    L = np.zeros(n)
    R = np.zeros(n)
    bar = 4 * BEAT
    nbars = int(np.ceil(total / bar)) + 1
    cache = {}

    def add(sig, start, pan=0.0, gain=1.0):
        s = int(start * SR)
        if s >= n:
            return
        e = min(n, s + len(sig))
        L[s:e] += sig[: e - s] * gain * (1 - pan) * 0.5
        R[s:e] += sig[: e - s] * gain * (1 + pan) * 0.5

    melody = [("E", 5), ("G", 5), ("A", 5), ("G", 5), ("E", 5), ("D", 5), ("C", 5), ("D", 5)]
    end_bar = nbars
    for b in range(min(nbars, end_bar)):
        root, tones = CHORDS[b % 4]
        t0 = b * bar
        full = b >= 4
        # strummed ukulele arpeggio on eighths
        pattern = [0, 1, 2, 1, 0, 2, 1, 2]
        for k, pi in enumerate(pattern):
            name = tones[pi]
            octave = 4 if name in ("C", "D", "E") else 3 if name in ("A", "B") else 4
            key = (name, octave)
            if key not in cache:
                cache[key] = pluck(hz(name, octave), 1.2)
            add(cache[key], t0 + k * BEAT / 2 + rng.uniform(0, 0.008), pan=-0.35 + 0.1 * (k % 2), gain=0.42 if k % 2 == 0 else 0.3)
        # warm bass
        for q in (0, 2):
            tt = t(BEAT * 1.8)
            f = hz(root, 2)
            sig = (np.sin(2 * np.pi * f * tt) + 0.25 * np.sin(4 * np.pi * f * tt)) * env(len(tt), 0.01, BEAT * 1.6, 2.2)
            add(sig, t0 + q * BEAT, gain=0.55)
        if full:
            # soft kick on 1 & 3, finger-snap on 2 & 4, shaker on 16ths
            for q in range(4):
                if q in (0, 2):
                    tt = t(0.25)
                    f = 120 * np.exp(-tt * 25) + 45
                    add(np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(tt), 0.001, 0.2, 4), t0 + q * BEAT, gain=0.5)
                else:
                    nn = int(0.12 * SR)
                    snap = bandpass(rng.normal(0, 1, nn), 1500, 6000) * env(nn, 0.001, 0.06, 4)
                    add(snap, t0 + q * BEAT, pan=0.2, gain=0.18)
            for s16 in range(16):
                nn = int(0.06 * SR)
                sh = bandpass(rng.normal(0, 1, nn), 5000, 12000) * env(nn, 0.004, 0.04, 3)
                add(sh, t0 + s16 * BEAT / 4, pan=0.45, gain=0.05 if s16 % 2 else 0.08)
        # glockenspiel motif every other 4-bar phrase
        if b % 8 in (4, 5):
            for k in range(4):
                name, octv = melody[(b % 2) * 4 + k]
                tt = t(0.9)
                f = hz(name, octv + 1)
                tone = (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(2 * np.pi * f * 3.9 * tt) * np.exp(-tt * 8)) * np.exp(-tt * 4)
                add(tone, t0 + k * BEAT, pan=0.3, gain=0.14)
    # gentle overall lowpass for warmth
    L = onepole_lp(L, 9000)
    R = onepole_lp(R, 9000)
    write(ROOT / "music" / "bed.wav", np.stack([L, R], 1))


def ending():
    """Closing C-major chord that rings out (placed at the end of the video)."""
    n = int(3.4 * SR)
    L = np.zeros(n)
    R = np.zeros(n)
    for i, (name, octv) in enumerate([("C", 3), ("G", 3), ("C", 4), ("E", 4), ("G", 4)]):
        sig = pluck(hz(name, octv), 3.2)
        s = int(i * 0.035 * SR)
        pan = -0.2 + i * 0.1
        L[s : s + len(sig)] += sig[: n - s] * 0.45 * (1 - pan) * 0.5
        R[s : s + len(sig)] += sig[: n - s] * 0.45 * (1 + pan) * 0.5
    tt = t(3.0)
    bass = np.sin(2 * np.pi * hz("C", 2) * tt) * env(len(tt), 0.01, 2.6, 2) * 0.5
    L[: len(bass)] += bass * 0.5
    R[: len(bass)] += bass * 0.5
    fade = np.ones(n)
    fade[-int(0.3 * SR):] = np.linspace(1, 0, int(0.3 * SR))
    write(ROOT / "music" / "ending.wav", np.stack([L * fade, R * fade], 1))


if __name__ == "__main__":
    sfx()
    music(240)
    ending()
