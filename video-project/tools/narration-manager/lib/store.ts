// Reads and writes the narration files on disk. Used by the Narration Manager UI and the CLI.
import { spawnSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { GAP_SECONDS, NARRATOR, SCENES, SPEAKER_LABEL, spoken, type SceneId } from '../../../src/data/script'
import { buildTimeline, isVoicedLine, lineAudio } from '../../../src/data/timeline'
import type { NarrationData, NarrationSettings, SlotId } from '../../../src/narration/types'
import { align } from './align'
import { analyse, decode } from './audio'

const require = createRequire(import.meta.url)

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
export const PUBLIC = path.join(ROOT, 'public')
const AUDIO_DIR = path.join(PUBLIC, 'audio/narration')
const DATA = path.join(ROOT, 'src/data/narration.json')
const SETTINGS = path.join(ROOT, 'src/data/narration-settings.json')

export const SLOTS: SlotId[] = ['intro', 'problem', 'appIntro', 'demo', 'conclusion', 'all']
export const ACCEPTED = ['.mp3', '.wav', '.m4a', '.ogg', '.aac']

export function readData(): NarrationData {
  return JSON.parse(fs.readFileSync(DATA, 'utf8'))
}
export function readSettings(): NarrationSettings {
  return JSON.parse(fs.readFileSync(SETTINGS, 'utf8'))
}
function writeJson(file: string, value: unknown) {
  const tmp = `${file}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2) + '\n')
  fs.renameSync(tmp, file)
}
export const writeData = (d: NarrationData) => writeJson(DATA, d)
export const writeSettings = (s: NarrationSettings) => writeJson(SETTINGS, s)

/** Lines that a slot's recording must contain, in order. */
export function slotLines(slot: SlotId, settings = readSettings()) {
  const scenes = slot === 'all' ? SCENES : SCENES.filter((s) => s.id === slot)
  return scenes.flatMap((s) => s.lines).filter((l) => isVoicedLine(l, settings))
}

/** Text to paste into Speechma for a slot: one paragraph per line, marks removed. */
export function speechmaText(slot: SlotId, settings = readSettings()) {
  const scenes = slot === 'all' ? SCENES : SCENES.filter((s) => s.id === slot)
  return scenes
    .map((s) => s.lines.filter((l) => isVoicedLine(l, settings)).map((l) => spoken(l.text)).join('\n\n'))
    .filter(Boolean)
    .join('\n\n')
}

/** Saves an uploaded recording into a slot, analyses it and splits it into lines. */
export async function importRecording(slot: SlotId, bytes: Buffer, originalName: string) {
  if (!SLOTS.includes(slot)) throw new Error(`Unknown slot "${slot}". Use one of: ${SLOTS.join(', ')}`)
  const ext = path.extname(originalName).toLowerCase() || '.mp3'
  if (!ACCEPTED.includes(ext)) throw new Error(`Please upload an MP3 (got ${ext}).`)
  if (bytes.length < 1000) throw new Error('That file is empty.')
  fs.mkdirSync(AUDIO_DIR, { recursive: true })
  const hash = crypto.createHash('sha1').update(bytes).digest('hex').slice(0, 8)
  const name = `${slot}-${hash}${ext}`
  const dest = path.join(AUDIO_DIR, name)
  fs.writeFileSync(dest, bytes)
  try {
    const result = await analyseSlot(slot, dest, originalName)
    // remove the file this one replaced
    const data = readData()
    for (const f of fs.readdirSync(AUDIO_DIR)) if (f.startsWith(`${slot}-`) && f !== name) fs.rmSync(path.join(AUDIO_DIR, f))
    return { data, result }
  } catch (e) {
    fs.rmSync(dest, { force: true })
    throw e
  }
}

async function analyseSlot(slot: SlotId, file: string, originalName: string, uploadedAt = new Date().toISOString()) {
  const settings = readSettings()
  const lines = slotLines(slot, settings)
  if (!lines.length) throw new Error('This scene has no narrator lines with the current settings.')
  const feats = analyse(await decode(file))
  if (feats.speechEnd - feats.speechStart < 0.5) throw new Error('No speech found in this file.')
  const aligned = align(feats, lines.map((l) => ({ id: l.id, text: l.text })))
  const data = readData()
  // drop old line slices that came from this slot
  for (const [id, s] of Object.entries(data.lines)) if (s.slot === slot) delete data.lines[id]
  data.files[slot] = {
    file: path.relative(PUBLIC, file).split(path.sep).join('/'),
    originalName,
    uploadedAt,
    duration: Math.round(feats.duration * 1000) / 1000,
    env: feats.env,
    silences: feats.silences,
    beats: feats.nuclei.map((t) => Math.round(t * 100) / 100),
    peaks: feats.peaks,
    lineIds: lines.map((l) => l.id),
  }
  for (const a of aligned) {
    // a scene recording always wins over the whole-script recording for its lines
    const current = data.lines[a.id]
    if (slot === 'all' && current && current.slot !== 'all' && data.files[current.slot]) continue
    data.lines[a.id] = { slot, start: a.start, end: a.end, confidence: a.confidence }
  }
  writeData(data)
  return { slot, lines: aligned, speech: [feats.speechStart, feats.speechEnd], pauses: feats.silences.length }
}

/**
 * One MP3 that holds several scenes in a row (e.g. demo + conclusion): finds the
 * breaks between the scenes, cuts it into one MP3 per scene, and imports each.
 */
export async function importCombined(slots: SlotId[], bytes: Buffer, originalName: string) {
  const order = SCENES.map((s) => s.id as SlotId)
  if (slots.length < 2 || slots.some((s) => !order.includes(s))) throw new Error(`Choose two or more scenes from: ${order.join(', ')}`)
  const idx = slots.map((s) => order.indexOf(s))
  if (idx.some((v, i) => i > 0 && v !== idx[i - 1] + 1)) throw new Error('The scenes in one MP3 must follow each other in the script, e.g. demo+conclusion.')
  const ext = path.extname(originalName).toLowerCase() || '.mp3'
  if (!ACCEPTED.includes(ext)) throw new Error(`Please upload an MP3 (got ${ext}).`)
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'narration-'))
  try {
    const src = path.join(tmp, `combined${ext}`)
    fs.writeFileSync(src, bytes)
    const feats = analyse(await decode(src))
    const settings = readSettings()
    const groups = slots.map((s) => slotLines(s, settings))
    const aligned = align(feats, groups.flat().map((l) => ({ id: l.id, text: l.text })))
    // cut half-way between the last line of a scene and the first line of the next
    const cuts = [0]
    let k = 0
    for (let g = 0; g < groups.length - 1; g++) {
      k += groups[g].length
      cuts.push((aligned[k - 1].end + aligned[k].start) / 2)
    }
    cuts.push(feats.duration)
    const cli = path.join(path.dirname(require.resolve('@remotion/cli/package.json')), 'remotion-cli.js')
    const base = path.basename(originalName, path.extname(originalName))
    const results = []
    for (let g = 0; g < slots.length; g++) {
      const out = path.join(tmp, `${slots[g]}.mp3`)
      const r = spawnSync(process.execPath, [cli, 'ffmpeg', '-v', 'error', '-y', '-i', src, '-ss', cuts[g].toFixed(3), '-to', cuts[g + 1].toFixed(3), '-c:a', 'libmp3lame', '-b:a', '192k', out])
      if (r.status !== 0) throw new Error(`Could not cut the ${slots[g]} part: ${r.stderr.toString().trim().split('\n').pop()}`)
      const { result } = await importRecording(slots[g], fs.readFileSync(out), `${base} (${slots[g]} part).mp3`)
      results.push({ ...result, from: cuts[g], to: cuts[g + 1] })
    }
    return results
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true })
  }
}

/** Re-runs the split for a slot (after changing which lines are voiced). */
export async function reanalyse(slot: SlotId) {
  const data = readData()
  const f = data.files[slot]
  if (!f) throw new Error('Nothing uploaded for this slot yet.')
  return analyseSlot(slot, path.join(PUBLIC, f.file), f.originalName, f.uploadedAt)
}

/** Removes a slot's recording; lines fall back to the whole-script file or to text-only timing. */
export async function removeRecording(slot: SlotId) {
  const data = readData()
  const f = data.files[slot]
  if (f) fs.rmSync(path.join(PUBLIC, f.file), { force: true })
  delete data.files[slot]
  for (const [id, s] of Object.entries(data.lines)) if (s.slot === slot) delete data.lines[id]
  writeData(data)
  if (slot !== 'all' && data.files.all) await reanalyse('all')
}

/** Everything the manager page shows. */
export function state() {
  const data = readData()
  const settings = readSettings()
  const timeline = buildTimeline(data, settings)
  const scenes = SCENES.map((s) => {
    const t = timeline.find((x) => x.id === s.id)!
    return {
      id: s.id,
      title: s.title,
      padStart: s.padStart,
      padEnd: s.padEnd,
      gap: GAP_SECONDS,
      start: t.from / 30,
      seconds: t.frames / 30,
      speechmaText: speechmaText(s.id as SceneId, settings),
      lines: s.lines.map((l) => {
        const tl = t.lines.find((x) => x.id === l.id)!
        const a = lineAudio(l, data, settings)
        return {
          id: l.id,
          speaker: SPEAKER_LABEL[l.speaker],
          text: spoken(l.text),
          voiced: isVoicedLine(l, settings),
          slice: data.lines[l.id] ?? null,
          audio: a ? { src: a.src, start: a.start, end: a.end } : null,
          at: tl.from / 30,
          seconds: tl.frames / 30,
        }
      }),
    }
  })
  return {
    narrator: NARRATOR,
    slots: SLOTS,
    allText: speechmaText('all', settings),
    files: data.files,
    settings,
    scenes,
    totalSeconds: timeline.reduce((n, s) => n + s.frames, 0) / 30,
  }
}
