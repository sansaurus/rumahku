import { createContext, useContext } from 'react'
import { useCurrentFrame } from 'remotion'
import type { Speaker } from '../data/script'
import { speakingAt } from '../data/timeline'
import { C } from '../styles/theme'
import { boilId, ease, pop } from './anim'

/** Absolute start frame of the current scene, so characters can lip-sync to the narration. */
export const SceneFrom = createContext(0)

export type Pose = 'idle' | 'talk' | 'wave' | 'point' | 'pointRight' | 'think' | 'shrug' | 'cheer' | 'phone' | 'tired' | 'walk'

// [shoulder, elbow] in degrees for the screen-left arm (L) and screen-right arm (R).
// 0 = hanging straight down. Positive = clockwise.
const POSES: Record<Pose, { L: [number, number]; R: [number, number]; brow: number; lean: number }> = {
  idle: { L: [14, 10], R: [-14, -10], brow: 0, lean: 0 },
  talk: { L: [16, 12], R: [-38, -62], brow: 0.3, lean: 0 },
  walk: { L: [14, 10], R: [-14, -10], brow: 0, lean: 2 },
  wave: { L: [14, 10], R: [-150, -24], brow: 0.5, lean: -1 },
  point: { L: [96, 6], R: [-14, -10], brow: 0.4, lean: -3 },
  pointRight: { L: [14, 10], R: [-96, -6], brow: 0.4, lean: 3 },
  think: { L: [20, 70], R: [30, 150], brow: 1, lean: 2 },
  shrug: { L: [62, -110], R: [-62, 110], brow: 1, lean: 0 },
  cheer: { L: [155, 10], R: [-155, -10], brow: 0.8, lean: 0 },
  phone: { L: [14, 10], R: [-22, -112], brow: 0.2, lean: 0 },
  tired: { L: [6, 2], R: [-6, -2], brow: -0.6, lean: 4 },
}

interface Look { shirt: string; shirtShade: string; pants: string; scale: number }
const LOOKS: Record<Speaker, Look> = {
  ayah: { shirt: C.sage, shirtShade: '#5f7f68', pants: '#3d4660', scale: 1 },
  mama: { shirt: '#8fb3d1', shirtShade: '#6f95b6', pants: '#8fb3d1', scale: 0.96 },
  aiman: { shirt: '#e0634f', shirtShade: '#c04f3d', pants: '#3f5f8a', scale: 0.78 },
}

const INK = C.ink
const SW = 6 // outline width

function mix(a: number, b: number, t: number) {
  return a + (b - a) * t
}

/** Resolve the pose (with a short blend) from a timeline like [{at:0,pose:'idle'},{at:40,pose:'wave'}]. */
function resolvePose(frame: number, poses: { at: number; pose: Pose }[]) {
  const list = [...poses].sort((a, b) => a.at - b.at)
  let cur = list[0]
  let prev = list[0]
  for (const p of list) if (frame >= p.at) { prev = cur; cur = p }
  const t = ease(frame, cur.at, 8)
  const A = POSES[prev.pose]
  const B = POSES[cur.pose]
  return {
    name: cur.pose,
    L: [mix(A.L[0], B.L[0], t), mix(A.L[1], B.L[1], t)] as [number, number],
    R: [mix(A.R[0], B.R[0], t), mix(A.R[1], B.R[1], t)] as [number, number],
    brow: mix(A.brow, B.brow, t),
    lean: mix(A.lean, B.lean, t),
    since: frame - cur.at,
  }
}

function Arm({ x, y, shoulder, elbow, sleeve, side }: { x: number; y: number; shoulder: number; elbow: number; sleeve: string; side: 'L' | 'R' }) {
  const upper = 78
  const fore = 74
  return (
    <g transform={`translate(${x} ${y}) rotate(${shoulder})`}>
      <line x1={0} y1={0} x2={0} y2={upper} stroke={INK} strokeWidth={42 + SW} strokeLinecap="round" />
      <line x1={0} y1={0} x2={0} y2={upper} stroke={sleeve} strokeWidth={42 - SW} strokeLinecap="round" />
      <g transform={`translate(0 ${upper}) rotate(${elbow})`}>
        <line x1={0} y1={0} x2={0} y2={fore} stroke={INK} strokeWidth={26 + SW} strokeLinecap="round" />
        <line x1={0} y1={0} x2={0} y2={fore} stroke={C.skin} strokeWidth={26 - SW} strokeLinecap="round" />
        <circle cx={side === 'L' ? 2 : -2} cy={fore + 8} r={19} fill={C.skin} stroke={INK} strokeWidth={SW} />
      </g>
      {/* sleeve cuff over the elbow */}
      <circle cx={0} cy={upper - 4} r={21} fill={sleeve} stroke={INK} strokeWidth={SW} />
    </g>
  )
}

