// Splits one narration recording into its script lines.
//
// Speechma reads the pasted text in one go and often joins lines with hardly
// any pause, so the split can't rely on silences alone. Two things are used:
//
// 1. A syllable clock. Malay is spelled almost exactly as it is spoken, so the
//    script tells us how many syllables come before each line break. The
//    recording's loudness beats (about one per syllable) tell us when each
//    syllable was spoken. Together they give the expected time of every line
//    break, following the voice as it speeds up or slows down.
// 2. The dips between words. Every place the level drops is a possible cut.
//    Line breaks (and full stops, commas) are matched in order to the dips
//    near their expected times, preferring deep dips and real pauses.
//
// A line break that lands on a clear pause is marked 'pause'; one placed on a
// shallow dip is marked 'estimated' so it can be checked in the Narration Manager.
import { syllables, syllableTime } from '../../../src/narration/syllables'
import type { Dip, Features } from './audio'

export { syllables }

export interface AlignLine { id: string; text: string }
export interface AlignedLine { id: string; start: number; end: number; confidence: 'pause' | 'estimated' }

const PRE_ROLL = 0.06 // keep a hair of silence before each line, when there is some
const TAIL = 0.14 // and let the last syllable ring out

type Kind = 'comma' | 'stop' | 'boundary'
interface Event { kind: Kind; syl: number }

/** Every place in the script where the voice may pause, with the syllable count before it. */
function events(lines: AlignLine[]) {
  const out: Event[] = []
  let syl = 0
  lines.forEach((l, li) => {
    const t = l.text.replace(/[*_~]/g, '').trim()
    const tokens = t.split(/\s+/)
    tokens.forEach((tok, ti) => {
      const word = tok.replace(/[^A-Za-z0-9']/g, '')
      if (word) syl += syllables(word)
      if (ti < tokens.length - 1) {
        if (/(\.\.\.|…|[.!?;:])$/.test(tok)) out.push({ kind: 'stop', syl })
        else if (/,$/.test(tok)) out.push({ kind: 'comma', syl })
      }
    })
    if (li < lines.length - 1) out.push({ kind: 'boundary', syl })
  })
  return { list: out, total: syl }
}

export function align(f: Features, lines: AlignLine[]): AlignedLine[] {
  const n = lines.length
  const s0 = f.speechStart
  const s1 = f.speechEnd
  if (n === 1) return [{ id: lines[0].id, start: round(Math.max(0, s0 - PRE_ROLL)), end: round(Math.min(f.duration, s1 + TAIL)), confidence: 'pause' }]

  const { list: ev, total: K } = events(lines)
  const E = ev.length

  // --- syllable clock: expected time of the gap after text syllable k ------
  const clock = (k: number) => syllableTime(k, K, f.nuclei, s0, s1)
  const exp = ev.map((e) => clock(e.syl))

  // --- candidate cuts ----------------------------------------------------------
  const cand: Dip[] = f.dips.filter((d) => d.t > s0 + 0.08 && d.t < s1 - 0.08)
  const S = cand.length
  const strength = cand.map((d) => Math.min(1, d.depth / 30) + Math.min(1, (d.e - d.s) / 0.25))
  const clear = (j: number) => cand[j].e - cand[j].s >= 0.08 || cand[j].depth >= 22

  const SKIP: Record<Kind, number> = { comma: 0.35, stop: 1.0, boundary: 3.5 }
  const REWARD: Record<Kind, number> = { comma: 0.5, stop: 1.2, boundary: 2.2 }
  const extra = (j: number) => 0.15 + 1.4 * Math.max(0, strength[j] - 0.55)
  const fit = (i: number, j: number, driftChange: number, span: number) => {
    const z = driftChange / (0.12 + 0.05 * Math.abs(span))
    return 0.5 * z * z - REWARD[ev[i].kind] * strength[j]
  }
  const skipEv = (a: number, b: number) => { let c = 0; for (let i = a; i < b; i++) c += SKIP[ev[i].kind]; return c }
  const skipC = (a: number, b: number) => { let c = 0; for (let j = a; j < b; j++) c += extra(j); return c }

  // --- dynamic programming over matched (event, dip) pairs -----------------
  const MAX_EV = 6
  const MAX_C = 18
  const drift = (i: number, j: number) => cand[j].t - exp[i]
  const best = Array.from({ length: E }, () => new Float64Array(S).fill(Infinity))
  const back = Array.from({ length: E }, () => new Int32Array(S * 2).fill(-2))
  for (let i = 0; i < E; i++) {
    for (let j = 0; j < S; j++) {
      const d = drift(i, j)
      if (Math.abs(d) > 2.5) continue
      if (i <= MAX_EV && j <= MAX_C) {
        const c = skipEv(0, i) + skipC(0, j) + fit(i, j, d, exp[i] - s0)
        if (c < best[i][j]) { best[i][j] = c; back[i][j * 2] = -1; back[i][j * 2 + 1] = -1 }
      }
      for (let pi = Math.max(0, i - MAX_EV); pi < i; pi++) {
        for (let pj = Math.max(0, j - MAX_C); pj < j; pj++) {
          const prev = best[pi][pj]
          if (prev === Infinity) continue
          const c = prev + skipEv(pi + 1, i) + skipC(pj + 1, j) + fit(i, j, d - drift(pi, pj), exp[i] - exp[pi])
          if (c < best[i][j]) { best[i][j] = c; back[i][j * 2] = pi; back[i][j * 2 + 1] = pj }
        }
      }
    }
  }
  let endCost = skipEv(0, E) + skipC(0, S)
  let endI = -1
  let endJ = -1
  for (let i = 0; i < E; i++) {
    for (let j = 0; j < S; j++) {
      if (best[i][j] === Infinity) continue
      const z = -drift(i, j) / (0.12 + 0.05 * (s1 - exp[i]))
      const c = best[i][j] + skipEv(i + 1, E) + skipC(j + 1, S) + 0.5 * z * z
      if (c < endCost) { endCost = c; endI = i; endJ = j }
    }
  }
  const match = new Map<number, number>()
  for (let i = endI, j = endJ; i >= 0; ) {
    match.set(i, j)
    const pi = back[i][j * 2]
    const pj = back[i][j * 2 + 1]
    i = pi
    j = pj
  }

  // --- line breaks -----------------------------------------------------------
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
  type Cut = { s: number; e: number; t: number; clear: boolean }
  const cuts: Cut[] = []
  ev.forEach((e, i) => {
    if (e.kind !== 'boundary') return
    const j = match.get(i)
    if (j !== undefined) cuts.push({ s: cand[j].s, e: cand[j].e, t: cand[j].t, clear: clear(j) })
    else {
      const t = exp[i] + driftAt(exp[i])
      cuts.push({ s: t, e: t, t, clear: false })
    }
  })

  // cut inside the gap so slices never overlap: keep a short tail and pre-roll where the gap allows
  return lines.map((l, i) => {
    const a = i === 0 ? null : cuts[i - 1]
    const b = i === n - 1 ? null : cuts[i]
    const start = a ? Math.max(a.e - PRE_ROLL, a.t) : s0 - PRE_ROLL
    const end = b ? Math.min(b.s + TAIL, b.t) : s1 + TAIL
    const conf = (a && !a.clear) || (b && !b.clear) ? 'estimated' : 'pause'
    return { id: l.id, start: round(Math.max(0, start)), end: round(Math.min(f.duration, Math.max(end, start + 0.2))), confidence: conf }
  })
}

const round = (v: number) => Math.round(v * 1000) / 1000
