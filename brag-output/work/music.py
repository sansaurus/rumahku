"""Original 24 s track for the brag video. 120 BPM: one beat is 0.5 s, counted from frame 0.
Everything (drums, bass, chords, tune, effects) is placed by beat number. No samples."""
import numpy as np, instruments as I
from instruments import SR, hz, secs, fft_filter, bp, lp, hp, adsr
B, N = 0.5, 24 * SR
rng = np.random.default_rng(3)
bus = {k: np.zeros((N, 2)) for k in ("dry", "duck", "send", "fx")}
kicks = []
def add(x, beat, g, pan=0., verb=0., to="dry", late=0.):
    s = int(round((beat * B + late) * SR)); e = min(N, s + len(x))
    if s >= N: return
    st = np.outer(x[:e - s] * g, [np.sqrt((1 - pan) / 2) * 1.414, np.sqrt((1 + pan) / 2) * 1.414])
    bus[to][s:e] += st; bus["send"][s:e] += st * verb
def pluck(note, dur=1.0, bright=.55):
    """Karplus-Strong, resampled so the pitch is exact."""
    f = hz(note); x = I.ks(f, dur + .1, bright); p = max(2, int(round(SR / f - .5))); r = f / (SR / (p + .5))
    n = int(dur * SR); return np.interp(np.arange(n) * r, np.arange(len(x)), x) * adsr(n, .001, 1.5, .05)
def pizz(note): return pluck(note, .4, .35) * adsr(int(.4 * SR), .002, 7)
mar, glk, whi = I.marimba, I.glock, I.whistle
UKE = {**I.UKE, "G": ["D4", "G4", "B4", "D5"]}
def strum(ch, beat, down=True, v=1.):
    for i, n in enumerate(UKE[ch] if down else UKE[ch][::-1]): add(pluck(n), beat, .12 * v * (1 if down else .65), -.3, .2, late=i * .009)
def kick(b, g=.46): add(I.kick(), b, g); kicks.append(b * B)
def groove(b0, beats, ch, v=1., clap=True):
    r = I.ROOT[ch]; up = r[:-1] + str(int(r[-1]) + 1)
    for k in range(beats):
        b = b0 + k
        if (b % 2) == 0: kick(b)
        elif clap: add(I.clap(), b, .27, .05, .25)
        add(I.hat(), b, .045, .3); add(I.hat(), b + .5, .085, .3)
        for q in range(4): add(I.shaker(), b + q / 4, .03 if q % 2 else .02, -.45)
        strum(ch, b, True, v); strum(ch, b + .5, k % 2 == 0, v * .8)
        add(I.bass(r, .22), b, .30, to="duck"); add(I.bass(up if k % 2 else r, .2), b + (.5 if k % 2 else .75), .22, to="duck")
    if ch in I.PAD:
        l, rr = I.pad(I.PAD[ch], beats * B + .25); s = int(b0 * B * SR); e = min(N, s + len(l)); bus["duck"][s:e] += np.stack([l, rr], 1)[:e - s] * .085
def tune(b0, notes, g=1.):
    for b, n, d in notes: add(whi(n, d * B * .92), b0 + b, .13 * g, .08, .35)
def bell(b, notes, g=1., step=0.):
    for i, n in enumerate(notes): add(glk(n), b + i * step, .055 * g, .3, .5, "fx")
def pop(b, *notes):
    for i, n in enumerate(notes): add(mar(n), b + i * .125, .16, -.1, .25, "fx")
def whoosh(b, d=.55, g=.06):
    """Soft air that crests on the cut."""
    n = int(d * SR); x = fft_filter(rng.normal(0, 1, n), bp(350, 2600)) * np.sin(np.linspace(0, np.pi, n)) ** 2
    add(x, b - d / 2 / B, g, 0, .3, "fx")

