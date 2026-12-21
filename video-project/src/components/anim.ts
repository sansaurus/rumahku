import { Easing, interpolate, spring } from 'remotion'
import { FPS } from '../data/timeline'

/** Springy 0→1 entrance that starts at `start`. */
export function pop(frame: number, start: number, opts: { damping?: number; stiffness?: number; mass?: number } = {}) {
  return spring({ frame: frame - start, fps: FPS, config: { damping: opts.damping ?? 12, stiffness: opts.stiffness ?? 140, mass: opts.mass ?? 0.8 } })
}

/** Eased 0→1 progress between two frames. */
export function ease(frame: number, start: number, duration: number, easing = Easing.bezier(0.33, 0, 0.2, 1)) {
  return interpolate(frame, [start, start + duration], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing })
}

/** 1 while visible, fading out over `fade` frames after `end`. */
export function until(frame: number, end: number, fade = 8) {
  return interpolate(frame, [end, end + fade], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
}

/** Deterministic pseudo-random number for a seed. */
export function rand(seed: number) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453
  return x - Math.floor(x)
}

/** Small hand-held wobble so nothing ever sits perfectly still. */
export function wobble(frame: number, seed = 0, amount = 1) {
  return Math.sin(frame / 17 + seed * 3.1) * amount
}

/** Line boil: which of the three displacement filters to use on this frame. */
export function boilId(frame: number, rate = 4) {
  return `url(#boil-${Math.floor(frame / rate) % 3})`
}