function Face({ who, mouth, blink, brow }: { who: Speaker; mouth: number; blink: number; brow: number }) {
  const eyeY = 168
  const browY = 132 - brow * 8
  const open = Math.max(0, Math.min(1, mouth))
  return (
    <g>
      {/* cheeks */}
      <ellipse cx={142} cy={200} rx={16} ry={10} fill="#f19c8f" opacity={0.55} />
      <ellipse cx={258} cy={200} rx={16} ry={10} fill="#f19c8f" opacity={0.55} />
      {/* eyes */}
      {[160, 240].map((x) => (
        <g key={x} transform={`translate(${x} ${eyeY}) scale(1 ${blink})`}>
          <ellipse cx={0} cy={0} rx={11} ry={15} fill={INK} />
          <circle cx={4} cy={-5} r={4} fill="#fff" />
        </g>
      ))}
      {/* brows */}
      <path d={`M 140 ${browY + 4} Q 160 ${browY - 6 - brow * 3} 180 ${browY + 2}`} stroke={INK} strokeWidth={7} fill="none" strokeLinecap="round" />
      <path d={`M 220 ${browY + 2} Q 240 ${browY - 6 - brow * 3} 260 ${browY + 4}`} stroke={INK} strokeWidth={7} fill="none" strokeLinecap="round" />
      {who === 'ayah' && (
        <g fill="none" stroke={INK} strokeWidth={5}>
          <circle cx={160} cy={eyeY} r={30} />
          <circle cx={240} cy={eyeY} r={30} />
          <path d="M 190 165 Q 200 158 210 165" />
          <path d="M 130 162 L 108 156" />
          <path d="M 270 162 L 292 156" />
        </g>
      )}
      {/* nose */}
      <path d="M 200 186 Q 210 204 196 208" stroke={C.skinShade} strokeWidth={6} fill="none" strokeLinecap="round" />
      {who === 'ayah' && <path d="M 170 222 Q 200 208 230 222 Q 214 230 200 224 Q 186 230 170 222 Z" fill={INK} />}
      {/* mouth */}
      {open < 0.08 ? (
        <path d={`M 178 ${who === 'ayah' ? 236 : 230} Q 200 ${who === 'ayah' ? 252 : 248} 222 ${who === 'ayah' ? 236 : 230}`} stroke={INK} strokeWidth={6} fill="none" strokeLinecap="round" />
      ) : (
        <g transform={`translate(200 ${who === 'ayah' ? 240 : 236})`}>
          <ellipse cx={0} cy={0} rx={18 + open * 4} ry={4 + open * 16} fill="#7a2c2c" stroke={INK} strokeWidth={5} />
          <ellipse cx={0} cy={4 + open * 8} rx={9} ry={3 + open * 5} fill="#e0737a" />
        </g>
      )}
    </g>
  )
}

/**
 * Hand-drawn 2D character (AYAH, MAMA or AIMAN). Feet sit at (x, y).
 * `poses` is a timeline in scene frames. Mouth moves with that speaker's voice.
 */
