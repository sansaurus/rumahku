"""Original soundtrack for the promo video, synthesised from scratch with numpy
(no samples, no third-party audio, nothing copyrighted).

An upbeat ukulele / whistle pop tune whose sections follow the video's scenes:
  intro      - ukulele and glockenspiel, the whistle hook comes in
  problem    - sneaky minor pizzicato with a ticking clock ("rumah berselerak")
  appIntro   - riser, then the full chorus (the app is revealed)
  demo       - groove, chorus, a short breakdown, chorus again
  conclusion - last chorus and a closing chord that rings to the end

The tempo is picked so every scene change lands on (or very near) a bar line.

usage: python3 scripts/make_soundtrack.py scenes.json out.wav
       (scenes.json comes from `tsx scripts/scene-times.ts`; `npm run soundtrack` does both)
"""
import json
import sys
import wave

import numpy as np

SR = 48000
rng = np.random.default_rng(7)

# ── helpers ──────────────────────────────────────────────────────────────────


def secs(d):
    return np.arange(int(d * SR)) / SR


def adsr(n, a=0.005, decay=4.0, release=0.0):
    """Attack then exponential decay (decay = 1/s); optional linear release at the end."""
    e = np.exp(-np.arange(n) / SR * decay)
    na = min(n, max(1, int(a * SR)))
    e[:na] *= np.linspace(0, 1, na)
    if release:
        nr = min(n, int(release * SR))
        e[n - nr:] *= np.linspace(1, 0, nr)
    return e


def fft_filter(x, gain):
    """Filter with an arbitrary magnitude response gain(freqs) (zero phase)."""
    N = len(x)
    X = np.fft.rfft(x)
    return np.fft.irfft(X * gain(np.fft.rfftfreq(N, 1 / SR)), N)


def lp(fc, order=2):
    return lambda f: 1 / np.sqrt(1 + (f / fc) ** (2 * order))


def hp(fc, order=2):
    return lambda f: 1 / np.sqrt(1 + (fc / np.maximum(f, 1e-3)) ** (2 * order))


def bp(lo, hi):
    return lambda f: hp(lo)(f) * lp(hi)(f)


NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]


def hz(note):
    """'A4' -> 440, 'C#5' -> ..."""
    name, octave = note[:-1], int(note[-1])
    return 440 * 2 ** ((NAMES.index(name) - 9) / 12 + octave - 4)


# ── instruments ──────────────────────────────────────────────────────────────
_cache = {}


def cached(key, fn):
    if key not in _cache:
        _cache[key] = fn()
    return _cache[key]


def ks(freq, dur, bright=0.55, damp=0.996):
    """Karplus-Strong plucked string, computed a period at a time."""
    def make():
        n = int(dur * SR)
        p = max(2, int(round(SR / freq - 0.5)))
        k = max(1, int(round((1 - bright) * 6)))
        buf = np.convolve(rng.uniform(-1, 1, p), np.ones(k) / k, mode="same")
        blocks = n // p + 1
        out = np.empty(blocks * p)
        cur = buf - buf.mean()
        for b in range(blocks):
            out[b * p:(b + 1) * p] = cur
            cur = damp * 0.5 * (cur + np.roll(cur, -1))
        out = out[:n]
        return out / (np.max(np.abs(out)) or 1) * adsr(n, 0.002, 1.2, 0.04)
    return cached(("ks", round(freq, 2), dur, bright, damp), make)


def uke_note(note, dur=1.1):
    return ks(hz(note), dur, 0.55, 0.996)


def pizz(note):
    return cached(("pizz", note), lambda: ks(hz(note), 0.45, 0.35, 0.985) * adsr(int(0.45 * SR), 0.003, 6))


def bass(note, dur):
    def make():
        tt = secs(dur)
        f = hz(note)
        x = np.sin(2 * np.pi * f * tt) + 0.45 * np.sin(4 * np.pi * f * tt) + 0.18 * np.sin(6 * np.pi * f * tt)
        x *= adsr(len(tt), 0.006, 2.2, 0.03)
        click = np.sin(2 * np.pi * 900 * tt) * np.exp(-tt * 120) * 0.08
        return x + click
    return cached(("bass", note, dur), make)


