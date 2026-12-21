"""Measures each narration clip: trims silence, records its length and a per-frame
loudness envelope (drives the characters' mouths). Writes src/data/voice.json.

usage: python3 scripts/analyze_voice.py
"""
import json
import wave
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
VOICE = ROOT / "public" / "audio" / "voice"
OUT = ROOT / "src" / "data" / "voice.json"
FPS = 30


def read(path: Path):
    with wave.open(str(path)) as w:
        sr, ch = w.getframerate(), w.getnchannels()
        x = np.frombuffer(w.readframes(w.getnframes()), "<i2").astype(np.float32) / 32768
    if ch > 1:
        x = x.reshape(-1, ch).mean(1)
    return x, sr


def write(path: Path, x: np.ndarray, sr: int):
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes())


data = {}
for f in sorted(VOICE.glob("*.wav")):
    if f.stem.endswith(".trim"):
        continue
    x, sr = read(f)
    hop = sr // FPS
    rms = np.array([np.sqrt(np.mean(x[i : i + hop] ** 2)) for i in range(0, len(x), hop)])
    thr = max(rms.max() * 0.04, 1e-4)
    voiced = np.where(rms > thr)[0]
    if not len(voiced):
        continue
    a = max(0, voiced[0] - 2) * hop
    b = min(len(x), (voiced[-1] + 4) * hop)
    clip = x[a:b]
    trimmed = VOICE / f"{f.stem}.trim.wav"
    write(trimmed, clip, sr)
    env = np.array([np.sqrt(np.mean(clip[i : i + hop] ** 2)) for i in range(0, len(clip), hop)])
    env = np.clip(env / (np.percentile(env, 95) or 1), 0, 1)
    env = np.convolve(env, [0.25, 0.5, 0.25], mode="same")
    data[f.stem] = {"file": f"audio/voice/{f.stem}.trim.wav", "duration": round(len(clip) / sr, 3), "env": [round(float(v), 2) for v in env]}
    print(f"{f.stem:5s} {len(clip) / sr:5.2f}s")

OUT.write_text(json.dumps(data) + "\n")
print(f"wrote {OUT.relative_to(ROOT)} ({len(data)} lines, {sum(v['duration'] for v in data.values()):.1f}s of speech)")
