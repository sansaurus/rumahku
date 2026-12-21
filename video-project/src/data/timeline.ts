// Builds frame-accurate timing for every scene and line from the script and
// the measured voice files. Everything else reads timing from here.
import voiceData from './voice.json'
import { GAP_SECONDS, SCENES, type Line, type SceneDef } from './script'

export const FPS = 30
export const WIDTH = 1080
export const HEIGHT = 1920

interface VoiceEntry { duration: number; env: number[]; file: string }
const voice = voiceData as unknown as Record<string, VoiceEntry>

const sec = (s: number) => Math.round(s * FPS)

/** Spoken length of a line in seconds (measured, or estimated from words). */
export function lineSeconds(line: Line): number {
  const v = voice[line.id]
  if (v) return v.duration
  const words = line.say.split(/\s+/).filter(Boolean).length
  return 0.45 + words / 2.35
}

export interface TimedLine extends Line {
  /** absolute start frame in the video */
  from: number
  /** start frame relative to its scene */
  local: number
  frames: number
  hasVoice: boolean
  voiceFile?: string
  env?: number[]
}

export interface TimedScene extends Omit<SceneDef, 'lines'> {
  from: number
  frames: number
  lines: TimedLine[]
}

function build(): TimedScene[] {
  let cursor = 0
  return SCENES.map((scene) => {
    const from = cursor
    let local = sec(scene.padStart)
    const lines: TimedLine[] = scene.lines.map((line, i) => {
      const frames = sec(lineSeconds(line))
      const v = voice[line.id]
      const t: TimedLine = { ...line, from: from + local, local, frames, hasVoice: !!v, voiceFile: v?.file, env: v?.env }
      local += frames + (i < scene.lines.length - 1 ? sec(GAP_SECONDS) : 0)
      return t
    })
    const frames = local + sec(scene.padEnd)
    cursor += frames
    return { ...scene, from, frames, lines }
  })
}

export const TIMELINE = build()
export const TOTAL_FRAMES = TIMELINE.reduce((n, s) => n + s.frames, 0)
export const ALL_LINES = TIMELINE.flatMap((s) => s.lines)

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
