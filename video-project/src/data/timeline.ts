// Builds frame-accurate timing for every scene, line and subtitle chunk from the
// script and the uploaded narration (Speechma MP3s). Everything else reads timing
// from here. No external TTS service is involved.
import narrationData from './narration.json'
import settingsData from './narration-settings.json'
import { GAP_SECONDS, SCENES, spoken, type Line, type SceneDef, type SceneId } from './script'
import { syllableTime, textSyllables } from '../narration/syllables'
import type { NarrationData, NarrationSettings } from '../narration/types'

export const FPS = 30
export const WIDTH = 1080
export const HEIGHT = 1920

/** Narration never starts or ends closer than this to a scene transition (seconds). */
export const TRANSITION_CLEARANCE = 0.55

const narration = narrationData as unknown as NarrationData
const settings = settingsData as unknown as NarrationSettings

const sec = (s: number) => Math.round(s * FPS)

/** Is this line meant to be spoken by the narrator voice? */
export function isVoicedLine(line: Line, s: NarrationSettings = settings): boolean {
  return line.speaker === 'ayah' || s.otherCharacters === 'voiced'
}

/** Rough spoken length when no audio exists yet. */
export function estimateSeconds(line: Line): number {
  const words = spoken(line.text).split(/\s+/).filter(Boolean).length
  return 0.45 + words / 2.35
}

export interface AudioSlice {
  src: string
  /** seconds into the file */
  start: number
  end: number
}

export interface Chunk {
  text: string
  /** frames from the line start */
  from: number
  frames: number
}

export interface TimedLine extends Line {
  /** absolute start frame in the video */
  from: number
  /** start frame relative to its scene */
  local: number
  frames: number
  audio?: AudioSlice
  /** mouth openness per frame of the line (from the audio), if any */
  env?: number[]
  /** subtitle pieces, shown one after another */
  chunks: Chunk[]
}

export interface TimedScene extends Omit<SceneDef, 'lines'> {
  from: number
  frames: number
  lines: TimedLine[]
}

/** Where a line's audio lives, after your trim adjustments. */
export function lineAudio(line: Line, n: NarrationData = narration, s: NarrationSettings = settings): (AudioSlice & { env: number[]; silences: [number, number][]; beats: number[]; words?: number[] }) | undefined {
  if (!isVoicedLine(line, s)) return undefined
  const slice = n.lines[line.id]
  const file = slice && n.files[slice.slot]
  if (!slice || !file) return undefined
  const t = s.lines[line.id] ?? {}
  const start = Math.max(0, slice.start + (t.trimStart ?? 0))
  const end = Math.min(file.duration, slice.end + (t.trimEnd ?? 0))
  if (end - start < 0.15) return undefined
  const f0 = Math.floor(start * FPS)
  return { src: file.file, start, end, env: file.env.slice(f0, f0 + Math.ceil((end - start) * FPS) + 1), silences: file.silences.filter(([a, b]) => a > start && b < end), beats: (file.beats ?? []).filter((t) => t > start && t < end).map((t) => t - start), words: slice.words?.map((t) => t - start) }
}

const MAX_CHUNK = 44

/** Splits subtitle text into readable pieces at sentence ends, then commas, then spaces. */
export function splitChunks(text: string): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const chunks: string[] = []
  let cur: string[] = []
  const len = (ws: string[]) => spoken(ws.join(' ')).length
  for (let i = 0; i < words.length; i++) {
    cur.push(words[i])
    const w = spoken(words[i])
    const sentenceEnd = /[.!?]$/.test(w) && !/\.\.\.$/.test(w)
    const soft = /[,…]$|\.\.\.$/.test(w)
    const rest = spoken(words.slice(i + 1).join(' ')).length
    if (i === words.length - 1) break
    if ((sentenceEnd && len(cur) >= 14 && rest >= 10) || (soft && len(cur) >= 26 && rest >= 12)) {
      chunks.push(cur.join(' '))
      cur = []
    } else if (len(cur) + spoken(words[i + 1]).length + 1 > MAX_CHUNK) {
      // full: break here, but don't leave a lonely word for the last chunk;
      // hand it the last word of this one instead
      const keep = rest < 14 && cur.length > 1 && len(cur.slice(0, -1)) >= 14 ? cur.length - 1 : cur.length
      chunks.push(cur.slice(0, keep).join(' '))
      cur = cur.slice(keep)
    }
  }
  if (cur.length) chunks.push(cur.join(' '))
  return chunks
}

