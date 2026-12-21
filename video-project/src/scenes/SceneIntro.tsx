import type { ReactNode } from 'react'
import { AbsoluteFill } from 'remotion'
import { AnimatedArrow } from '../components/Draw'
import { CartoonCharacter, SceneFrom } from '../components/CartoonCharacter'
import { Prop } from '../components/Illustrations'
import { PaperBackground } from '../components/PaperBackground'
import { HandwrittenText, Stamp, StickyNote } from '../components/Text'
import type { Paper } from '../data/script'
import { sceneLines, sceneTiming, type TimedScene } from '../data/timeline'
import { C, F } from '../styles/theme'

/** Common wrapper: paper background + scene start for lip-sync. */
export function Shell({ id, paper, children }: { id: TimedScene['id']; paper?: Paper; children: ReactNode }) {
  return (
    <SceneFrom.Provider value={sceneTiming(id).from}>
      <AbsoluteFill>
        {paper && <PaperBackground paper={paper} />}
        {children}
      </AbsoluteFill>
    </SceneFrom.Provider>
  )
}

/** 0:00 — hook question on a notebook page. */
export function SceneIntro() {
  const L = sceneLines('intro')
  const i1 = L.i1.local
  const i2 = L.i2.local
  const i3 = L.i3.local
  return (
    <Shell id="intro" paper="notebook">
      <div style={{ position: 'absolute', left: 170, top: 470, width: 860 }}>
        <HandwrittenText text="Rumah... atau" start={4} size={110} cps={16} />
        <HandwrittenText text="*PEJABAT?*" start={4 + 26} size={150} cps={12} font={F.marker} style={{ marginTop: -6, marginLeft: 120 }} />
      </div>
      <Prop name="house" x={540} y={1020} size={2.3} start={i1 + 8} />
      <Stamp text="TAKDE BOS!" x={560} y={1310} start={i1 + Math.round(L.i1.frames * 0.72)} rotate={-7} size={78} />
      {/* everyone busy, nobody knows who does what */}
      <StickyNote x={70} y={760} w={250} rotate={-8} color="yellow" start={i2 + 4} size={50}>Bil?</StickyNote>
      <StickyNote x={770} y={800} w={250} rotate={7} color="pink" start={i2 + 12} size={50}>Sampah?</StickyNote>
      <StickyNote x={60} y={1140} w={250} rotate={5} color="blue" start={i2 + 20} size={50}>Susu?</StickyNote>
      <StickyNote x={790} y={1150} w={230} rotate={-6} color="green" start={i2 + 28} size={50}>Servis?</StickyNote>
      <CartoonCharacter who="ayah" x={840} y={1890} size={0.95} enter={{ at: i3 - 14, from: 'right' }} poses={[{ at: 0, pose: 'idle' }, { at: i3 + 12, pose: 'wave' }, { at: i3 + Math.round(L.i3.frames * 0.6), pose: 'talk' }]} />
      <div style={{ position: 'absolute', left: 150, top: 1560 }}>
        <HandwrittenText text="ini saya!" start={i3 + 16} size={86} color={C.blue} cps={14} />
      </div>
      <AnimatedArrow from={[430, 1640]} to={[640, 1520]} bend={-0.3} start={i3 + 28} color={C.blue} />
    </Shell>
  )
}
