import { interpolate, useCurrentFrame } from 'remotion'
import { ease } from '../components/anim'
import { AnimatedArrow } from '../components/Draw'
import { CartoonCharacter } from '../components/CartoonCharacter'
import { Prop, type PropName } from '../components/Illustrations'
import { LogoCard, Sparkles } from '../components/Paper'
import { PhoneMockup, type PhoneGeom } from '../components/PhoneMockup'
import { Sfx } from '../components/PaperBackground'
import { HandwrittenText, Stamp } from '../components/Text'
import { sceneLines } from '../data/timeline'
import { C, F } from '../styles/theme'
import { Shell } from './SceneIntro'

/** Member avatar badge in the app's style (initials on a coloured circle). */
function Avatar({ x, y, initials, color, start, label }: { x: number; y: number; initials: string; color: string; start: number; label: string }) {
  const frame = useCurrentFrame()
  if (frame < start) return null
  const p = ease(frame, start, 10)
  return (
    <div style={{ position: 'absolute', left: x - 70, top: y - 70, width: 140, textAlign: 'center', transform: `scale(${0.4 + p * 0.6})`, opacity: p }}>
      <Sfx name="pop" at={start} volume={0.25} />
      <div style={{ width: 140, height: 140, borderRadius: '50%', background: color, border: `6px solid ${C.ink}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: F.brand, fontWeight: 800, fontSize: 52, color: '#fff', boxShadow: `6px 6px 0 ${C.ink}` }}>{initials}</div>
      <div style={{ fontFamily: F.hand, fontSize: 52, color: C.ink, marginTop: 6 }}>{label}</div>
    </div>
  )
}

/** A prop that flies from the edge of the page into the phone and shrinks away. */
function FlyIn({ name, from, to, start, rotate }: { name: PropName; from: [number, number]; to: [number, number]; start: number; rotate: number }) {
  const frame = useCurrentFrame()
  if (frame < start) return null
  const p = ease(frame, start + 10, 18)
  if (p >= 1) return null
  const x = interpolate(p, [0, 1], [from[0], to[0]])
  const y = interpolate(p, [0, 1], [from[1], to[1]]) - Math.sin(p * Math.PI) * 120
  return <Prop name={name} x={x} y={y} size={1.1 * (1 - p * 0.85)} rotate={rotate + p * 180} start={start} sound={false} />
}

/** 0:55 — meet RumahKu. */
export function SceneAppIntro() {
  const frame = useCurrentFrame()
  const L = sceneLines('appIntro')
  const a1 = L.a1.local
  const a2 = L.a2.local
  const a3 = L.a3.local
  const reveal = a1 + Math.round(L.a1.frames * 0.55)
  const g: PhoneGeom = { x: 540, y: 520, width: 470, rotate: -3 }
  const center: [number, number] = [540, 1000]
  return (
    <Shell id="appIntro" paper="sage">
      <div style={{ opacity: 1 - ease(frame, a2 - 4, 8) }}>
        <LogoCard x={540} y={900} start={reveal} />
        <Sparkles x={540} y={900} start={reveal + 4} r={430} />
      </div>
      <PhoneMockup g={g} screens={[{ key: 'dashboard', at: 0 }]} enter={a2 + 2} from="bottom" />
      <Avatar x={150} y={760} initials="AH" color="#789780" start={a2 + Math.round(L.a2.frames * 0.55)} label="Ayah" />
      <Avatar x={935} y={840} initials="SA" color="#E9A66A" start={a2 + Math.round(L.a2.frames * 0.62)} label="Mama" />
      <Avatar x={150} y={1220} initials="AI" color="#6f95b6" start={a2 + Math.round(L.a2.frames * 0.69)} label="Aiman" />
      <AnimatedArrow from={[230, 800]} to={[330, 860]} start={a2 + Math.round(L.a2.frames * 0.6)} color={C.ink} dashed head={false} sound={false} />
      <AnimatedArrow from={[860, 880]} to={[760, 930]} start={a2 + Math.round(L.a2.frames * 0.67)} color={C.ink} dashed head={false} sound={false} />
      <AnimatedArrow from={[230, 1250]} to={[330, 1200]} start={a2 + Math.round(L.a2.frames * 0.74)} color={C.ink} dashed head={false} sound={false} />
      {(
        [
          ['bill', [-60, 600], -20], ['calendar', [1140, 640], 16], ['milk', [-60, 1400], 10], ['bin', [1140, 1380], -12], ['aircond', [540, 1980], 0], ['receipt', [1140, 1050], 20],
        ] as const
      ).map(([name, from, r], i) => (
        <FlyIn key={name} name={name} from={from as [number, number]} to={center} start={a3 + i * 5} rotate={r} />
      ))}
      <Sfx name="swoosh" at={a3 + 8} volume={0.35} />
      <Stamp text="SATU TEMPAT" x={540} y={1450} start={a3 + Math.round(L.a3.frames * 0.5)} rotate={-5} size={74} color={C.blue} />
      <div style={{ position: 'absolute', left: 90, top: 1560 }}>
        <HandwrittenText text="jom tengok!" start={a3 + Math.round(L.a3.frames * 0.72)} size={90} color={C.red} cps={16} />
      </div>
      <CartoonCharacter who="ayah" x={880} y={1890} size={0.9} enter={{ at: a1, from: 'right' }} poses={[
        { at: 0, pose: 'idle' }, { at: reveal, pose: 'point' }, { at: a2, pose: 'talk' }, { at: a3 + Math.round(L.a3.frames * 0.65), pose: 'wave' },
      ]} />
    </Shell>
  )
}
