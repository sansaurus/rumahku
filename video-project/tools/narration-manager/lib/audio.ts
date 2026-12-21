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

export interface Dip {
  /** centre of the dip (s) */
  t: number
  /** quiet stretch around it (s); s === e for a dip that never goes quiet */
  s: number
  e: number
  /** how far the level drops below the speech on either side (dB) */
  depth: number
}

export interface Features {
  duration: number
  /** speech starts/ends (seconds) */
  speechStart: number
  speechEnd: number
  /** quiet stretches inside the speech, [start, end] seconds, at least 50 ms long */
  silences: [number, number][]
  /** every place the level dips between words: candidate cut points */
  dips: Dip[]
  /** syllable beats (s): loudness peaks, roughly one per syllable */
  nuclei: number[]
  /** loudness 0..1 at 30 fps for lip-sync */
  env: number[]
  /** waveform peaks for display */
  peaks: number[]
}

export function analyse(x: Float32Array): Features {
  const hop = SR / 100
  const pow: number[] = []
  for (let i = 0; i + hop <= x.length; i += hop) {
    let s = 0
    for (let j = i; j < i + hop; j++) s += x[j] * x[j]
    pow.push(s / hop)
  }
  const smoothDb = (w: number) => pow.map((_, i) => {
    let s = 0
    let n = 0
    for (let k = i - (w >> 1); k <= i + (w >> 1); k++) if (k >= 0 && k < pow.length) { s += pow[k]; n++ }
    return 10 * Math.log10(s / n + 1e-12)
  })
  const db = smoothDb(3) // 30 ms
  const slow = smoothDb(5) // 50 ms, for syllable beats
  const H = db.length
  // Levels are taken relative to the loud part of the speech, so files with
  // no real silence (Speechma joins sentences tightly) are measured correctly.
  const peak = percentile(db, 99)
  const quiet = peak - 30
  const speech = peak - 35
  const first = db.findIndex((v) => v > speech)
  let last = H - 1
  while (last > 0 && db[last] <= speech) last--
  const duration = x.length / SR

  const silences: [number, number][] = []
  const dips: Dip[] = []
  if (first >= 0) {
    for (let i = first; i <= last; ) {
      if (db[i] < quiet) {
        let j = i
        while (j <= last && db[j] < quiet) j++
        if (j - i >= 5) silences.push([i / 100, j / 100])
        i = j
      } else i++
    }
    const maxIn = (a: number, b: number) => { let m = -Infinity; for (let k = Math.max(0, a); k <= Math.min(H - 1, b); k++) m = Math.max(m, db[k]); return m }
    // every quiet stretch is a candidate; its depth is measured against the speech just outside it
    for (const [a, b] of silences) {
      const i0 = Math.round(a * 100)
      const i1 = Math.round(b * 100)
      let lo = Infinity
      for (let k = i0; k < i1; k++) lo = Math.min(lo, db[k])
      dips.push({ t: (a + b) / 2, s: a, e: b, depth: Math.min(maxIn(i0 - 25, i0), maxIn(i1, i1 + 25)) - lo })
    }
    // and every dip between words that doesn't go quiet
    for (let i = first + 3; i <= last - 3; i++) {
      if (db[i] < quiet) continue
      let isMin = true
      for (let k = i - 6; k <= i + 6 && isMin; k++) if (k !== i && k >= 0 && k < H && (db[k] < db[i] || (db[k] === db[i] && k < i))) isMin = false
      if (!isMin) continue
      const depth = Math.min(maxIn(i - 25, i), maxIn(i, i + 25)) - db[i]
      if (depth >= 6) dips.push({ t: i / 100, s: i / 100, e: i / 100, depth })
    }
    dips.sort((p, q) => p.t - q.t)
  }

  // syllable beats: prominent loudness peaks, at least 80 ms apart
  const nuclei: number[] = []
  if (first >= 0) {
    for (let i = first + 1; i < last; i++) {
      if (!(slow[i] >= slow[i - 1] && slow[i] > slow[i + 1] && slow[i] > peak - 22)) continue
      let lm = slow[i]
      for (let k = i - 1; k >= Math.max(0, i - 25) && slow[k] <= slow[i]; k--) lm = Math.min(lm, slow[k])
      let rm = slow[i]
      for (let k = i + 1; k <= Math.min(H - 1, i + 25) && slow[k] <= slow[i]; k++) rm = Math.min(rm, slow[k])
      if (slow[i] - Math.max(lm, rm) < 3) continue
      const prev = nuclei[nuclei.length - 1]
      if (prev !== undefined && i - prev * 100 < 8) {
        if (slow[i] > slow[Math.round(prev * 100)]) nuclei[nuclei.length - 1] = i / 100
      } else nuclei.push(i / 100)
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
    speechEnd: first >= 0 ? (last + 1) / 100 : duration,
    silences,
    dips,
    nuclei,
    env: smooth.map((v) => Math.round(Math.min(1, v) * 100) / 100),
    peaks,
  }
}
