// Decodes an uploaded MP3 with Remotion's bundled ffmpeg (no system install needed)
// and measures it: loudness, pauses, waveform. Works fully offline.
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import path from 'node:path'

const require = createRequire(import.meta.url)
export const SR = 16000
const FPS = 30

/** Mono 16 kHz float samples of any audio file ffmpeg can read. */
export function decode(file: string): Promise<Float32Array> {
  // remotion-cli.js isn't in the package's "exports", so find it next to package.json
  const cli = path.join(path.dirname(require.resolve('@remotion/cli/package.json')), 'remotion-cli.js')
  return new Promise((resolve, reject) => {
    const p = spawn(process.execPath, [cli, 'ffmpeg', '-v', 'error', '-i', file, '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_s16le', '-f', 'wav', 'pipe:1'])
    const chunks: Buffer[] = []
    let err = ''
    p.stdout.on('data', (c: Buffer) => chunks.push(c))
    p.stderr.on('data', (c: Buffer) => (err += c.toString()))
    p.on('error', reject)
    p.on('close', (code) => {
      const buf = Buffer.concat(chunks)
      // Remotion's ffmpeg has no raw-PCM muxer, so it writes a 16-bit WAV: skip to the "data" chunk.
      const data = buf.indexOf('data', 12, 'latin1')
      const pcm = data < 0 ? Buffer.alloc(0) : buf.subarray(data + 8)
      if (code !== 0 || pcm.length < 2 * SR * 0.2) return reject(new Error(`Could not read the audio file. ${err.trim().split('\n').pop() ?? ''}`.trim()))
      const x = new Float32Array(Math.floor(pcm.length / 2))
      for (let i = 0; i < x.length; i++) x[i] = pcm.readInt16LE(i * 2) / 32768
      resolve(x)
    })
  })
}

function percentile(values: number[], p: number) {
  if (!values.length) return 0
  const s = [...values].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.max(0, Math.round((p / 100) * (s.length - 1))))]
}

export interface Features {
  duration: number
  /** speech starts/ends (seconds) */
  speechStart: number
  speechEnd: number
  /** silent stretches inside the speech, [start, end] seconds, at least 0.12 s long */
  silences: [number, number][]
  /** loudness 0..1 at 30 fps for lip-sync */
  env: number[]
  /** waveform peaks for display */
  peaks: number[]
}

/** Finds speech and pauses using a 10 ms loudness track with an adaptive threshold. */
export function analyse(x: Float32Array): Features {
  const hop = SR / 100
  const db: number[] = []
  for (let i = 0; i + hop <= x.length; i += hop) {
    let s = 0
    for (let j = i; j < i + hop; j++) s += x[j] * x[j]
    db.push(10 * Math.log10(s / hop + 1e-12))
  }
  const floor = percentile(db, 8)
  const peak = percentile(db, 99)
  const thr = Math.min(peak - 8, Math.max(floor + 12, peak - 38))
  const voiced = db.map((v) => v > thr)
  // bridge tiny holes (< 60 ms) inside words
  for (let i = 1; i < voiced.length - 1; i++) {
    if (!voiced[i]) {
      let j = i
      while (j < voiced.length && !voiced[j]) j++
      if (j - i < 6 && i > 0 && j < voiced.length) for (let k = i; k < j; k++) voiced[k] = true
      i = j
    }
  }
  const first = voiced.indexOf(true)
  const last = voiced.lastIndexOf(true)
  const duration = x.length / SR
  const silences: [number, number][] = []
  if (first >= 0) {
    let i = first
    while (i <= last) {
      if (!voiced[i]) {
        let j = i
        while (j <= last && !voiced[j]) j++
        if (j - i >= 12) silences.push([i / 100, j / 100])
        i = j
      } else i++
    }
  }
  // envelope at 30 fps, normalised to the loud part of the speech
  const per = SR / FPS
  const env: number[] = []
  for (let i = 0; i < x.length; i += per) {
    let s = 0
    const end = Math.min(x.length, i + per)
    for (let j = i; j < end; j++) s += x[j] * x[j]
    env.push(Math.sqrt(s / Math.max(1, end - i)))
  }
  const ref = percentile(env.filter((v) => v > 0.005), 92) || 1
  const smooth = env.map((v, i) => (0.25 * (env[i - 1] ?? v) + 0.5 * v + 0.25 * (env[i + 1] ?? v)) / ref)
  const peaks: number[] = []
  const bucket = Math.max(1, Math.floor(x.length / 1200))
  for (let i = 0; i < x.length; i += bucket) {
    let m = 0
    for (let j = i; j < Math.min(x.length, i + bucket); j++) m = Math.max(m, Math.abs(x[j]))
    peaks.push(Math.round(m * 1000) / 1000)
  }
  return {
    duration,
    speechStart: first >= 0 ? first / 100 : 0,
    speechEnd: last >= 0 ? (last + 1) / 100 : duration,
    silences,
    env: smooth.map((v) => Math.round(Math.min(1, v) * 100) / 100),
    peaks,
  }
}
