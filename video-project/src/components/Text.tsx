import type { CSSProperties, ReactNode } from 'react'
import { interpolate, useCurrentFrame } from 'remotion'
import { C, F } from '../styles/theme'
import { boilId, pop, rand } from './anim'
import { Sfx } from './PaperBackground'

// ── markup: *red*  _blue_  ~orange~ ─────────────────────────────────────────
export interface Seg { text: string; color?: string }
export function parseMarkup(src: string): Seg[] {
  const out: Seg[] = []
  const re = /\*([^*]+)\*|_([^_]+)_|~([^~]+)~/g
  let last = 0
  for (let m = re.exec(src); m; m = re.exec(src)) {
    if (m.index > last) out.push({ text: src.slice(last, m.index) })
    out.push({ text: m[1] ?? m[2] ?? m[3], color: m[1] ? C.red : m[2] ? C.blue : C.orange })
    last = m.index + m[0].length
  }
  if (last < src.length) out.push({ text: src.slice(last) })
  return out
}

/** Words of a markup string. A word can mix colours ("KEPALA" + "."), so it never breaks inside. */
function words(src: string) {
  const out: { w: string; parts: { text: string; color?: string }[] }[] = []
  let cur: { text: string; color?: string }[] = []
  const flush = () => {
    if (cur.length) out.push({ w: cur.map((c) => c.text).join(''), parts: cur })
    cur = []
  }
  for (const seg of parseMarkup(src)) {
    for (const piece of seg.text.split(/(\s+)/)) {
      if (!piece) continue
      if (/^\s+$/.test(piece)) {
        flush()
        out.push({ w: ' ', parts: [] })
      } else cur.push({ text: piece, color: seg.color })
    }
  }
  flush()
  return out
}

/**
 * Text that writes itself, character by character, like a pen.
 * `cps` = characters per second.
 */
export function HandwrittenText({ text, start = 0, cps = 22, font = F.hand, size = 64, color = C.ink, style, align = 'left', sound = true }: {
  text: string; start?: number; cps?: number; font?: string; size?: number; color?: string; style?: CSSProperties; align?: CSSProperties['textAlign']; sound?: boolean
}) {
  const frame = useCurrentFrame()
  const segs = parseMarkup(text)
  const shown = Math.floor(Math.max(0, frame - start) * (cps / 30))
  let budget = shown
  return (
    <div style={{ fontFamily: font, fontSize: size, color, lineHeight: 1.05, textAlign: align, whiteSpace: 'pre-wrap', ...style }}>
      {sound && <Sfx name="scribble" at={start} volume={0.18} />}
      {segs.map((s, i) => {
        const vis = s.text.slice(0, Math.max(0, budget))
        const hid = s.text.slice(vis.length)
        budget -= s.text.length
        return (
          <span key={i} style={{ color: s.color ?? color }}>
            {vis}
            <span style={{ opacity: 0 }}>{hid}</span>
          </span>
        )
      })}
    </div>
  )
}

/** Small rotated speaker tag that overlaps a card corner (AYAH / MAMA). */
export function SpeakerTag({ label, color = C.white, style }: { label: string; color?: string; style?: CSSProperties }) {
  return (
    <div style={{ position: 'absolute', padding: '6px 18px 4px', background: color, border: `4px solid ${C.ink}`, borderRadius: 6, fontFamily: F.bold, fontSize: 30, letterSpacing: 3, color: C.ink, transform: 'rotate(-6deg)', boxShadow: `4px 4px 0 ${C.ink}`, ...style }}>
      {label}
    </div>
  )
}

/**
 * The top caption card: cream card, thick navy border, hard offset shadow.
 * Shows the spoken line in chunks timed to the narration; words appear in step
 * with the voice inside each chunk.
 */
