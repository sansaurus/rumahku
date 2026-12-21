import type { ReactNode } from 'react'
import { Img, interpolate, staticFile, useCurrentFrame } from 'remotion'
import screensData from '../data/screens.json'
import { C, F } from '../styles/theme'
import { ease, pop } from './anim'
import { Sfx } from './PaperBackground'

export interface ScreenInfo { src: string; width: number; height: number; boxes: Record<string, [number, number, number, number]> }
export const SCREENS = screensData as unknown as Record<string, ScreenInfo>
export type ScreenKey = keyof typeof screensData

const CSS_W = 390
const CSS_H = 844
const STATUS = 30 // css px of drawn status bar above the screenshot

export interface PhoneGeom { x: number; y: number; width: number; rotate: number }

function dims(width: number) {
  const bezel = width * 0.045
  const k = (width - 2 * bezel) / CSS_W
  const height = (CSS_H + STATUS) * k + 2 * bezel
  return { bezel, k, height }
}

/** Canvas coordinates of a point given in the app's CSS pixels (390-wide screen). */
export function screenPoint(g: PhoneGeom, cssX: number, cssY: number): [number, number] {
  const { bezel, k, height } = dims(g.width)
  const lx = bezel + cssX * k - g.width / 2
  const ly = bezel + (STATUS + cssY) * k - height / 2
  const a = (g.rotate * Math.PI) / 180
  const cx = g.x
  const cy = g.y + height / 2
  return [cx + lx * Math.cos(a) - ly * Math.sin(a), cy + lx * Math.sin(a) + ly * Math.cos(a)]
}

/** Edge midpoints of a named element box, in canvas coordinates. */
export function boxPoint(g: PhoneGeom, screen: ScreenKey, box: string, side: 'left' | 'right' | 'top' | 'bottom' | 'center' = 'right'): [number, number] {
  const b = SCREENS[screen].boxes[box]
  if (!b) throw new Error(`no box ${screen}.${box}`)
  const [x, y, w, h] = b
  const p = side === 'left' ? [x - 6, y + h / 2] : side === 'right' ? [x + w + 6, y + h / 2] : side === 'top' ? [x + w / 2, y - 6] : side === 'bottom' ? [x + w / 2, y + h + 6] : [x + w / 2, y + h / 2]
  return screenPoint(g, p[0], p[1])
}

export function phoneHeight(width: number) {
  return dims(width).height
}

/**
 * Illustrated phone (navy bezel) showing real RumahKu screenshots.
 * `screens` switch with a swipe at the given frames. Children are drawn on top of
 * the screen in the app's CSS pixel space (use boxes from screens.json).
 */
