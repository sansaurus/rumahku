import type { ReactNode } from 'react'
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion'
import { C, F } from '../styles/theme'
import { boilId, ease, pop, rand, wobble } from './anim'
import { Sfx } from './PaperBackground'
import { Tape } from './Text'

/** Polaroid-style cut-out photo taped to the page. */
export function PhotoCard({ x, y, w = 300, h = 260, rotate = -5, start, caption, children, bg = '#dfe8ef', out }: {
  x: number; y: number; w?: number; h?: number; rotate?: number; start: number; caption?: string; children: ReactNode; bg?: string; out?: number
}) {
  const frame = useCurrentFrame()
  if (frame < start) return null
  const p = pop(frame, start, { damping: 12, stiffness: 130 })
  const o = out === undefined ? 1 : 1 - ease(frame, out, 8)
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w + 32, transform: `translate(${(1 - p) * 120}px, ${(1 - p) * -80}px) rotate(${rotate + (1 - p) * -14 + wobble(frame, x, 0.6)}deg)`, opacity: Math.min(1, p * 2) * o }}>
      <Sfx name="paper" at={start} volume={0.35} />
      <div style={{ background: '#fffdf7', padding: '16px 16px 0', boxShadow: '0 12px 22px rgba(40,30,10,0.22)', border: '1px solid rgba(0,0,0,0.08)' }}>
        <div style={{ width: w, height: h, background: bg, overflow: 'hidden', position: 'relative', border: `3px solid ${C.ink}` }}>{children}</div>
        <div style={{ fontFamily: F.hand, fontSize: 44, color: C.ink, textAlign: 'center', padding: '8px 0 12px' }}>{caption}</div>
      </div>
      <Tape style={{ left: -26, top: -8 }} rotate={-38} w={110} />
      <Tape style={{ right: -26, top: -8 }} rotate={36} w={110} />
    </div>
  )
}

/** The real RumahKu logo mark (same SVG as the app's src/components/brand/Logo.tsx). */
export function LogoMark({ size = 160 }: { size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} fill="none">
      <rect width="64" height="64" rx="16" fill="#365B46" />
      <path d="M17 30.5 32 18l15 12.5V45a3 3 0 0 1-3 3H20a3 3 0 0 1-3-3V30.5Z" stroke="#F8F8F4" strokeWidth="4" strokeLinejoin="round" />
      <path d="M32 47.5c0-6 2.6-10.4 8-12.5-.4 5.8-3.3 9.9-8 12.5Z" fill="#E9A66A" />
      <path d="M32 47.5c0-4.6-2-8-6.2-9.6.3 4.4 2.6 7.6 6.2 9.6Z" fill="#A6BDAB" />
    </svg>
  )
}