/** Times each chunk by its share of characters, snapped to real pauses in the audio when close. */
export function timeChunks(text: string, frames: number, pauses: number[], beats: number[] = [], words?: number[]): Chunk[] {
  const parts = splitChunks(text)
  const nWords = text.split(/\s+/).filter(Boolean).length
  const known = words && words.length === nWords ? words : undefined
  let w = 0
  const syl = parts.map((p) => textSyllables(spoken(p)))
  const K = syl.reduce((a, b) => a + b, 0)
  const dur = frames / FPS
  const bounds = [0]
  let k = 0
  for (let i = 0; i < parts.length - 1; i++) {
    k += syl[i]
    w += parts[i].split(/\s+/).filter(Boolean).length
    let b: number
    if (known) {
      // word timings checked against the recording: switch just before the next phrase's first word
      b = (known[w] - 0.04) * FPS
    } else {
      // where the voice reaches this syllable: follows the beats heard in the recording
      b = syllableTime(k, K, beats, 0, dur) * FPS
      // a real pause close by is where the phrase actually ends
      const near = pauses.map((p) => p * FPS).filter((p) => Math.abs(p - b) < 0.35 * FPS).sort((x, y) => Math.abs(x - b) - Math.abs(y - b))[0]
      if (near !== undefined) b = near
    }
    bounds.push(Math.round(Math.min(frames - 12, Math.max(bounds[bounds.length - 1] + 12, b))))
  }
  bounds.push(frames)
  return parts.map((p, i) => ({ text: p, from: bounds[i], frames: Math.max(1, bounds[i + 1] - bounds[i]) }))
}

export function buildTimeline(n: NarrationData = narration, s: NarrationSettings = settings): TimedScene[] {
  let cursor = 0
  return SCENES.map((scene, si) => {
    const from = cursor
    const st = s.scenes[scene.id as SceneId] ?? {}
    const first = si === 0
    const last = si === SCENES.length - 1
    const padStart = Math.max(st.padStart ?? scene.padStart, first ? 0.3 : TRANSITION_CLEARANCE)
    const padEnd = Math.max(st.padEnd ?? scene.padEnd, last ? 1.5 : TRANSITION_CLEARANCE)
    const gap = Math.max(0, st.gap ?? GAP_SECONDS)
    let local = sec(padStart)
    const lines: TimedLine[] = scene.lines.map((line, i) => {
      local += sec(Math.max(0, s.lines[line.id]?.hold ?? 0))
      const a = lineAudio(line, n, s)
      const frames = Math.max(sec(0.6), a ? Math.ceil((a.end - a.start) * FPS) : sec(estimateSeconds(line)))
      const pauses = a ? a.silences.map(([x, y]) => (x + y) / 2 - a.start) : []
      const t: TimedLine = { ...line, from: from + local, local, frames, audio: a && { src: a.src, start: a.start, end: a.end }, env: a?.env, chunks: timeChunks(line.text, frames, pauses, a?.beats ?? [], a?.words) }
      local += frames + (i < scene.lines.length - 1 ? sec(gap) : 0)
      return t
    })
    const frames = local + sec(padEnd)
    cursor += frames
    return { ...scene, from, frames, lines }
  })
}

export const TIMELINE = buildTimeline()
export const TOTAL_FRAMES = TIMELINE.reduce((n, s) => n + s.frames, 0)
export const ALL_LINES = TIMELINE.flatMap((s) => s.lines)
export const HAS_NARRATION = ALL_LINES.some((l) => l.audio)

export function sceneTiming(id: TimedScene['id']): TimedScene {
  const s = TIMELINE.find((x) => x.id === id)
  if (!s) throw new Error(`unknown scene ${id}`)
  return s
}

/** Lines of a scene keyed by id, for choreography: L.p3.local, L.p3.frames. */
export function sceneLines(id: TimedScene['id']): Record<string, TimedLine> {
  return Object.fromEntries(sceneTiming(id).lines.map((l) => [l.id, l]))
}

/** Mouth openness 0..1 for whoever is speaking at an absolute frame. */
export function speakingAt(frame: number): { line: TimedLine; amount: number } | null {
  for (const l of ALL_LINES) {
    if (frame >= l.from && frame < l.from + l.frames) {
      const i = frame - l.from
      let amount: number
      if (l.env && l.env.length) amount = l.env[Math.min(i, l.env.length - 1)] ?? 0
      else amount = 0.35 + 0.35 * Math.abs(Math.sin(i * 0.9)) * (i % 11 < 9 ? 1 : 0.2)
      return { line: l, amount }
    }
  }
  return null
}