export function CartoonCharacter({ who, x, y, size = 1, poses = [{ at: 0, pose: 'idle' }], flip = false, enter, exit, walk }: {
  who: Speaker; x: number; y: number; size?: number; poses?: { at: number; pose: Pose }[]; flip?: boolean
  enter?: { at: number; from: 'bottom' | 'left' | 'right' }; exit?: { at: number; to: 'bottom' | 'left' | 'right' }
  /** walk across: from x0 to x at frames [at, at+frames] */
  walk?: { at: number; frames: number; fromX: number }
}) {
  const frame = useCurrentFrame()
  const sceneFrom = useContext(SceneFrom)
  const look = LOOKS[who]
  const pose = resolvePose(frame, poses)
  const sp = speakingAt(sceneFrom + frame)
  const talking = sp && sp.line.speaker === who ? sp.amount : 0
  const blinkCycle = (frame + (who === 'mama' ? 37 : who === 'aiman' ? 71 : 0)) % 97
  const blink = blinkCycle < 3 ? 0.15 : 1

  let ox = 0
  let oy = 0
  let walking = pose.name === 'walk'
  if (enter) {
    const p = pop(frame, enter.at, { damping: 14, stiffness: 110 })
    if (frame < enter.at) return null
    if (enter.from === 'bottom') oy += (1 - p) * 700
    if (enter.from === 'left') { ox -= (1 - p) * 900; walking ||= p < 0.97 }
    if (enter.from === 'right') { ox += (1 - p) * 900; walking ||= p < 0.97 }
  }
  if (walk) {
    const p = ease(frame, walk.at, walk.frames, (t) => t)
    ox += (walk.fromX - x) * (1 - p)
    walking ||= frame >= walk.at && frame < walk.at + walk.frames
  }
  if (exit && frame >= exit.at) {
    const p = ease(frame, exit.at, 18)
    if (exit.to === 'bottom') oy += p * 800
    if (exit.to === 'left') ox -= p * 1000
    if (exit.to === 'right') ox += p * 1000
    walking ||= exit.to !== 'bottom'
  }

  const step = walking ? Math.sin(frame * 0.55) : 0
  const bob = walking ? Math.abs(Math.sin(frame * 0.55)) * -10 : talking > 0 ? Math.sin(frame * 0.6) * 2.5 : Math.sin(frame / 14) * 1.5
  const breathe = 1 + Math.sin(frame / 16) * 0.008
  const waveOsc = pose.name === 'wave' ? Math.sin(pose.since * 0.45) * 26 : 0
  const talkOsc = pose.name === 'talk' ? Math.sin(frame * 0.18) * 10 : 0
  const R: [number, number] = [pose.R[0] + talkOsc * 0.6, pose.R[1] + waveOsc + talkOsc]
  const L: [number, number] = [pose.L[0] + (walking ? step * 14 : 0), pose.L[1]]
  if (walking) R[0] += -step * 14
  const legL = walking ? step * 22 : 0
  const legR = walking ? -step * 22 : 0
  const s = size * look.scale
  const headTilt = pose.name === 'think' ? -6 : pose.name === 'shrug' ? 5 : pose.name === 'tired' ? 7 : talking > 0 ? Math.sin(frame * 0.21) * 2 : 0

  return (
    <div style={{ position: 'absolute', left: x + ox - 200 * s, top: y + oy - 560 * s, width: 400 * s, height: 560 * s, filter: boilId(frame, 5) }}>
      <svg viewBox="0 0 400 560" width={400 * s} height={560 * s} style={{ overflow: 'visible', transform: flip ? 'scaleX(-1)' : undefined }}>
        {/* ground shadow */}
        <ellipse cx={200} cy={548} rx={110 - Math.abs(bob) * 2} ry={14} fill="rgba(34,40,58,0.16)" />
        <g transform={`translate(0 ${bob}) rotate(${pose.lean} 200 540)`}>
          {/* legs */}
          {[
            { x: 166, r: legL },
            { x: 234, r: legR },
          ].map((l, i) => (
            <g key={i} transform={`rotate(${l.r} ${l.x} 392)`}>
              <line x1={l.x} y1={392} x2={l.x} y2={510} stroke={INK} strokeWidth={46 + SW} strokeLinecap="round" />
              <line x1={l.x} y1={392} x2={l.x} y2={510} stroke={who === 'mama' ? look.pants : look.pants} strokeWidth={46 - SW} strokeLinecap="round" />
              <ellipse cx={l.x + (i ? 12 : -12)} cy={528} rx={36} ry={16} fill={INK} />
            </g>
          ))}
          {/* back arm (screen-left) */}
          <Arm x={140} y={290} shoulder={L[0]} elbow={L[1]} sleeve={look.shirt} side="L" />
          {/* body */}
          <g transform={`scale(1 ${breathe})`} style={{ transformOrigin: '200px 420px' }}>
            {who === 'mama' ? (
              <path d="M 128 280 Q 200 258 272 280 L 300 470 Q 200 492 100 470 Z" fill={look.shirt} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
            ) : (
              <path d="M 130 282 Q 200 262 270 282 L 282 420 Q 200 438 118 420 Z" fill={look.shirt} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
            )}
            {who === 'ayah' && (
              <g>
                <path d="M 176 272 L 200 304 L 224 272" fill="#fff" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
                <line x1={200} y1={304} x2={200} y2={420} stroke={look.shirtShade} strokeWidth={4} />
                {[330, 362, 394].map((cy) => <circle key={cy} cx={208} cy={cy} r={4} fill={INK} />)}
                <rect x={222} y={318} width={34} height={28} rx={4} fill={look.shirtShade} stroke={INK} strokeWidth={4} />
              </g>
            )}
            {who === 'aiman' && <text x={200} y={378} textAnchor="middle" fontFamily="Permanent Marker" fontSize={56} fill="#fff" stroke={INK} strokeWidth={2}>7</text>}
            {who === 'mama' && <circle cx={200} cy={300} r={9} fill={C.accent} stroke={INK} strokeWidth={4} />}
          </g>
          {/* head */}
          <g transform={`rotate(${headTilt} 200 250)`}>
            {who === 'mama' ? (
              <>
                {/* tudung */}
                <path d="M 200 40 C 100 40 70 120 78 196 C 84 262 110 300 200 312 C 290 300 316 262 322 196 C 330 120 300 40 200 40 Z" fill={C.accent} stroke={INK} strokeWidth={SW} />
                <ellipse cx={200} cy={180} rx={88} ry={100} fill={C.skin} stroke={INK} strokeWidth={SW} />
                <path d="M 112 140 C 130 80 270 80 288 140 C 260 110 140 110 112 140 Z" fill={C.accent} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
              </>
            ) : (
              <>
                <rect x={180} y={240} width={40} height={40} fill={C.skin} stroke={INK} strokeWidth={SW} />
                <ellipse cx={104} cy={180} rx={18} ry={24} fill={C.skin} stroke={INK} strokeWidth={SW} />
                <ellipse cx={296} cy={180} rx={18} ry={24} fill={C.skin} stroke={INK} strokeWidth={SW} />
                <ellipse cx={200} cy={170} rx={98} ry={102} fill={C.skin} stroke={INK} strokeWidth={SW} />
                {who === 'ayah' ? (
                  <path d="M 100 160 C 92 80 140 54 200 56 C 268 56 312 86 300 160 C 290 128 270 112 240 108 C 200 120 150 112 128 104 C 112 118 104 138 100 160 Z" fill="#2a2a33" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
                ) : (
                  <path d="M 100 160 L 96 112 L 120 120 L 118 82 L 150 98 L 160 62 L 186 90 L 206 56 L 222 90 L 250 64 L 258 100 L 290 88 L 284 122 L 306 122 L 300 160 C 280 120 240 110 200 112 C 160 110 120 120 100 160 Z" fill="#3a2b22" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
                )}
              </>
            )}
            <Face who={who} mouth={talking} blink={blink} brow={pose.brow} />
            {pose.name === 'tired' && <path d="M 300 120 Q 312 140 300 150 Q 288 140 300 120 Z" fill="#9fd0f0" stroke={INK} strokeWidth={4} />}
          </g>
          {/* front arm (screen-right) */}
          <Arm x={262} y={290} shoulder={R[0]} elbow={R[1]} sleeve={look.shirt} side="R" />
          {pose.name === 'phone' && (
            <g transform={`translate(${262 + Math.sin(-R[0] * Math.PI / 180) * 78 - 40} ${290 + Math.cos(R[0] * Math.PI / 180) * 78 - 70}) rotate(-8)`}>
              <rect x={0} y={0} width={56} height={96} rx={10} fill={C.navy} stroke={INK} strokeWidth={5} />
              <rect x={7} y={9} width={42} height={76} rx={5} fill={C.appBg} />
              <rect x={12} y={18} width={32} height={8} rx={2} fill={C.sage} />
              <rect x={12} y={32} width={24} height={6} rx={2} fill={C.sageLight} />
              <rect x={12} y={44} width={30} height={6} rx={2} fill={C.sageLight} />
            </g>
          )}
        </g>
      </svg>
    </div>
  )
}