# 1 hook (beats 0-8): Am, sparse and sneaky; every bubble has its own note
for i, n in enumerate(["A4", "C5", "E5"]): add(pizz(n), i * .25, .30, -.1, .3)
add(I.bass("A2", .4), 0, .34)
for b, n, lo in ((2, "E4", "A2"), (3, "D4", "F2"), (4, "C4", "D2")): add(pizz(n), b, .34, .15, .3); add(mar(n), b, .12, .15, .3); add(I.bass(lo, .3), b, .30); add(I.woodblock(True), b, .035, -.4, .2)
for b in (.75, 1, 1.5, 2.5, 3.5, 4.5): add(I.woodblock(b % 1 == 0), b, .018, -.4, .2)
for q in range(4): add(I.woodblock(q % 2 == 0), 5 + q / 4, .022, .3, .2)
add(pizz("G4"), 6, .34, 0, .3); add(pizz("B4"), 6.25, .34, 0, .3); add(I.bass("G2", .5), 6, .32)
for q in range(4): add(I.snare(), 7 + q / 4, .03 + .018 * q, .1, .25)
whoosh(8, .8, .09)
# 2-5: the groove
plan = [(8, 4, "C"), (12, 4, "G"), (16, 4, "Am"), (20, 4, "F"), (24, 4, "C"), (28, 2, "G"), (30, 2, "Am"), (32, 4, "F")]
for b, n, ch in plan: groove(b, n, ch)
add(I.crash(), 8, .09, .2, .3)
for i in range(4): tune(8 + 4 * i, I.HOOK[i], 1 if i == 0 else .72)
tune(24, I.HOOK[0], .72); tune(28, [(0, "D5", .5), (.5, "E5", .5), (1, "D5", .5), (1.5, "B4", .5), (2, "C5", 1), (3, "E5", 1)], .72); tune(32, I.HOOK_END, .72)
bell(8, ["C5", "E5", "G5", "C6"], 1.1, .25)
whoosh(12); whoosh(24); whoosh(30); whoosh(36)
for i in range(8): add(I.woodblock(i % 2 == 0), 13 + i / 4, .020, -.2, .1, "fx")       # typing
pop(16, "A4", "C5"); bell(16.5, ["E6", "A6"], 1.1, .125)                                 # add, arrives
pop(19.5, "E5", "A5"); bell(20, ["A5", "C6"], 1., .125)                                  # tick, arrives back
pop(27, "G4", "C5"); bell(27.25, ["E6", "G6"], .9, .125)                                 # rubbish done
pop(31, "A4"); pop(32.5, "C5", "F5"); bell(33.5, ["F5", "A5", "C6", "F6"], .9, .125)     # pay, split, each
# 6 punchline: strip back to the sneaky figure, then lift
for b, n in ((36, "A4"), (36.5, "C5"), (37, "E5"), (37.5, "D5"), (38, "C5"), (38.5, "B4")): add(pizz(n), b, .30, .1, .3)
add(I.bass("A2", .5), 36, .32); add(I.bass("E2", .5), 38, .32)
for b in (36, 37, 38): add(I.woodblock(b % 2 == 0), b, .025, -.4, .2)
for q in (.0, .5, .75): add(I.snare(), 38 + 1 + q * .5 - .0, .05, .1, .2)
groove(39, 1, "F"); groove(40, 2, "F"); bell(39.25, ["C6", "F6"], 1., .125)
tune(39, [(0, "A4", .5), (.5, "C5", .5), (1, "F5", 1), (2, "E5", .5), (2.5, "C5", .5)], .9)
whoosh(42, .8, .09); add(I.crash(), 42, .06, .2, .3)
groove(42, 2, "G"); tune(42, [(0, "D5", .5), (.5, "E5", .5), (1, "G5", .5), (1.5, "B4", .5)], .9)
bell(42, ["G5", "B5", "D6"], .9, .25)
# closing chord on beat 44, rings out
kick(44); add(I.crash(), 44, .09, .2, .4); add(I.bass("C2", 1.9), 44, .36, to="duck")
for i, n in enumerate(["C4", "E4", "G4", "C5", "E5"]): add(pluck(n, 1.9), 44, .17, -.2, .4, late=i * .022)
tune(44, [(0, "C5", 3)], .95); bell(44, ["C6", "G6"], 1.1, .25)
l, r = I.pad(I.PAD["C"], 2.0); bus["duck"][22 * SR:22 * SR + len(l)] += np.stack([l, r], 1) * .1

duck = np.ones(N); shape = 1 - .4 * np.exp(-np.arange(int(.25 * SR)) / SR * 14)
for t in kicks: s = int(t * SR); e = min(N, s + len(shape)); duck[s:e] = np.minimum(duck[s:e], shape[:e - s])
n = int(1.3 * SR); tt = np.arange(n) / SR; wet = np.zeros((N, 2))
for c in (0, 1):
    ir = fft_filter(rng.normal(0, 1, n) * np.exp(-tt * 5), lp(4500, 1)); ir[:int(.012 * SR)] = 0; ir /= np.sqrt((ir ** 2).sum())
    wet[:, c] = np.fft.irfft(np.fft.rfft(bus["send"][:, c], 1 << 21) * np.fft.rfft(ir, 1 << 21), 1 << 21)[:N]
music = bus["dry"] + bus["duck"] * duck[:, None]
mix = music + bus["fx"] * .8 + wet * .4
mix = np.stack([fft_filter(mix[:, c], lambda f: hp(32)(f) * (1 + .25 / (1 + (4000 / np.maximum(f, 1)) ** 2))) for c in (0, 1)], 1)
mix = np.tanh(mix / np.percentile(abs(mix), 99.9) * .95); mix[-int(.35 * SR):] *= np.linspace(1, 0, int(.35 * SR))[:, None] ** 1.5
I.write("music.wav", mix / abs(mix).max() * .84)
db = lambda x: 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9)
for a, b in ((0, 4), (4, 6), (6, 12), (12, 15), (15, 18), (18, 19.5), (19.5, 21), (21, 24)):
    w = slice(int(a * SR), int(b * SR)); print(f"{a:>4}-{b:<4} mix {db(mix[w]):6.1f}  fx vs music {db(bus['fx'][w] * .8) - db(music[w]):6.1f} dB")