def kick():
    def make():
        tt = secs(0.4)
        f = 48 + 110 * np.exp(-tt * 30)
        body = np.sin(2 * np.pi * np.cumsum(f) / SR) * adsr(len(tt), 0.001, 7)
        click = fft_filter(rng.normal(0, 1, len(tt)), bp(1500, 6000)) * np.exp(-tt * 300) * 0.3
        return body + click
    return cached("kick", make)


def clap():
    def make():
        n = int(0.3 * SR)
        tt = np.arange(n) / SR
        noise = fft_filter(rng.normal(0, 1, n), bp(900, 5000))
        e = np.zeros(n)
        for o in (0, 0.011, 0.022):
            s = int(o * SR)
            e[s:] += np.exp(-(tt[: n - s]) * (60 if o < 0.02 else 18))
        return noise * e * 0.7
    return cached("clap", make)


def snare():
    def make():
        tt = secs(0.22)
        noise = fft_filter(rng.normal(0, 1, len(tt)), bp(1200, 8000)) * np.exp(-tt * 22)
        tone = np.sin(2 * np.pi * 190 * tt) * np.exp(-tt * 30)
        return 0.6 * noise + 0.5 * tone
    return cached("snare", make)


def hat(open_=False):
    def make():
        d = 0.35 if open_ else 0.06
        tt = secs(d)
        x = fft_filter(rng.normal(0, 1, len(tt)), hp(7000, 3)) * np.exp(-tt * (9 if open_ else 70))
        return x * 0.5
    return cached(("hat", open_), make)


def shaker():
    def make():
        tt = secs(0.08)
        return fft_filter(rng.normal(0, 1, len(tt)), bp(4500, 11000)) * np.sin(np.pi * tt / tt[-1]) ** 2 * 0.4
    return cached("shaker", make)


def crash():
    def make():
        tt = secs(2.2)
        x = fft_filter(rng.normal(0, 1, len(tt)), hp(3500, 2)) * adsr(len(tt), 0.002, 2.2)
        return x * 0.5
    return cached("crash", make)


def woodblock(high=True):
    def make():
        tt = secs(0.12)
        f = 1250 if high else 940
        return (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(2 * np.pi * f * 2.3 * tt)) * np.exp(-tt * 45)
    return cached(("wood", high), make)


def whistle(note, dur):
    """Whistled lead: sine with a small scoop into the note, vibrato and a little breath."""
    def make():
        tt = secs(dur + 0.08)
        f0 = hz(note)
        scoop = 2 ** (-0.6 / 12 * np.exp(-tt * 40))
        vib = 1 + 0.004 * np.sin(2 * np.pi * 5.6 * tt) * np.clip((tt - 0.12) / 0.2, 0, 1)
        f = f0 * scoop * vib
        x = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.06 * np.sin(4 * np.pi * np.cumsum(f) / SR)
        breath = fft_filter(rng.normal(0, 1, len(tt)), bp(f0 * 0.8, f0 * 1.6)) * 0.05
        n = len(tt)
        e = np.ones(n)
        na, nr = int(0.025 * SR), int(0.07 * SR)
        e[:na] = np.linspace(0, 1, na)
        e[n - nr:] = np.linspace(1, 0, nr)
        e *= np.exp(-tt * 0.6)
        return (x + breath) * e
    return cached(("whistle", note, dur), make)


def glock(note, dur=1.2):
    def make():
        tt = secs(dur)
        f = hz(note)
        return sum(a * np.sin(2 * np.pi * f * r * tt) * np.exp(-tt * k) for r, a, k in [(1, 1, 3.0), (2.756, 0.3, 7), (5.404, 0.1, 14)])
    return cached(("glock", note, dur), make)


def marimba(note):
    def make():
        tt = secs(0.8)
        f = hz(note)
        x = np.sin(2 * np.pi * f * tt) * np.exp(-tt * 5) + 0.25 * np.sin(2 * np.pi * 4 * f * tt) * np.exp(-tt * 16) + 0.06 * np.sin(2 * np.pi * 10 * f * tt) * np.exp(-tt * 40)
        return x * adsr(len(tt), 0.002, 0)
    return cached(("marimba", note), make)