export function PhoneMockup({ g, screens, enter = 0, from = 'bottom', exit, children, shadow = true }: {
  g: PhoneGeom; screens: { key: ScreenKey; at: number }[]; enter?: number; from?: 'bottom' | 'right' | 'left' | 'none'; exit?: number; children?: ReactNode; shadow?: boolean
}) {
  const frame = useCurrentFrame()
  const { bezel, k, height } = dims(g.width)
  const p = from === 'none' ? 1 : pop(frame, enter, { damping: 15, stiffness: 90, mass: 1 })
  const off = from === 'bottom' ? [0, (1 - p) * 1500] : from === 'right' ? [(1 - p) * 1100, 0] : from === 'left' ? [(1 - p) * -1100, 0] : [0, 0]
  const rot = g.rotate + (1 - p) * (from === 'left' ? -18 : 18)
  const xo = exit === undefined ? 0 : ease(frame, exit, 14) * 1300
  const sw = g.width - 2 * bezel
  const sh = (CSS_H + STATUS) * k
  if (frame < enter) return null
  return (
    <div style={{ position: 'absolute', left: g.x - g.width / 2 + off[0] + xo, top: g.y + off[1], width: g.width, height, transform: `rotate(${rot}deg)` }}>
      <Sfx name="swoosh" at={enter} volume={0.3} />
      <div style={{ position: 'absolute', inset: 0, background: C.navy, borderRadius: g.width * 0.13, border: `6px solid ${C.ink}`, boxShadow: shadow ? `14px 18px 0 rgba(34,40,58,0.22)` : undefined }} />
      {/* side buttons */}
      <div style={{ position: 'absolute', right: -12, top: height * 0.2, width: 10, height: 90, background: C.ink, borderRadius: 4 }} />
      <div style={{ position: 'absolute', left: -12, top: height * 0.17, width: 10, height: 60, background: C.ink, borderRadius: 4 }} />
      <div style={{ position: 'absolute', left: bezel, top: bezel, width: sw, height: sh, borderRadius: g.width * 0.095, overflow: 'hidden', background: C.appBg }}>
        <StatusBar k={k} />
        <div style={{ position: 'absolute', left: 0, top: STATUS * k, width: CSS_W, height: CSS_H, transform: `scale(${k})`, transformOrigin: 'top left', overflow: 'hidden' }}>
          {screens.map((s, i) => {
            const next = screens[i + 1]
            if (frame < s.at - 1 && i > 0) return null
            const inP = i === 0 ? 1 : ease(frame, s.at, 12)
            const outP = next ? ease(frame, next.at, 12) : 0
            if (outP >= 1) return null
            const info = SCREENS[s.key]
            return (
              <div key={i} style={{ position: 'absolute', inset: 0, transform: `translateX(${(1 - inP) * CSS_W - outP * CSS_W * 0.3}px)`, boxShadow: i > 0 ? '-8px 0 18px rgba(0,0,0,0.15)' : undefined }}>
                <Img src={staticFile(info.src)} style={{ width: CSS_W, height: (CSS_W / info.width) * info.height, display: 'block' }} />
                {i > 0 && <Sfx name="swoosh" at={s.at} volume={0.18} />}
              </div>
            )
          })}
          {children}
        </div>
      </div>
    </div>
  )
}

function StatusBar({ k }: { k: number }) {
  return (
    <div style={{ position: 'absolute', left: 0, top: 0, width: CSS_W, height: STATUS, transform: `scale(${k})`, transformOrigin: 'top left', background: C.appBg, fontFamily: F.brand, fontWeight: 700, fontSize: 13, color: C.text }}>
      <div style={{ position: 'absolute', left: 28, top: 8 }}>9:41</div>
      <div style={{ position: 'absolute', left: CSS_W / 2 - 46, top: 6, width: 92, height: 22, borderRadius: 12, background: '#111' }} />
      <div style={{ position: 'absolute', right: 26, top: 10, display: 'flex', gap: 5, alignItems: 'flex-end' }}>
        {[5, 7, 9, 11].map((h) => <div key={h} style={{ width: 3, height: h, background: C.text, borderRadius: 1 }} />)}
        <div style={{ width: 22, height: 11, border: `1.5px solid ${C.text}`, borderRadius: 3, marginLeft: 4, padding: 1 }}>
          <div style={{ width: '75%', height: '100%', background: C.text, borderRadius: 1 }} />
        </div>
      </div>
    </div>
  )
}

/** Finger-tap ripple in the app's CSS pixel space (use inside PhoneMockup). */
export function TapRipple({ x, y, at }: { x: number; y: number; at: number }) {
  const frame = useCurrentFrame()
  if (frame < at || frame > at + 24) return null
  const t = frame - at
  const r = interpolate(t, [0, 20], [6, 34], { extrapolateRight: 'clamp' })
  const o = interpolate(t, [0, 20], [0.55, 0], { extrapolateRight: 'clamp' })
  return (
    <>
      <Sfx name="tap" at={at} />
      <div style={{ position: 'absolute', left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: '50%', background: `rgba(217,72,59,${o})`, border: `2px solid rgba(217,72,59,${o + 0.2})` }} />
    </>
  )
}
