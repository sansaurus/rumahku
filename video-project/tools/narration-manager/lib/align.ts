// Splits one narration recording into its script lines.
//
// Speechma reads the pasted text in one go. It pauses at commas, at full stops
// and (usually longer) at the blank line between two script lines. We know the
// text, so we know the order of every place where a pause can happen: commas and
// sentence ends inside a line, and the boundaries between lines. The aligner
// matches the pauses it hears to those places in order (like lining up two
// lists), allowing for a voice that speeds up or slows down, for pauses the
// voice skipped, and for extra breaths. The pauses matched to line boundaries
// become the cut points. A boundary with no pause is placed by estimate and
// flagged so it can be checked in the Narration Manager.
import type { Features } from './audio'

export interface AlignLine { id: string; text: string }
export interface AlignedLine { id: string; start: number; end: number; confidence: 'pause' | 'estimated' }

const PRE_ROLL = 0.06 // keep a hair of silence before each line
const TAIL = 0.14 // and let the last syllable ring out

type Kind = 'comma' | 'stop' | 'boundary'
interface Event { kind: Kind; w: number; line: number }

const PAUSE_W: Record<Kind, number> = { comma: 3, stop: 6, boundary: 10 }

/** Walks the script and lists, in order, every place a pause may be heard, with its position in "speaking weight". */
function events(lines: AlignLine[]) {
  const out: Event[] = []
  let w = 0
  lines.forEach((l, li) => {
    const t = l.text.replace(/[*_~]/g, '').trim()
    const re = /(\.\.\.|…|[.!?;:]|,)(?=\s+\S)/g
    let last = 0
    let m: RegExpExecArray | null
    while ((m = re.exec(t))) {
      w += m.index + m[0].length - last
      last = m.index + m[0].length
      const kind: Kind = m[0] === ',' ? 'comma' : 'stop'
      out.push({ kind, w: w + PAUSE_W[kind] / 2, line: li })
      w += PAUSE_W[kind]
    }
    w += t.length - last
    if (li < lines.length - 1) {
      out.push({ kind: 'boundary', w: w + PAUSE_W.boundary / 2, line: li })
      w += PAUSE_W.boundary
    }
  })
  return { list: out, total: w }
}