/** Logo + wordmark on a paper card. */
export function LogoCard({ x, y, start, scale = 1, tagline }: { x: number; y: number; start: number; scale?: number; tagline?: ReactNode }) {
  const frame = useCurrentFrame()
  if (frame < start) return null
  const p = pop(frame, start, { damping: 10, stiffness: 150 })
  return (
    <div style={{ position: 'absolute', left: x, top: y, transform: `translate(-50%,-50%) scale(${scale * (0.5 + p * 0.5)}) rotate(${(1 - p) * -10 + wobble(frame, 3, 0.5)}deg)`, opacity: Math.min(1, p * 2) }}>
      <Sfx name="sparkle" at={start} />
      <div style={{ background: C.cream, border: `6px solid ${C.ink}`, borderRadius: 26, boxShadow: `12px 12px 0 ${C.ink}`, padding: '46px 64px 40px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 28 }}>
          <LogoMark size={150} />
          <div style={{ fontFamily: F.brand, fontWeight: 800, fontSize: 112, letterSpacing: -3, color: C.text }}>
            Rumah<span style={{ color: '#5f7f68' }}>Ku</span>
          </div>
        </div>
        {tagline}
      </div>
      <Tape style={{ left: '50%', top: -22, marginLeft: -70 }} w={140} rotate={2} />
    </div>
  )
}

/** Little hand-drawn sparkles around a point. */
export function Sparkles({ x, y, start, r = 260, color = C.orange, count = 6 }: { x: number; y: number; start: number; r?: number; color?: string; count?: number }) {
  const frame = useCurrentFrame()
  if (frame < start) return null
  return (
    <svg style={{ position: 'absolute', inset: 0, overflow: 'visible', filter: boilId(frame) }} width="1080" height="1920">
      {Array.from({ length: count }).map((_, i) => {
        const a = (i / count) * Math.PI * 2 + 0.4
        const p = pop(frame, start + i * 2, { damping: 8, stiffness: 200 })
        const tw = 0.85 + Math.sin(frame / 5 + i) * 0.15
        const cx = x + Math.cos(a) * r * (0.9 + rand(i) * 0.25)
        const cy = y + Math.sin(a) * r * 0.75 * (0.9 + rand(i + 9) * 0.25)
        const s = 26 * p * tw
        return <path key={i} d={`M ${cx} ${cy - s} L ${cx + s * 0.25} ${cy - s * 0.25} L ${cx + s} ${cy} L ${cx + s * 0.25} ${cy + s * 0.25} L ${cx} ${cy + s} L ${cx - s * 0.25} ${cy + s * 0.25} L ${cx - s} ${cy} L ${cx - s * 0.25} ${cy - s * 0.25} Z`} fill={i % 2 ? color : C.stickyYellow} stroke={C.ink} strokeWidth={4} strokeLinejoin="round" />
      })}
    </svg>
  )
}

const TORN = (() => {
  // jagged leading edge, generated once
  const pts: string[] = []
  for (let i = 0; i <= 48; i++) pts.push(`${(rand(i * 7.3) * 44).toFixed(0)},${(i * 40).toFixed(0)}`)
  return pts
})()

/**
 * Scene change: a torn sheet of navy paper (or a cream page) sweeps across.
 * Place it with its centre (`at`) on the cut between scenes; it fully covers the
 * frame from at-3 to at+3.
 */
export function PaperTransition({ at, variant = 'tear' }: { at: number; variant?: 'tear' | 'page' }) {
  const frame = useCurrentFrame()
  const dur = 26
  const t0 = at - dur / 2
  if (frame < t0 - 1 || frame > t0 + dur + 1) return null
  const p = interpolate(frame, [t0, t0 + dur], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
  const W = 1500
  // x of the sheet's left edge: from 1080 to -W
  const x = interpolate(p, [0, 0.42, 0.58, 1], [1100, -120, -300, -W - 60])
  const color = variant === 'tear' ? C.navy : '#f1e8d3'
  const edge = variant === 'tear' ? '#3f5185' : '#d9ccb0'
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <Sfx name={variant === 'tear' ? 'swoosh' : 'page'} at={t0} />
      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
        <g transform={`translate(${x} 0)`}>
          <polygon points={`${W},0 ${W},1920 ${TORN.map((s) => s).reverse().join(' ')}`} fill="rgba(0,0,0,0.18)" transform="translate(-18 0)" />
          <polygon points={`${W},0 ${W},1920 ${[...TORN].reverse().join(' ')}`} fill={edge} />
          <polygon points={`${W},0 ${W},1920 ${[...TORN].reverse().join(' ')}`} fill={color} transform="translate(16 0)" />
          {variant === 'page' && Array.from({ length: 30 }).map((_, i) => <line key={i} x1={120} x2={W} y1={300 + i * 64} y2={300 + i * 64} stroke="rgba(128,160,205,0.35)" strokeWidth={2} />)}
        </g>
      </svg>
    </AbsoluteFill>
  )
}

/** Small taped label used as a section title, e.g. "① Dashboard". */
export function TapeLabel({ x, y, text, start, color = '#fff', rotate = -3, size = 52, num }: { x: number; y: number; text: string; start: number; color?: string; rotate?: number; size?: number; num?: number }) {
  const frame = useCurrentFrame()
  if (frame < start) return null
  const p = pop(frame, start, { damping: 12, stiffness: 180 })
  return (
    <div style={{ position: 'absolute', left: x, top: y, transform: `translateX(${(1 - p) * -200}px) rotate(${rotate}deg)`, opacity: Math.min(1, p * 2), display: 'flex', alignItems: 'center', gap: 14 }}>
      {num !== undefined && (
        <div style={{ width: size * 1.2, height: size * 1.2, borderRadius: '50%', background: C.red, color: '#fff', border: `5px solid ${C.ink}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: F.marker, fontSize: size * 0.75, boxShadow: `4px 4px 0 ${C.ink}` }}>{num}</div>
      )}
      <div style={{ background: color, border: `5px solid ${C.ink}`, padding: '8px 22px 4px', fontFamily: F.marker, fontSize: size, color: C.ink, boxShadow: `5px 5px 0 ${C.ink}`, whiteSpace: 'nowrap' }}>{text}</div>
    </div>
  )
}
