// Hand-drawn props (original SVG). Each draws in a 200x200 box, scaled by `size`.
import type { CSSProperties, ReactNode } from 'react'
import { useCurrentFrame } from 'remotion'
import { C, F } from '../styles/theme'
import { boilId, pop, wobble } from './anim'
import { Sfx } from './PaperBackground'

const I = C.ink
const S = 6

export type PropName = 'bill' | 'calendar' | 'milk' | 'bin' | 'aircond' | 'fridge' | 'receipt' | 'coins' | 'bell' | 'house' | 'question' | 'head' | 'clock' | 'phoneDoodle' | 'warranty' | 'family'

function Bill() {
  return (
    <g>
      <path d="M 40 14 L 160 14 L 160 186 L 148 176 L 136 186 L 124 176 L 112 186 L 100 176 L 88 186 L 76 176 L 64 186 L 52 176 L 40 186 Z" fill="#fff" stroke={I} strokeWidth={S} strokeLinejoin="round" />
      <rect x={54} y={30} width={44} height={22} rx={4} fill={C.red} />
      <text x={76} y={47} textAnchor="middle" fontFamily={F.bold} fontSize={16} fill="#fff">TNB</text>
      {[70, 88, 106].map((y) => <line key={y} x1={56} y1={y} x2={144} y2={y} stroke="#b9bcc6" strokeWidth={5} strokeLinecap="round" />)}
      <text x={100} y={150} textAnchor="middle" fontFamily={F.marker} fontSize={26} fill={I}>RM187</text>
    </g>
  )
}

function Calendar() {
  return (
    <g>
      <rect x={22} y={34} width={156} height={150} rx={12} fill="#fff" stroke={I} strokeWidth={S} />
      <rect x={22} y={34} width={156} height={38} rx={10} fill={C.red} stroke={I} strokeWidth={S} />
      {[56, 100, 144].map((x) => <rect key={x} x={x - 5} y={20} width={10} height={28} rx={5} fill={I} />)}
      {[0, 1, 2, 3].map((r) => [0, 1, 2, 3, 4].map((c) => {
        const x = 42 + c * 29
        const y = 92 + r * 23
        const crossed = r * 5 + c < 9
        return crossed ? <path key={`${r}${c}`} d={`M ${x - 8} ${y - 7} L ${x + 8} ${y + 7} M ${x + 8} ${y - 7} L ${x - 8} ${y + 7}`} stroke={C.red} strokeWidth={4} strokeLinecap="round" /> : <circle key={`${r}${c}`} cx={x} cy={y} r={4} fill="#b9bcc6" />
      }))}
    </g>
  )
}

function Milk() {
  return (
    <g>
      <path d="M 60 60 L 100 22 L 140 60 L 140 186 L 60 186 Z" fill="#fff" stroke={I} strokeWidth={S} strokeLinejoin="round" />
      <path d="M 60 60 L 140 60" stroke={I} strokeWidth={S} />
      <path d="M 86 36 L 114 36" stroke={I} strokeWidth={S} strokeLinecap="round" />
      <rect x={60} y={96} width={80} height={46} fill={C.blue} stroke={I} strokeWidth={S} />
      <text x={100} y={128} textAnchor="middle" fontFamily={F.bold} fontSize={22} fill="#fff">SUSU</text>
    </g>
  )
}

function Bin() {
  return (
    <g>
      <path d="M 50 62 L 150 62 L 138 186 L 62 186 Z" fill="#7a9a85" stroke={I} strokeWidth={S} strokeLinejoin="round" />
      <rect x={38} y={44} width={124} height={22} rx={8} fill="#5f7f68" stroke={I} strokeWidth={S} />
      <rect x={84} y={28} width={32} height={18} rx={6} fill="none" stroke={I} strokeWidth={S} />
      {[82, 100, 118].map((x) => <line key={x} x1={x} y1={84} x2={x - 2} y2={168} stroke={I} strokeWidth={5} strokeLinecap="round" opacity={0.6} />)}
      <path d="M 70 44 Q 90 10 112 30 Q 130 8 148 40" fill="#4a4f5c" stroke={I} strokeWidth={5} />
    </g>
  )
}

function Aircond() {
  return (
    <g>
      <rect x={14} y={50} width={172} height={74} rx={16} fill="#fff" stroke={I} strokeWidth={S} />
      <line x1={30} y1={100} x2={170} y2={100} stroke={I} strokeWidth={5} />
      <line x1={34} y1={112} x2={166} y2={112} stroke="#b9bcc6" strokeWidth={4} />
      <circle cx={162} cy={70} r={5} fill={C.teal} />
      {/* dust and cobweb */}
      {[[40, 140], [80, 150], [130, 146], [60, 160], [110, 166]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={4} fill="#a39a85" />)}
      <path d="M 14 50 L 50 50 M 14 50 L 14 86 M 14 50 L 40 76 M 22 58 Q 30 64 22 70 M 30 50 Q 30 62 14 66" stroke="#8a8a8a" strokeWidth={2.5} fill="none" />
    </g>
  )
}