export function CaptionCard({ chunks, speaker, start, frames, tagColor }: { chunks: { text: string; from: number; frames: number }[]; speaker: string; start: number; frames: number; tagColor?: string }) {
  const frame = useCurrentFrame()
  const t = frame - start
  const enter = pop(frame, start, { damping: 14, stiffness: 180 })
  const exit = interpolate(t, [frames + 2, frames + 9], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
  const idx = Math.max(0, chunks.findIndex((c, i) => t < c.from + c.frames || i === chunks.length - 1))
  const chunk = chunks[idx]
  const ct = t - chunk.from
  const list = words(chunk.text)
  const realWords = list.filter((x) => x.w.trim()).length
  const span = Math.max(1, chunk.frames * 0.8)
  // a short page-flip of the text when the chunk changes
  const swap = idx === 0 ? 1 : interpolate(ct, [0, 5], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
  let n = 0
  return (
    <div style={{ position: 'absolute', left: 70, right: 70, top: 150, transform: `translateY(${(1 - enter) * -40}px) scale(${0.9 + enter * 0.1}) rotate(${-0.6 + Math.sin(start) * 0.6}deg)`, opacity: Math.min(enter * 1.4, exit), transformOrigin: 'top center' }}>
      <div style={{ background: C.cream, border: `6px solid ${C.ink}`, borderRadius: 14, boxShadow: `10px 10px 0 ${C.ink}`, padding: '42px 38px 34px', fontFamily: F.bold, fontSize: 52, lineHeight: 1.18, letterSpacing: 1.2, color: C.ink, textAlign: 'center', textTransform: 'uppercase', minHeight: 128 }}>
        <div style={{ transform: `translateY(${(1 - swap) * 14}px)`, opacity: swap }}>
          {list.map((x, i) => {
            if (!x.w.trim()) return <span key={i}>{x.w}</span>
            n++
            const wf = ct - ((n - 1) / Math.max(1, realWords)) * span
            const on = wf >= 0 || ct >= span
            const s = on ? interpolate(wf, [0, 5], [0.6, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) : 0
            return (
              <span key={i} style={{ display: 'inline-block', opacity: on ? 1 : 0, transform: `scale(${s})` }}>
                {x.parts.map((pt, j) => <span key={j} style={{ color: pt.color ?? C.ink }}>{pt.text}</span>)}
              </span>
            )
          })}
        </div>
      </div>
      <SpeakerTag label={speaker} color={tagColor} style={{ left: -18, top: -30 }} />
    </div>
  )
}

const STICKY = { yellow: C.stickyYellow, green: C.stickyGreen, blue: C.stickyBlue, pink: C.stickyPink, peach: C.stickyPeach }
export type StickyColor = keyof typeof STICKY

/** Sticky note with a strip of tape, dropped onto the page. */
export function StickyNote({ x, y, w = 300, rotate = -4, color = 'yellow', start, children, size = 46, out, sound = true }: {
  x: number; y: number; w?: number; rotate?: number; color?: StickyColor; start: number; children: ReactNode; size?: number; out?: number; sound?: boolean
}) {
  const frame = useCurrentFrame()
  const p = pop(frame, start, { damping: 11, stiffness: 160 })
  const o = out === undefined ? 1 : interpolate(frame, [out, out + 8], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
  if (frame < start) return null
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, transform: `translateY(${(1 - p) * -60}px) rotate(${rotate + (1 - p) * 12}deg) scale(${0.7 + p * 0.3})`, opacity: Math.min(1, p * 2) * o }}>
      {sound && <Sfx name="paper" at={start} />}
      <div style={{ background: STICKY[color], padding: '30px 22px 24px', boxShadow: '0 10px 18px rgba(40,30,10,0.18), 0 2px 0 rgba(0,0,0,0.06)', fontFamily: F.gochi, fontSize: size, lineHeight: 1.05, color: C.ink, textAlign: 'center', borderRadius: 3 }}>
        {children}
      </div>
      <Tape style={{ left: w / 2 - 60, top: -18 }} />
    </div>
  )
}

export function Tape({ style, w = 120, rotate = -3 }: { style?: CSSProperties; w?: number; rotate?: number }) {
  return <div style={{ position: 'absolute', width: w, height: 38, background: 'rgba(240,232,205,0.78)', border: '1px solid rgba(160,150,120,0.25)', transform: `rotate(${rotate}deg)`, boxShadow: '0 1px 2px rgba(0,0,0,0.08)', ...style }} />
}

/** Sketchy rubber stamp that slams onto the page (MALAS, ITU JE …). */
export function Stamp({ x, y, text, color = C.red, rotate = -8, start, size = 70, out }: { x: number; y: number; text: string; color?: string; rotate?: number; start: number; size?: number; out?: number }) {
  const frame = useCurrentFrame()
  const p = pop(frame, start, { damping: 9, stiffness: 260, mass: 0.6 })
  const o = out === undefined ? 1 : interpolate(frame, [out, out + 8], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
  if (frame < start) return null
  const scale = interpolate(p, [0, 1], [2.2, 1])
  return (
    <div style={{ position: 'absolute', left: x, top: y, transform: `translate(-50%,-50%) rotate(${rotate}deg) scale(${scale})`, opacity: Math.min(1, p * 3) * o, filter: boilId(frame, 5) }}>
      <Sfx name="stamp" at={start} />
      <div style={{ position: 'relative', padding: `${size * 0.22}px ${size * 0.42}px ${size * 0.12}px`, fontFamily: F.marker, fontSize: size, color, letterSpacing: 2, whiteSpace: 'nowrap', border: `${Math.max(5, size / 11)}px solid ${color}`, borderRadius: 10, outline: `3px solid ${color}`, outlineOffset: 6 }}>
        {text}
      </div>
    </div>
  )
}

/** Paper-label speech bubble used for quick quips. */
export function DialogueBubble({ x, y, text, start, out, tail = 'left', size = 44, rotate = -3, color = C.white }: { x: number; y: number; text: string; start: number; out?: number; tail?: 'left' | 'right' | 'down'; size?: number; rotate?: number; color?: string }) {
  const frame = useCurrentFrame()
  const p = pop(frame, start, { damping: 10, stiffness: 200 })
  const o = out === undefined ? 1 : interpolate(frame, [out, out + 6], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
  if (frame < start) return null
  const tailStyle: CSSProperties = tail === 'down' ? { left: '45%', bottom: -26, transform: 'rotate(45deg)' } : tail === 'left' ? { left: 30, bottom: -24, transform: 'rotate(45deg)' } : { right: 30, bottom: -24, transform: 'rotate(45deg)' }
  return (
    <div style={{ position: 'absolute', left: x, top: y, transform: `rotate(${rotate}deg) scale(${p})`, transformOrigin: tail === 'right' ? 'bottom right' : 'bottom left', opacity: o }}>
      <Sfx name="pop" at={start} />
      <div style={{ position: 'relative', background: color, border: `5px solid ${C.ink}`, borderRadius: 22, padding: '14px 26px 10px', fontFamily: F.print, fontSize: size, color: C.ink, whiteSpace: 'nowrap', boxShadow: `6px 6px 0 ${C.ink}` }}>
        {text}
        <div style={{ position: 'absolute', width: 30, height: 30, background: color, borderRight: `5px solid ${C.ink}`, borderBottom: `5px solid ${C.ink}`, ...tailStyle }} />
      </div>
    </div>
  )
}

/** Hand-lettered word with a random-ish rotation per letter. */
export function Letters({ text, size = 120, color = C.ink, font = F.condensed, start = 0, stagger = 2, style }: { text: string; size?: number; color?: string; font?: string; start?: number; stagger?: number; style?: CSSProperties }) {
  const frame = useCurrentFrame()
  return (
    <div style={{ fontFamily: font, fontSize: size, color, whiteSpace: 'nowrap', lineHeight: 1, ...style }}>
      {text.split('').map((ch, i) => {
        const p = pop(frame, start + i * stagger, { damping: 10, stiffness: 220 })
        return (
          <span key={i} style={{ display: 'inline-block', transform: `translateY(${(1 - p) * 40}px) rotate(${(rand(i + text.length) - 0.5) * 8}deg) scale(${p})`, opacity: Math.min(1, p * 2) }}>
            {ch === ' ' ? '\u00a0' : ch}
          </span>
        )
      })}
    </div>
  )
}