def pad(notes, dur):
    """Warm detuned saw-ish pad (additive, so no filtering needed). Returns (L, R)."""
    tt = secs(dur)
    n = len(tt)
    L = np.zeros(n)
    R = np.zeros(n)
    for note in notes:
        f = hz(note)
        for det, side in ((0.9975, L), (1.0025, R)):
            ph = rng.uniform(0, 2 * np.pi)
            for k in range(1, 9):
                if f * k * det > 6000:
                    break
                side += np.sin(2 * np.pi * f * det * k * tt + ph * k) / k ** 1.7
    e = np.ones(n)
    na, nr = int(0.35 * SR), int(0.5 * SR)
    e[:na] = np.linspace(0, 1, na)
    e[n - nr:] = np.linspace(1, 0, nr)
    return L * e / len(notes), R * e / len(notes)


def riser(dur):
    n = int(dur * SR)
    x = rng.normal(0, 1, n)
    out = np.zeros(n)
    chunks = 24
    step = n // chunks
    win = np.hanning(2 * step)
    for c in range(chunks):
        fc = 400 * (6000 / 400) ** (c / (chunks - 1))
        s = max(0, c * step - step // 2)
        seg = x[s:s + 2 * step]
        out[s:s + len(seg)] += fft_filter(seg, bp(fc * 0.7, fc * 1.4)) * win[: len(seg)]
    return out * np.linspace(0, 1, n) ** 2


# ── music ────────────────────────────────────────────────────────────────────
MAJOR = ["C", "G", "Am", "F"]
UKE = {  # re-entrant ukulele voicings (G C E A tuning)
    "C": ["G4", "C4", "E4", "C5"], "G": ["G4", "D4", "G4", "B4"], "Am": ["A4", "C4", "E4", "A4"],
    "F": ["A4", "C4", "F4", "A4"], "Dm": ["A4", "D4", "F4", "A4"], "E": ["G#4", "B3", "E4", "B4"],
}
ROOT = {"C": "C2", "G": "G2", "Am": "A2", "F": "F2", "Dm": "D2", "E": "E2"}
TONES = {"C": ["C", "E", "G"], "G": ["G", "B", "D"], "Am": ["A", "C", "E"], "F": ["F", "A", "C"]}
PAD = {"C": ["C4", "E4", "G4"], "G": ["B3", "D4", "G4"], "Am": ["A3", "C4", "E4"], "F": ["A3", "C4", "F4"]}

# whistle hook over C G Am F: (beat, note, beats)
HOOK = [
    [(0, "E5", .5), (.5, "G5", .5), (1, "G5", .5), (1.5, "A5", .5), (2, "G5", 1), (3, "E5", .5), (3.5, "D5", .5)],
    [(0, "D5", .5), (.5, "E5", .5), (1, "D5", .5), (1.5, "B4", .5), (2, "G4", 1.5), (3.5, "B4", .5)],
    [(0, "C5", .5), (.5, "E5", .5), (1, "A5", .75), (1.75, "G5", .75), (2.5, "E5", 1), (3.5, "D5", .5)],
    [(0, "C5", .5), (.5, "A4", .5), (1, "C5", 1), (2, "D5", .5), (2.5, "E5", .5), (3, "D5", 1)],
]
HOOK_END = [(0, "C5", .5), (.5, "A4", .5), (1, "F5", .5), (1.5, "E5", .5), (2, "D5", .5), (2.5, "C5", 1.5)]
TURN = [(0, "B4", .5), (.5, "C5", .5), (1, "D5", 1), (2, "G5", .5), (2.5, "F5", .5), (3, "E5", .5), (3.5, "D5", .5)]

# sneaky pizzicato line for the "problem" scene (A minor)
PROB_CHORDS = ["Am", "F", "Dm", "E"]
SNEAK = {
    "Am": ["A4", None, "E4", None, "A4", "C5", "B4", "A4"],
    "F": ["A4", None, "F4", None, "A4", "C5", "B4", "A4"],
    "Dm": ["F4", None, "D4", None, "F4", "A4", "G4", "F4"],
    "E": ["E4", "G#4", "B4", "D5", None, "B4", "G#4", "E4"],
}


def choose_tempo(starts):
    best = None
    for b10 in range(1060, 1220):
        bpm = b10 / 10
        bar = 240 / bpm
        err = max(abs(s / bar - round(s / bar)) * bar for s in starts)
        if best is None or err < best[0] - 1e-9:
            best = (err, bpm)
    return best[1]


def compose(scenes, total):
    starts = [s["start"] for s in scenes]
    bpm = choose_tempo(starts[1:])
    BEAT = 60 / bpm
    BAR = 4 * BEAT
    end_bar = int((total - 3.0) // BAR)  # the closing chord rings for >= 3 s
    bounds = [int(round(s / BAR)) for s in starts] + [end_bar]
    print(f"tempo {bpm} BPM, bar {BAR:.3f}s, section bars {bounds}")

    n = int(total * SR)
    L, R = np.zeros(n), np.zeros(n)  # dry mix
    VL, VR = np.zeros(n), np.zeros(n)  # reverb send
    DL, DR = np.zeros(n), np.zeros(n)  # ducked bus (pad + bass), pumped by the kick
    kicks = []

    def add(sig, at, gain=1.0, pan=0.0, verb=0.0, bus="main"):
        s = int(round(at * SR))
        if s >= n or gain == 0:
            return
        e = min(n, s + len(sig))
        x = sig[: e - s] * gain
        gl, gr = np.sqrt((1 - pan) / 2) * 1.414, np.sqrt((1 + pan) / 2) * 1.414
        tl, tr = (DL, DR) if bus == "duck" else (L, R)
        tl[s:e] += x * gl
        tr[s:e] += x * gr
        if verb:
            VL[s:e] += x * gl * verb
            VR[s:e] += x * gr * verb

    def add_stereo(lr, at, gain, bus="main", verb=0.0):
        s = int(round(at * SR))
        if s >= n:
            return
        e = min(n, s + len(lr[0]))
        tl, tr = (DL, DR) if bus == "duck" else (L, R)
        tl[s:e] += lr[0][: e - s] * gain
        tr[s:e] += lr[1][: e - s] * gain
        if verb:
            VL[s:e] += lr[0][: e - s] * gain * verb
            VR[s:e] += lr[1][: e - s] * gain * verb

    def strum(chord, at, down=True, vel=1.0, short=False):
        notes = UKE[chord] if down else UKE[chord][::-1]
        for i, note in enumerate(notes):
            sig = uke_note(note, 0.18 if short else 1.1)
            if short:
                sig = sig * adsr(len(sig), 0.002, 25)
            add(sig, at + i * 0.011 + rng.uniform(0, 0.004), 0.19 * vel * (1 if down else 0.7), pan=-0.3, verb=0.25)

    def uke_bar(chord, t0, vel=1.0):
        # island strum: D . D U . U D U
        for slot, down in ((0, True), (2, True), (3, False), (5, False), (6, True), (7, False)):
            strum(chord, t0 + slot * BEAT / 2, down, vel * (1.0 if slot in (0, 6) else 0.8))

    def melody(phrase, t0, inst="whistle", gain=1.0, octave_up=False):
        for beat, note, beats in phrase:
            if octave_up:
                note = note[:-1] + str(int(note[-1]) + 1)
            if inst == "whistle":
                add(whistle(note, beats * BEAT * 0.92), t0 + beat * BEAT, 0.24 * gain, pan=0.1, verb=0.35)
            elif inst == "glock":
                add(glock(note), t0 + beat * BEAT, 0.07 * gain, pan=0.35, verb=0.4)

    def drums(t0, style="full", fill=False):
        def k(at, g=0.48):
            add(kick(), at, g)
            kicks.append(at)
        if style in ("full", "groove"):
            k(t0)
            k(t0 + 2 * BEAT)
            if style == "groove":
                k(t0 + 2.5 * BEAT, 0.35)
            for q in (1, 3):
                add(clap(), t0 + q * BEAT, 0.40, pan=0.05, verb=0.3)
            for e8 in range(8):
                add(hat(open_=(e8 == 7)), t0 + e8 * BEAT / 2, 0.15 if e8 % 2 else 0.09, pan=0.3)
            for s16 in range(16):
                add(shaker(), t0 + s16 * BEAT / 4, 0.05 if s16 % 2 else 0.035, pan=-0.45)
        elif style == "light":
            k(t0, 0.4)
            k(t0 + 2 * BEAT, 0.35)
            for s16 in range(16):
                add(shaker(), t0 + s16 * BEAT / 4, 0.045 if s16 % 2 else 0.03, pan=-0.45)
        elif style == "sneak":
            k(t0, 0.45)
            for q in (1, 3):
                add(clap(), t0 + q * BEAT, 0.26, pan=0.2, verb=0.4)
            for s16 in range(0, 16, 2):
                add(shaker(), t0 + s16 * BEAT / 4, 0.05, pan=-0.4)
        if fill:
            for s16 in range(12, 16):
                add(snare(), t0 + s16 * BEAT / 4, 0.12 + 0.03 * (s16 - 12), pan=0.1, verb=0.3)

    def bass_bar(chord, t0, style="bounce"):
        r = ROOT[chord]
        up = r[:-1] + str(int(r[-1]) + 1)
        if style == "bounce":
            pat = [(0, r, .5), (.75, r, .25), (1.5, up, .5), (2, r, .5), (2.75, r, .25), (3, r, .5), (3.5, up, .5)]
        elif style == "half":
            pat = [(0, r, 1.8), (2, r, 1.8)]
        else:  # walk (pizzicato feel)
            pat = [(0, r, .4), (2, r, .4)]
        for beat, note, beats in pat:
            add(bass(note, beats * BEAT), t0 + beat * BEAT, 0.33, bus="duck")

    def pad_bar(chord, t0, gain=1.0):
        add_stereo(pad(PAD[chord], BAR + 0.3), t0, 0.10 * gain, bus="duck", verb=0.2)

    def marimba_bar(chord, t0):
        r, th, fi = (TONES[chord][0] + "5", TONES[chord][1] + "5", TONES[chord][2] + "5")
        if chord in ("G", "Am"):
            r, th, fi = r[:-1] + "4", th[:-1] + ("5" if chord == "Am" else "4"), fi[:-1] + "5"
        for beat, note in ((0.5, fi), (1.25, th), (2.5, r), (3, th), (3.5, fi)):
            add(marimba(note), t0 + beat * BEAT, 0.09, pan=0.4, verb=0.2)

    def bar_time(b):
        return b * BAR

    names = [s["id"] for s in scenes]
    for si, name in enumerate(names):
        b0, b1 = bounds[si], bounds[si + 1]
        nb = b1 - b0
        for i in range(nb):
            t0 = bar_time(b0 + i)
            last = i == nb - 1
            if name == "problem":
                chord = "E" if last else PROB_CHORDS[i % 4]
                for e8, note in enumerate(SNEAK[chord]):
                    if note:
                        add(pizz(note), t0 + e8 * BEAT / 2, 0.55 if e8 % 2 == 0 else 0.42, pan=0.15, verb=0.25)
                for q in range(4):
                    add(woodblock(q % 2 == 0), t0 + q * BEAT, 0.14, pan=-0.5, verb=0.15)
                add(bass(ROOT[chord], BEAT * 0.45), t0, 0.30, bus="duck")
                add(bass(ROOT[chord], BEAT * 0.45), t0 + 2 * BEAT, 0.25, bus="duck")
                if i >= 4:
                    drums(t0, "sneak", fill=last)
                if i >= 8:
                    for slot in (1, 3, 5, 7):
                        strum(chord, t0 + slot * BEAT / 2, True, 1.1, short=True)
                if last:
                    add(riser(BAR), t0, 0.10, verb=0.3)
                continue

            chord = MAJOR[i % 4]
            phrase = (HOOK_END if (i // 4) % 2 == 1 and i % 4 == 3 else HOOK[i % 4])
            if name == "conclusion" and last:
                chord, phrase = "G", TURN
            if i == 0 and name in ("appIntro", "demo", "conclusion"):
                add(crash(), t0, 0.16 if name != "demo" else 0.10, pan=0.2, verb=0.3)

            if name == "intro":
                uke_bar(chord, t0, 0.8 if i < 2 else 1.0)
                if i < 2:
                    melody(HOOK[i % 4], t0, "glock", 1.3)
                else:
                    drums(t0, "light", fill=last)
                    bass_bar(chord, t0, "half")
                    melody(phrase, t0, "whistle")
                if last:
                    add(riser(BAR), t0, 0.06)
            elif name in ("appIntro", "conclusion"):
                uke_bar(chord, t0)
                drums(t0, "full", fill=last)
                bass_bar(chord, t0)
                pad_bar(chord, t0)
                melody(phrase, t0, "whistle")
                melody(phrase, t0, "glock", 0.8, octave_up=True)
                if last and name == "appIntro":
                    add(riser(BAR), t0, 0.06)
            elif name == "demo":
                part = "A" if i < 8 else "B" if i < 16 else "C" if i < 20 else "D"
                if part == "C":  # breakdown
                    uke_bar(chord, t0, 1.1)
                    pad_bar(chord, t0, 1.2)
                    melody(phrase, t0, "glock", 2.0)
                    melody(phrase, t0, "whistle", 0.6)
                    add(clap(), t0 + 3 * BEAT, 0.3, verb=0.4)
                    for s16 in range(16):
                        add(shaker(), t0 + s16 * BEAT / 4, 0.05 if s16 % 2 else 0.035, pan=-0.45)
                    if i == 19:
                        add(riser(BAR), t0, 0.10, verb=0.3)
                        drums(t0, "none", fill=True)
                    continue
                if part == "D" and i == 20:
                    add(crash(), t0, 0.16, pan=0.2, verb=0.3)
                uke_bar(chord, t0)
                drums(t0, "groove" if part == "A" else "full", fill=last or i in (7, 15))
                bass_bar(chord, t0)
                if part == "A":
                    marimba_bar(chord, t0)
                else:
                    pad_bar(chord, t0, 1.0 if part == "D" else 0.7)
                    melody(phrase, t0, "whistle")
                    if part == "D":
                        melody(phrase, t0, "glock", 0.8, octave_up=True)
                if last:
                    add(riser(BAR), t0, 0.06)

    # closing chord
    t0 = bar_time(end_bar)
    ring = total - t0
    add(crash(), t0, 0.16, pan=0.2, verb=0.4)
    add(kick(), t0, 0.55)
    kicks.append(t0)
    for i, note in enumerate(["C4", "E4", "G4", "C5"]):
        add(ks(hz(note), ring, 0.55, 0.9985), t0 + i * 0.03, 0.18, pan=-0.3, verb=0.4)
    add(bass("C2", ring), t0, 0.45, bus="duck")
    add_stereo(pad(PAD["C"], ring), t0, 0.12, bus="duck", verb=0.3)
    add(whistle("C5", min(2.2, ring - 0.3)), t0, 0.2, pan=0.1, verb=0.4)
    add(glock("C6", ring), t0, 0.08, pan=0.35, verb=0.5)
    add(glock("G6", ring), t0 + 0.12, 0.05, pan=0.35, verb=0.5)

    # sidechain pump on pad + bass
    duck = np.ones(n)
    shape = 1 - 0.45 * np.exp(-np.arange(int(0.25 * SR)) / SR * 14)
    for at in kicks:
        s = int(at * SR)
        e = min(n, s + len(shape))
        duck[s:e] = np.minimum(duck[s:e], shape[: e - s])
    L += DL * duck
    R += DR * duck

    # plate-ish reverb: decorrelated decaying noise, darkened
    ir_n = int(1.8 * SR)
    tt = np.arange(ir_n) / SR
    irs = []
    for _ in range(2):
        ir = rng.normal(0, 1, ir_n) * np.exp(-tt * 3.6)
        ir = fft_filter(ir, lp(5000, 1))
        ir[: int(0.012 * SR)] = 0  # pre-delay
        irs.append(ir / np.sqrt(np.sum(ir ** 2)))
    size = 1 << int(np.ceil(np.log2(n + ir_n)))
    for src, dst, ir in ((VL, L, irs[0]), (VR, R, irs[1])):
        wet = np.fft.irfft(np.fft.rfft(src, size) * np.fft.rfft(ir, size), size)[:n]
        dst += wet * 0.5

    mix = np.stack([L, R], 1)
    mix = fft_filter(mix[:, 0], hp(30, 2)), fft_filter(mix[:, 1], hp(30, 2))
    mix = np.stack(mix, 1)
    # gentle glue: soft saturation, then fade the very end
    mix = mix / (np.percentile(np.abs(mix), 99.9) or 1) * 0.8
    mix = np.tanh(mix * 1.1) / np.tanh(1.1)
    fade = int(0.4 * SR)
    mix[-fade:] *= np.linspace(1, 0, fade)[:, None] ** 2
    fi = int(0.01 * SR)
    mix[:fi] *= np.linspace(0, 1, fi)[:, None]
    return mix / np.max(np.abs(mix)) * 0.89  # about -1 dBFS peak


def write(path, x):
    data = (np.clip(x, -1, 1) * 32767).astype("<i2")
    with wave.open(path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())
    print("wrote", path, f"{len(x) / SR:.2f}s")


if __name__ == "__main__":
    info = json.load(open(sys.argv[1]))
    write(sys.argv[2], compose(info["scenes"], info["total"]))