function Fridge() {
  return (
    <g>
      <rect x={42} y={8} width={116} height={184} rx={14} fill="#eef2f5" stroke={I} strokeWidth={S} />
      <line x1={42} y1={74} x2={158} y2={74} stroke={I} strokeWidth={S} />
      <line x1={140} y1={30} x2={140} y2={58} stroke={I} strokeWidth={S} strokeLinecap="round" />
      <line x1={140} y1={92} x2={140} y2={140} stroke={I} strokeWidth={S} strokeLinecap="round" />
      <rect x={58} y={20} width={34} height={40} fill={C.stickyYellow} stroke={I} strokeWidth={3} transform="rotate(-6 75 40)" />
      <rect x={58} y={88} width={40} height={50} fill="#fff" stroke={I} strokeWidth={3} transform="rotate(4 78 113)" />
      <rect x={64} y={146} width={36} height={36} fill={C.stickyPink} stroke={I} strokeWidth={3} transform="rotate(-8 82 164)" />
      <rect x={104} y={110} width={28} height={36} fill={C.stickyBlue} stroke={I} strokeWidth={3} transform="rotate(9 118 128)" />
      {[[74, 22], [78, 90], [82, 148], [118, 112]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={5} fill={C.red} stroke={I} strokeWidth={2} />)}
    </g>
  )
}

function Receipt() {
  return (
    <g>
      <path d="M 52 10 L 148 10 L 148 190 L 136 182 L 124 190 L 112 182 L 100 190 L 88 182 L 76 190 L 64 182 L 52 190 Z" fill="#fff" stroke={I} strokeWidth={S} strokeLinejoin="round" />
      <text x={100} y={38} textAnchor="middle" fontFamily={F.print} fontSize={20} fill={I}>MYDIN</text>
      {[56, 74, 92, 110].map((y, i) => (
        <g key={y}>
          <line x1={64} y1={y} x2={104} y2={y} stroke="#b9bcc6" strokeWidth={5} strokeLinecap="round" />
          <line x1={118} y1={y} x2={136} y2={y} stroke="#b9bcc6" strokeWidth={5} strokeLinecap="round" opacity={i % 2 ? 0.6 : 1} />
        </g>
      ))}
      <line x1={64} y1={128} x2={136} y2={128} stroke={I} strokeWidth={3} strokeDasharray="6 6" />
      <text x={100} y={160} textAnchor="middle" fontFamily={F.marker} fontSize={22} fill={C.red}>RM286</text>
    </g>
  )
}

function Coins() {
  return (
    <g>
      {[0, 1, 2, 3].map((i) => <ellipse key={i} cx={70} cy={160 - i * 16} rx={44} ry={16} fill="#f2c14e" stroke={I} strokeWidth={S} />)}
      <rect x={96} y={70} width={92} height={56} rx={6} fill="#9fd3a8" stroke={I} strokeWidth={S} transform="rotate(-12 142 98)" />
      <text x={142} y={108} textAnchor="middle" fontFamily={F.bold} fontSize={24} fill={I} transform="rotate(-12 142 98)">RM</text>
    </g>
  )
}

function Bell() {
  return (
    <g>
      <path d="M 100 30 C 60 30 52 70 52 104 C 52 130 40 140 32 150 L 168 150 C 160 140 148 130 148 104 C 148 70 140 30 100 30 Z" fill="#f2c14e" stroke={I} strokeWidth={S} strokeLinejoin="round" />
      <circle cx={100} cy={24} r={9} fill="#f2c14e" stroke={I} strokeWidth={S} />
      <path d="M 82 154 Q 100 182 118 154" fill={I} />
      <path d="M 20 70 Q 10 96 22 120 M 180 70 Q 190 96 178 120" stroke={C.red} strokeWidth={6} fill="none" strokeLinecap="round" />
    </g>
  )
}

function House() {
  return (
    <g>
      <path d="M 24 96 L 100 26 L 176 96" fill="none" stroke={I} strokeWidth={S + 2} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M 40 90 L 40 186 L 160 186 L 160 90" fill="#f4e3c3" stroke={I} strokeWidth={S} strokeLinejoin="round" />
      <path d="M 24 96 L 100 26 L 176 96 Z" fill={C.red} stroke={I} strokeWidth={S} strokeLinejoin="round" />
      <rect x={84} y={128} width={34} height={58} fill={C.sage} stroke={I} strokeWidth={S} />
      <rect x={54} y={108} width={24} height={24} fill={C.stickyBlue} stroke={I} strokeWidth={4} />
      <rect x={126} y={108} width={24} height={24} fill={C.stickyBlue} stroke={I} strokeWidth={4} />
      <rect x={128} y={40} width={18} height={34} fill="#b0624d" stroke={I} strokeWidth={4} />
    </g>
  )
}

function Question() {
  return <text x={100} y={168} textAnchor="middle" fontFamily={F.marker} fontSize={180} fill={C.red} stroke={I} strokeWidth={3}>?</text>
}

