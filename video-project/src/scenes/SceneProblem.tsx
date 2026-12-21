import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion'
import type { ReactNode } from 'react'
import { pop } from '../components/anim'
import { AnimatedArrow } from '../components/Draw'
import { CartoonCharacter } from '../components/CartoonCharacter'
import { Prop } from '../components/Illustrations'
import { DialogueBubble, HandwrittenText, Letters, Stamp, StickyNote } from '../components/Text'
import { sceneLines } from '../data/timeline'
import { C } from '../styles/theme'
import { Shell } from './SceneIntro'

/** A group of props that slides in at `from` and slides out at `to`. */
function Panel({ from, to, children }: { from: number; to: number; children: ReactNode }) {
  const frame = useCurrentFrame()
  if (frame < from - 1 || frame > to + 12) return null
  const p = pop(frame, from, { damping: 14, stiffness: 150 })
  const out = interpolate(frame, [to, to + 10], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
  return <AbsoluteFill style={{ transform: `translateX(${(1 - p) * 300 - out * 1200}px) rotate(${(1 - p) * 4}deg)`, opacity: Math.min(1, p * 2) }}>{children}</AbsoluteFill>
}

/** 0:20 — the messy household: bills, chores, milk, aircond, money. */
export function SceneProblem() {
  const L = sceneLines('problem')
  const s = (id: string) => L[id].local
  const mid = (id: string, f = 0.5) => L[id].local + Math.round(L[id].frames * f)
  const end = (id: string) => L[id].local + L[id].frames
  return (
    <Shell id="problem" paper="peach">
      {/* p1 — Bil TNB? */}
      <Panel from={s('p1')} to={s('p2')}>
        <Prop name="bill" x={560} y={860} size={2.5} rotate={-6} start={s('p1') + 6} />
        <Prop name="question" x={830} y={640} size={0.9} rotate={12} start={s('p1') + 14} />
        <Prop name="question" x={270} y={700} size={0.7} rotate={-14} start={s('p1') + 18} />
      </Panel>
      {/* p2 — bulan lepas? */}
      <Panel from={s('p2')} to={s('p3')}>
        <Prop name="calendar" x={420} y={840} size={2.2} rotate={-4} start={s('p2') + 4} />
        <div style={{ position: 'absolute', left: 560, top: 620, width: 460 }}>
          <HandwrittenText text="bulan lepas??" start={s('p2') + 10} size={84} color={C.blue} />
        </div>
        <Stamp text="LUPA!" x={760} y={1090} start={mid('p2', 0.55)} rotate={-10} size={92} />
      </Panel>
      {/* p3 — fridge, head, 3 calendars */}
      <Panel from={s('p3')} to={s('p4')}>
        <Prop name="fridge" x={260} y={860} size={2.5} start={s('p3') + 4} />
        <Prop name="head" x={760} y={720} size={1.5} start={mid('p3', 0.35)} />
        <Prop name="calendar" x={640} y={1080} size={0.95} rotate={-12} start={mid('p3', 0.62)} />
        <Prop name="calendar" x={790} y={1060} size={0.95} rotate={4} start={mid('p3', 0.66)} />
        <Prop name="calendar" x={940} y={1090} size={0.95} rotate={14} start={mid('p3', 0.7)} />
        <Stamp text="3 VERSI" x={790} y={1260} start={mid('p3', 0.8)} rotate={-6} size={66} color={C.blue} />
      </Panel>
      {/* p4 — whose turn for the rubbish? */}
      <Panel from={s('p4')} to={s('p6')}>
        <Prop name="bin" x={540} y={860} size={2.4} start={s('p4') + 4} />
        <Prop name="question" x={260} y={720} size={0.8} rotate={-10} start={s('p4') + 12} />
        <Prop name="question" x={830} y={760} size={0.8} rotate={12} start={s('p4') + 16} />
        <Stamp text="TAK PASTI" x={540} y={1170} start={mid('p5', 0.6)} rotate={-5} size={70} color={C.teal} />
      </Panel>
      {/* p6 — milk finished */}
      <Panel from={s('p6')} to={s('p7')}>
        <Prop name="milk" x={540} y={880} size={2.4} rotate={24} start={s('p6') + 4} />
        <Stamp text="HABIS!" x={790} y={650} start={s('p6') + 14} rotate={8} size={90} />
        <div style={{ position: 'absolute', left: 120, top: 1080 }}>
          <HandwrittenText text="tinggal kotak je..." start={mid('p6', 0.5)} size={70} color={C.blue} />
        </div>
      </Panel>
      {/* p7 — aircond service */}
      <Panel from={s('p7')} to={s('p8')}>
        <Prop name="aircond" x={540} y={760} size={3} start={s('p7') + 4} swing={0.4} />
        <StickyNote x={500} y={1000} w={430} rotate={4} color="yellow" start={mid('p7', 0.45)} size={46}>Servis terakhir:<br /><span style={{ color: C.red }}>???</span></StickyNote>
      </Panel>
      {/* p8 — who owes whom */}
      <Panel from={s('p8')} to={s('p9')}>
        <Prop name="receipt" x={330} y={830} size={2.1} rotate={-8} start={s('p8') + 4} />
        <Prop name="coins" x={760} y={860} size={1.9} start={s('p8') + 10} />
        <AnimatedArrow from={[420, 1070]} to={[700, 1060]} bend={0.35} start={mid('p8', 0.3)} color={C.orange} dashed />
        <AnimatedArrow from={[720, 1120]} to={[410, 1130]} bend={0.35} start={mid('p8', 0.4)} color={C.orange} dashed />
        <Stamp text="AGAK-AGAK JE" x={540} y={1250} start={mid('p8', 0.7)} rotate={-4} size={62} color={C.orange} />
      </Panel>
      {/* p9 — everything everywhere */}
      <Panel from={s('p9')} to={end('p9') + 40}>
        {(
          [
            ['bill', 170, 640, -14], ['calendar', 880, 620, 10], ['milk', 160, 1150, 22], ['bin', 900, 1160, -8],
            ['aircond', 540, 560, 4], ['receipt', 360, 1260, 12], ['coins', 720, 1270, -6], ['fridge', 900, 900, 6],
          ] as const
        ).map(([name, x, y, r], i) => (
          <Prop key={i} name={name} x={x} y={y} size={1.05} rotate={r} start={s('p9') + i * 3} sound={i % 3 === 0} />
        ))}
        <div style={{ position: 'absolute', left: 0, right: 0, top: 820, display: 'flex', justifyContent: 'center' }}>
          <Letters text="BERSEPAH!" size={190} color={C.red} start={mid('p9', 0.62)} style={{ WebkitTextStroke: `4px ${C.ink}` }} />
        </div>
      </Panel>

      <CartoonCharacter who="mama" x={230} y={1890} size={0.92} enter={{ at: s('p1') - 6, from: 'bottom' }} poses={[
        { at: 0, pose: 'talk' }, { at: s('p2'), pose: 'idle' }, { at: s('p4'), pose: 'talk' }, { at: s('p5'), pose: 'idle' },
        { at: s('p6'), pose: 'talk' }, { at: s('p7'), pose: 'pointRight' }, { at: s('p8'), pose: 'idle' }, { at: s('p9'), pose: 'tired' },
      ]} />
      <CartoonCharacter who="ayah" x={850} y={1890} size={0.95} poses={[
        { at: 0, pose: 'idle' }, { at: s('p2'), pose: 'think' }, { at: s('p3'), pose: 'talk' }, { at: s('p4'), pose: 'idle' },
        { at: s('p6'), pose: 'shrug' }, { at: s('p7'), pose: 'idle' }, { at: s('p8'), pose: 'talk' }, { at: s('p9'), pose: 'tired' },
      ]} />
      <CartoonCharacter who="aiman" x={545} y={1900} size={0.9} enter={{ at: s('p5') - 8, from: 'bottom' }} exit={{ at: s('p6') + 4, to: 'bottom' }} poses={[{ at: 0, pose: 'shrug' }]} />
      <DialogueBubble x={600} y={1300} text="Saya ke??" start={s('p5') + 4} out={s('p6')} tail="left" />
      <DialogueBubble x={540} y={1330} text="Hah?" start={s('p2') + 2} out={s('p2') + 30} tail="right" size={40} rotate={4} />
    </Shell>
  )
}
