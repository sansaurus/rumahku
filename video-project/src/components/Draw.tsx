import { useCurrentFrame } from 'remotion'
import { C } from '../styles/theme'
import { boilId, ease, rand } from './anim'
import { Sfx } from './PaperBackground'

type Pt = [number, number]

/** Self-drawing curved arrow from `from` to `to` (canvas coordinates). */
export function AnimatedArrow({ from, to, bend = 0.25, start, duration = 14, color = C.red, width = 9, out, dashed = false, head = true, sound = true }: {
  from: Pt; to: Pt; bend?: number; start: number; duration?: number; color?: string; width?: number; out?: number; dashed?: boolean; head?: boolean; sound?: boolean
}) {
  const frame = useCurrentFrame()
  if (frame < start) return null
  const p = ease(frame, start, duration)
  const fade = out === undefined ? 1 : 1 - ease(frame, out, 8)
  const [x1, y1] = from
  const [x2, y2] = to
  const mx = (x1 + x2) / 2
  const my = (y1 + y2) / 2
  const dx = x2 - x1
  const dy = y2 - y1
  const cx = mx - dy * bend
  const cy = my + dx * bend
  const d = `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`
  const len = Math.hypot(dx, dy) * (1 + Math.abs(bend) * 0.6) + 40
  // arrowhead direction = tangent at the end of the curve
  const ang = Math.atan2(y2 - cy, x2 - cx)
  const hl = 34
  const h1: Pt = [x2 - hl * Math.cos(ang - 0.5), y2 - hl * Math.sin(ang - 0.5)]
  const h2: Pt = [x2 - hl * Math.cos(ang + 0.5), y2 - hl * Math.sin(ang + 0.5)]
  const hp = ease(frame, start + duration - 2, 6)
  return (
    <svg style={{ position: 'absolute', inset: 0, overflow: 'visible', filter: boilId(frame), opacity: fade }} width="1080" height="1920">
      {sound && <Sfx name="scribble" at={start} volume={0.22} />}
      <path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeDasharray={dashed ? '2 22' : `${len} ${len}`} strokeDashoffset={dashed ? 0 : len * (1 - p)} opacity={dashed ? Math.min(1, p * 2) : 1} />
      {head && hp > 0 && (
        <path d={`M ${h1[0]} ${h1[1]} L ${x2} ${y2} L ${h2[0]} ${h2[1]}`} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" opacity={hp} />
      )}
    </svg>
  )
}

/** A loose hand-drawn loop around a box, drawn in one stroke. */
export function ScribbleCircle({ x, y, w, h, start, duration = 16, color = C.red, width = 8, out, seed = 1 }: { x: number; y: number; w: number; h: number; start: number; duration?: number; color?: string; width?: number; out?: number; seed?: number }) {
  const frame = useCurrentFrame()
  if (frame < start) return null
  const p = ease(frame, start, duration)
  const fade = out === undefined ? 1 : 1 - ease(frame, out, 8)
  const cx = x + w / 2
  const cy = y + h / 2
  const rx = w / 2 + 26
  const ry = h / 2 + 22
  const pts: string[] = []
  const turns = 1.22
  const steps = 60
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2 * turns - 2.2
    const j = 1 + (rand(seed * 100 + i) - 0.5) * 0.05 + (i / steps) * 0.08
    pts.push(`${(cx + Math.cos(t) * rx * j).toFixed(1)},${(cy + Math.sin(t) * ry * j).toFixed(1)}`)
  }
  const len = Math.PI * (rx + ry) * turns * 1.05
  return (
    <svg style={{ position: 'absolute', inset: 0, overflow: 'visible', filter: boilId(frame), opacity: fade }} width="1080" height="1920">
      <Sfx name="scribble" at={start} volume={0.2} />
      <polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`${len} ${len}`} strokeDashoffset={len * (1 - p)} />
    </svg>
  )
}

/** Translucent highlighter swipe over a box. */
export function MarkerHighlight({ x, y, w, h, start, duration = 10, color = 'rgba(250,206,80,0.55)', out }: { x: number; y: number; w: number; h: number; start: number; duration?: number; color?: string; out?: number }) {
  const frame = useCurrentFrame()
  if (frame < start) return null
  const p = ease(frame, start, duration)
  const fade = out === undefined ? 1 : 1 - ease(frame, out, 8)
  return <div style={{ position: 'absolute', left: x - 8, top: y - 4, width: (w + 16) * p, height: h + 8, background: color, borderRadius: 6, transform: 'rotate(-0.8deg)', opacity: fade, mixBlendMode: 'multiply' }} />
}

/** Wobbly underline drawn under a word. */
export function Underline({ x, y, w, start, color = C.red, width = 8, duration = 10 }: { x: number; y: number; w: number; start: number; color?: string; width?: number; duration?: number }) {
  const frame = useCurrentFrame()
  if (frame < start) return null
  const p = ease(frame, start, duration)
  const d = `M ${x} ${y} C ${x + w * 0.3} ${y + 8}, ${x + w * 0.6} ${y - 6}, ${x + w} ${y + 3}`
  return (
    <svg style={{ position: 'absolute', inset: 0, overflow: 'visible', filter: boilId(frame) }} width="1080" height="1920">
      <path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeDasharray={`${w * 1.2} ${w * 1.2}`} strokeDashoffset={w * 1.2 * (1 - p)} />
    </svg>
  )
}

/** Big hand-drawn tick. */
export function Checkmark({ x, y, size = 80, start, color = C.teal, width = 12, sound = true }: { x: number; y: number; size?: number; start: number; color?: string; width?: number; sound?: boolean }) {
  const frame = useCurrentFrame()
  if (frame < start) return null
  const p = ease(frame, start, 9)
  const d = `M ${x} ${y + size * 0.55} L ${x + size * 0.38} ${y + size * 0.9} L ${x + size} ${y}`
  const len = size * 2
  return (
    <svg style={{ position: 'absolute', inset: 0, overflow: 'visible', filter: boilId(frame) }} width="1080" height="1920">
      {sound && <Sfx name="tap" at={start} volume={0.3} />}
      <path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`${len} ${len}`} strokeDashoffset={len * (1 - p)} />
    </svg>
  )
}