function Head() {
  return (
    <g>
      <circle cx={100} cy={110} r={70} fill={C.skin} stroke={I} strokeWidth={S} />
      <path d="M 40 100 C 40 40 160 40 160 100 C 140 80 60 80 40 100 Z" fill="#2a2a33" stroke={I} strokeWidth={S} />
      {[[70, 40], [110, 26], [150, 46]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={14 - i * 2} fill="#fff" stroke={I} strokeWidth={4} />)}
      <circle cx={80} cy={118} r={6} fill={I} />
      <circle cx={120} cy={118} r={6} fill={I} />
      <path d="M 84 150 Q 100 140 116 150" stroke={I} strokeWidth={5} fill="none" strokeLinecap="round" />
    </g>
  )
}

function Clock() {
  return (
    <g>
      <circle cx={100} cy={104} r={76} fill="#fff" stroke={I} strokeWidth={S} />
      <line x1={100} y1={104} x2={100} y2={58} stroke={I} strokeWidth={S} strokeLinecap="round" />
      <line x1={100} y1={104} x2={134} y2={120} stroke={C.red} strokeWidth={S} strokeLinecap="round" />
      <circle cx={100} cy={104} r={7} fill={I} />
      <path d="M 44 34 L 30 20 M 156 34 L 170 20" stroke={I} strokeWidth={S} strokeLinecap="round" />
    </g>
  )
}

function PhoneDoodle() {
  return (
    <g>
      <rect x={56} y={14} width={88} height={172} rx={16} fill={C.navy} stroke={I} strokeWidth={S} />
      <rect x={66} y={30} width={68} height={140} rx={6} fill={C.appBg} />
      <rect x={74} y={40} width={50} height={14} rx={3} fill={C.sage} />
      {[64, 84, 104, 124].map((y) => <rect key={y} x={74} y={y} width={50} height={12} rx={3} fill={C.sageLight} />)}
    </g>
  )
}

function Warranty() {
  return (
    <g>
      <rect x={30} y={20} width={140} height={170} rx={8} fill="#fff" stroke={I} strokeWidth={S} />
      <text x={100} y={56} textAnchor="middle" fontFamily={F.bold} fontSize={18} fill={I}>WARANTI</text>
      {[76, 94, 112].map((y) => <line key={y} x1={48} y1={y} x2={152} y2={y} stroke="#b9bcc6" strokeWidth={5} strokeLinecap="round" />)}
      <circle cx={130} cy={150} r={26} fill={C.red} stroke={I} strokeWidth={4} />
      <path d="M 118 150 L 128 160 L 144 140" stroke="#fff" strokeWidth={6} fill="none" strokeLinecap="round" />
    </g>
  )
}

function Family() {
  const heads: [number, string, string][] = [[52, C.skin, '#2a2a33'], [100, C.skin, C.accent], [148, C.skin, '#3a2b22']]
  return (
    <g>
      {heads.map(([x, skin, hair], i) => (
        <g key={i}>
          <circle cx={x} cy={110} r={i === 2 ? 30 : 36} fill={skin} stroke={I} strokeWidth={S} />
          <path d={`M ${x - 36} ${106} C ${x - 36} ${66} ${x + 36} ${66} ${x + 36} ${106} C ${x + 20} ${92} ${x - 20} ${92} ${x - 36} ${106} Z`} fill={hair} stroke={I} strokeWidth={4} />
        </g>
      ))}
    </g>
  )
}

const DRAW: Record<PropName, () => ReactNode> = { bill: Bill, calendar: Calendar, milk: Milk, bin: Bin, aircond: Aircond, fridge: Fridge, receipt: Receipt, coins: Coins, bell: Bell, house: House, question: Question, head: Head, clock: Clock, phoneDoodle: PhoneDoodle, warranty: Warranty, family: Family }

/** A hand-drawn prop that pops onto the page at `start` and gently wobbles. */
export function Prop({ name, x, y, size = 1, rotate = 0, start = 0, out, sound = true, style, swing = 1, seed = 0 }: {
  name: PropName; x: number; y: number; size?: number; rotate?: number; start?: number; out?: number; sound?: boolean; style?: CSSProperties; swing?: number; seed?: number
}) {
  const frame = useCurrentFrame()
  if (frame < start) return null
  const p = pop(frame, start, { damping: 10, stiffness: 170 })
  const o = out === undefined ? 1 : Math.max(0, 1 - (frame - out) / 8)
  const px = 200 * size
  return (
    <div style={{ position: 'absolute', left: x - px / 2, top: y - px / 2, width: px, height: px, transform: `scale(${p}) rotate(${rotate + wobble(frame, seed + x, 2.2 * swing)}deg)`, opacity: Math.min(1, o), filter: boilId(frame, 5), ...style }}>
      {sound && <Sfx name="pop" at={start} volume={0.25} />}
      <svg viewBox="0 0 200 200" width={px} height={px} style={{ overflow: 'visible' }}>
        {DRAW[name]()}
      </svg>
    </div>
  )
}
