import { useCurrentFrame } from 'remotion'
import { ease } from '../components/anim'
import { Checkmark } from '../components/Draw'
import { CartoonCharacter } from '../components/CartoonCharacter'
import { LogoCard, Sparkles } from '../components/Paper'
import { HandwrittenText, Stamp, StickyNote } from '../components/Text'
import { CTA } from '../data/script'
import { sceneLines } from '../data/timeline'
import { C, F } from '../styles/theme'
import { Shell } from './SceneIntro'

/** 2:20 — benefits, logo, closing line. */
export function SceneConclusion() {
  const frame = useCurrentFrame()
  const L = sceneLines('conclusion')
  const { c1, c2, c3, c4 } = L
  const m = (l: typeof c1, f: number) => l.local + Math.round(l.frames * f)
  const listOut = 1 - ease(frame, c4.local - 6, 10)
  const items = [
    { text: 'Kurang *lupa*', at: m(c3, 0.0) },
    { text: 'Kurang *gaduh*', at: m(c3, 0.3) },
    { text: 'Lebih masa untuk ~keluarga~', at: m(c3, 0.58) },
  ]
  return (
    <Shell id="conclusion" paper="notebook">
      <Stamp text="DAH BAYAR ✓" x={540} y={760} start={m(c2, 0.15)} size={84} rotate={-7} color={C.teal} out={c3.local - 4} />
      <div style={{ opacity: listOut }}>
        {items.map((it, i) => (
          <div key={i} style={{ position: 'absolute', left: 230, top: 560 + i * 190, width: 820 }}>
            <HandwrittenText text={it.text} start={it.at + 4} size={i === 2 ? 84 : 100} cps={20} />
          </div>
        ))}
        {items.map((it, i) => (
          <Checkmark key={i} x={110} y={575 + i * 190} size={90} start={it.at} />
        ))}
      </div>
      <LogoCard x={540} y={860} start={c4.local + 2} scale={0.95} tagline={<div style={{ fontFamily: F.hand, fontSize: 76, color: C.ink, marginTop: 4 }}>{CTA.tagline}</div>} />
      <Sparkles x={540} y={860} start={c4.local + 8} r={470} />
      <StickyNote x={240} y={1110} w={600} rotate={-3} color="yellow" start={m(c4, 0.6)} size={46}>Cuba sekarang:<br /><span style={{ color: C.blue }}>{CTA.url}</span></StickyNote>

      <CartoonCharacter who="mama" x={230} y={1890} size={0.92} enter={{ at: c1.local - 8, from: 'bottom' }} poses={[
        { at: 0, pose: 'talk' }, { at: c2.local, pose: 'idle' }, { at: c4.local + 10, pose: 'cheer' },
      ]} />
      <CartoonCharacter who="ayah" x={850} y={1890} size={0.95} enter={{ at: c1.local + 6, from: 'right' }} poses={[
        { at: 0, pose: 'idle' }, { at: c2.local, pose: 'phone' }, { at: c3.local, pose: 'talk' }, { at: c4.local + 10, pose: 'wave' },
      ]} />
    </Shell>
  )
}