export function align(f: Features, lines: AlignLine[]): AlignedLine[] {
  const n = lines.length
  const s0 = f.speechStart
  const s1 = f.speechEnd
  if (n === 1) return [{ id: lines[0].id, start: round(Math.max(0, s0 - PRE_ROLL)), end: round(Math.min(f.duration, s1 + TAIL)), confidence: 'pause' }]

  const { list: ev, total } = events(lines)
  const L = Math.max(0.5, s1 - s0)
  const at = (w: number) => s0 + (L * w) / total // expected time of a weight position
  const E = ev.length
  const exp = ev.map((e) => at(e.w))

  const sil = f.silences.filter(([a, b]) => a > s0 + 0.05 && b < s1 - 0.05)
  const S = sil.length
  const centre = sil.map(([a, b]) => (a + b) / 2)
  const dur = sil.map(([a, b]) => b - a)
  const med = Math.max(0.15, [...dur].sort((a, b) => a - b)[Math.floor(S / 2)] ?? 0.3)
  const longest = Math.max(med, ...dur)

  // --- costs -------------------------------------------------------------
  const SKIP: Record<Kind, number> = { comma: 0.9, stop: 2.2, boundary: 7 }
  /** a pause we hear that matches nothing in the text (a breath, a stumble) */
  const extra = (j: number) => 0.6 + 2.5 * Math.min(2, dur[j] / med)
  /** how well pause j fits event i, given how far the voice has drifted since the last match */
  const fit = (i: number, j: number, driftChange: number, span: number) => {
    const sigma = 0.25 + 0.07 * span
    const z = driftChange / sigma
    const r = dur[j] / med
    const k = ev[i].kind
    let c = 0.5 * z * z
    if (k === 'boundary') c += 2.2 * Math.max(0, 1.3 - r) - 2.5 * Math.min(1, dur[j] / longest)
    else if (k === 'stop') c += 0.6 * Math.max(0, 0.7 - r) + 0.5 * Math.max(0, r - 2.2)
    else c += 0.9 * Math.max(0, r - 1.6)
    return c
  }
  const skipEvents = (from: number, to: number) => {
    let c = 0
    for (let i = from; i < to; i++) c += SKIP[ev[i].kind]
    return c
  }
  const skipSil = (from: number, to: number) => {
    let c = 0
    for (let j = from; j < to; j++) c += extra(j)
    return c
  }

  // --- dynamic programming over matched (event, pause) pairs ----------------
  // node -1 is the start of speech (event -1, pause -1, drift 0)
  const MAX_EV_SKIP = 8
  const MAX_SIL_SKIP = 14
  const best = Array.from({ length: E }, () => new Float64Array(S).fill(Infinity))
  const back = Array.from({ length: E }, () => new Int32Array(S * 2).fill(-2))
  const drift = (i: number, j: number) => centre[j] - exp[i]
  for (let i = 0; i < E; i++) {
    for (let j = 0; j < S; j++) {
      const d = drift(i, j)
      // from the start
      if (i <= MAX_EV_SKIP && j <= MAX_SIL_SKIP) {
        const c = skipEvents(0, i) + skipSil(0, j) + fit(i, j, d, exp[i] - s0)
        if (c < best[i][j]) { best[i][j] = c; back[i][j * 2] = -1; back[i][j * 2 + 1] = -1 }
      }
      for (let pi = Math.max(0, i - MAX_EV_SKIP); pi < i; pi++) {
        for (let pj = Math.max(0, j - MAX_SIL_SKIP); pj < j; pj++) {
          const prev = best[pi][pj]
          if (prev === Infinity) continue
          const c = prev + skipEvents(pi + 1, i) + skipSil(pj + 1, j) + fit(i, j, d - drift(pi, pj), exp[i] - exp[pi])
          if (c < best[i][j]) { best[i][j] = c; back[i][j * 2] = pi; back[i][j * 2 + 1] = pj }
        }
      }
    }
  }
  // finish at the end of speech (drift 0 there by construction)
  let endCost = skipEvents(0, E) + skipSil(0, S)
  let endI = -1
  let endJ = -1
  for (let i = 0; i < E; i++) {
    for (let j = 0; j < S; j++) {
      if (best[i][j] === Infinity) continue
      const span = s1 - exp[i]
      const z = -drift(i, j) / (0.25 + 0.07 * span)
      const c = best[i][j] + skipEvents(i + 1, E) + skipSil(j + 1, S) + 0.5 * z * z
      if (c < endCost) { endCost = c; endI = i; endJ = j }
    }
  }
  const match = new Map<number, number>() // event → pause
  for (let i = endI, j = endJ; i >= 0; ) {
    match.set(i, j)
    const pi = back[i][j * 2]
    const pj = back[i][j * 2 + 1]
    i = pi
    j = pj
  }

  // --- cut points at line boundaries --------------------------------------
  // drift known at matched events; interpolate it for unmatched boundaries
  const anchors: [number, number][] = [[s0, 0]]
  for (let i = 0; i < E; i++) if (match.has(i)) anchors.push([exp[i], drift(i, match.get(i)!)])
  anchors.push([s1, 0])
  const driftAt = (t: number) => {
    for (let k = 1; k < anchors.length; k++) {
      const [ta, da] = anchors[k - 1]
      const [tb, db] = anchors[k]
      if (t <= tb) return tb === ta ? db : da + ((db - da) * (t - ta)) / (tb - ta)
    }
    return 0
  }
  type Cut = { s: number; e: number; virtual: boolean }
  const cuts: Cut[] = []
  ev.forEach((e, i) => {
    if (e.kind !== 'boundary') return
    const j = match.get(i)
    if (j !== undefined) cuts.push({ s: sil[j][0], e: sil[j][1], virtual: false })
    else {
      const t = exp[i] + driftAt(exp[i])
      cuts.push({ s: t, e: t, virtual: true })
    }
  })

  return lines.map((l, i) => {
    const startCut = i === 0 ? null : cuts[i - 1]
    const endCut = i === n - 1 ? null : cuts[i]
    const start = startCut ? startCut.e - (startCut.virtual ? 0 : PRE_ROLL) : s0 - PRE_ROLL
    const end = endCut ? (endCut.virtual ? endCut.s : Math.min(endCut.s + TAIL, endCut.e)) : s1 + TAIL
    const conf = startCut?.virtual || endCut?.virtual ? 'estimated' : 'pause'
    return { id: l.id, start: round(Math.max(0, start)), end: round(Math.min(f.duration, Math.max(end, start + 0.2))), confidence: conf }
  })
}

const round = (v: number) => Math.round(v * 1000) / 1000
