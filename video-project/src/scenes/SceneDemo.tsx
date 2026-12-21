import type { ReactNode } from 'react'
import { Sequence, useCurrentFrame } from 'remotion'
import { ease } from '../components/anim'
import { AnimatedArrow, Checkmark, MarkerHighlight, ScribbleCircle } from '../components/Draw'
import { CartoonCharacter, type Pose } from '../components/CartoonCharacter'
import { Prop } from '../components/Illustrations'
import { PaperTransition, PhotoCard, TapeLabel } from '../components/Paper'
import { PaperBackground, Sfx } from '../components/PaperBackground'
import { PhoneMockup, screenPoint, TapRipple, type PhoneGeom, type ScreenKey } from '../components/PhoneMockup'
import { DialogueBubble, Stamp, StickyNote } from '../components/Text'
import type { Paper } from '../data/script'
import { sceneLines, type TimedLine } from '../data/timeline'
import { C } from '../styles/theme'
import { Shell } from './SceneIntro'

const LEAD = 6 // visuals start a touch before the voice
const MAIN: PhoneGeom = { x: 400, y: 490, width: 600, rotate: -2 }
const SMALL_A: PhoneGeom = { x: 290, y: 560, width: 440, rotate: -5 }
const SMALL_B: PhoneGeom = { x: 790, y: 610, width: 440, rotate: 5 }

const pt = (g: PhoneGeom, x: number, y: number) => screenPoint(g, x, y)

interface Feat { id: string; at: number; len: number; line: TimedLine; m: (f: number) => number }

/** Timing for the features of one page (relative to the page start). */
function useFeats(ids: string[]) {
  const L = sceneLines('demo')
  const start = L[ids[0]].local - LEAD
  const all = Object.values(L)
  const feats: Feat[] = ids.map((id) => {
    const line = L[id]
    const at = line.local - LEAD - start
    const nextLine = all[all.findIndex((l) => l.id === id) + 1]
    const end = nextLine ? nextLine.local - LEAD - start : line.local + line.frames + 40 - start
    return { id, at, len: end - at, line, m: (f: number) => LEAD + Math.round(line.frames * f) }
  })
  const len = feats[feats.length - 1].at + feats[feats.length - 1].len
  return { start, len, feats, byId: Object.fromEntries(feats.map((f) => [f.id, f])) as Record<string, Feat> }
}

/** Overlay inside the phone screen (app CSS pixels), shown during one feature. */
function In({ f, children }: { f: Feat; children: ReactNode }) {
  return <Sequence from={f.at} durationInFrames={f.len} layout="none">{children}</Sequence>
}

function Page({ paper, from, len, children }: { paper: Paper; from: number; len: number; children: ReactNode }) {
  return (
    <Sequence from={from} durationInFrames={len}>
      <PaperBackground paper={paper} />
      {children}
    </Sequence>
  )
}

function Narrator({ feats, poses, who = 'ayah', enterAt = 0 }: { feats: Feat[]; poses?: { at: number; pose: Pose }[]; who?: 'ayah'; enterAt?: number }) {
  const list = poses ?? feats.flatMap((f, i) => [{ at: f.at, pose: (i % 2 ? 'talk' : 'point') as Pose }])
  return <CartoonCharacter who={who} x={935} y={1905} size={0.78} poses={[{ at: 0, pose: 'idle' }, ...list]} enter={{ at: enterAt, from: 'bottom' }} />
}

// ── Page 1: dashboard, groceries (two phones), chores ────────────────────────
function Page1() {
  const { start, len, byId } = useFeats(['d1', 'd2', 'd3'])
  const { d1, d2, d3 } = byId
  const frame = useCurrentFrame()
  const toSmall = ease(frame, d2.at, 16)
  const toMain = ease(frame, d3.at, 16)
  const t = toSmall - toMain
  const gA: PhoneGeom = { x: MAIN.x + (SMALL_A.x - MAIN.x) * t, y: MAIN.y + (SMALL_A.y - MAIN.y) * t, width: MAIN.width + (SMALL_A.width - MAIN.width) * t, rotate: MAIN.rotate + (SMALL_A.rotate - MAIN.rotate) * t }
  const screens: { key: ScreenKey; at: number }[] = [{ key: 'dashboard', at: 0 }, { key: 'groceries', at: d2.at + 4 }, { key: 'chores', at: d3.at + 4 }]
  return (
    <Page paper="blue" from={start} len={len}>
      <PhoneMockup g={gA} screens={screens} enter={2} from="bottom">
        <In f={d1}>
          <ScribbleCircle x={18} y={274} w={170} h={132} start={d1.m(0.12)} color={C.teal} />
          <ScribbleCircle x={18} y={424} w={170} h={132} start={d1.m(0.38)} color={C.orange} seed={2} />
          <ScribbleCircle x={202} y={424} w={170} h={132} start={d1.m(0.62)} color={C.blue} seed={3} />
        </In>
        <In f={d2}>
          <ScribbleCircle x={16} y={92} w={55} h={24} start={d2.m(0.25)} />
          <MarkerHighlight x={20} y={512} w={300} h={50} start={d2.m(0.62)} />
        </In>
        <In f={d3}>
          <MarkerHighlight x={20} y={518} w={350} h={70} start={d3.m(0.1)} />
          <ScribbleCircle x={225} y={560} w={73} h={20} start={d3.m(0.5)} />
        </In>
      </PhoneMockup>

      {/* d1 — dashboard */}
      <Sequence from={d1.at} durationInFrames={d1.len}>
        <TapeLabel x={50} y={440} num={1} text="Dashboard" start={4} size={42} />
        <StickyNote x={730} y={610} w={300} rotate={5} color="green" start={d1.m(0.14)} size={44}>Kerja rumah</StickyNote>
        <AnimatedArrow from={[740, 700]} to={pt(MAIN, 192, 330)} start={d1.m(0.18)} color={C.teal} />
        <StickyNote x={750} y={880} w={240} rotate={-4} color="peach" start={d1.m(0.4)} size={48}>Bil</StickyNote>
        <AnimatedArrow from={[760, 960]} to={pt(MAIN, 150, 500)} bend={-0.2} start={d1.m(0.44)} color={C.orange} />
        <StickyNote x={740} y={1130} w={280} rotate={3} color="blue" start={d1.m(0.64)} size={46}>Belanja</StickyNote>
        <AnimatedArrow from={[745, 1200]} to={pt(MAIN, 330, 540)} bend={0.2} start={d1.m(0.68)} color={C.blue} />
      </Sequence>

      {/* d2 — shared grocery list on two phones */}
      <Sequence from={d2.at} durationInFrames={d2.len}>
        <PhoneMockup g={SMALL_B} screens={[{ key: 'groceries-siti', at: 0 }]} enter={6} from="right" exit={d2.len - 4}>
          <ScribbleCircle x={16} y={92} w={55} h={24} start={d2.m(0.27)} />
          <MarkerHighlight x={20} y={512} w={300} h={50} start={d2.m(0.48)} />
        </PhoneMockup>
        <TapeLabel x={50} y={430} num={2} text="Barang Dapur" start={4} size={42} />
        <TapeLabel x={90} y={510} text="AYAH" start={12} size={36} rotate={-6} />
        <TapeLabel x={650} y={560} text="MAMA" start={16} size={36} rotate={5} color="#fbe0c4" />
        <AnimatedArrow from={[780, 1640]} to={[330, 1610]} bend={-0.3} start={d2.m(0.5)} color={C.red} />
        <Stamp text="LIVE!" x={560} y={1760} start={d2.m(0.7)} size={80} rotate={-6} color={C.red} />
      </Sequence>

      {/* d3 — chores rota */}
      <Sequence from={d3.at} durationInFrames={d3.len}>
        <TapeLabel x={50} y={440} num={3} text="Kerja Rumah" start={10} size={42} />
        <StickyNote x={720} y={620} w={320} rotate={5} color="pink" start={d3.m(0.3)} size={44}>Aiman,<br />setiap hari!</StickyNote>
        <AnimatedArrow from={[730, 760]} to={pt(MAIN, 330, 545)} bend={0.25} start={d3.m(0.34)} />
        <CartoonCharacter who="aiman" x={930} y={1905} size={0.95} enter={{ at: d3.m(0.25), from: 'bottom' }} poses={[{ at: 0, pose: 'shrug' }, { at: d3.m(0.72), pose: 'cheer' }]} />
        <DialogueBubble x={640} y={1380} text="Ok la, ok la..." start={d3.m(0.72)} tail="right" size={40} />
      </Sequence>

      <Sequence from={0} durationInFrames={d2.at + 8} layout="none">
        <CartoonCharacter who="ayah" x={935} y={1905} size={0.78} enter={{ at: 8, from: 'bottom' }} exit={{ at: d2.at - 6, to: 'bottom' }} poses={[{ at: 0, pose: 'idle' }, { at: d1.m(0.1), pose: 'point' }]} />
      </Sequence>
    </Page>
  )
}

// ── Page 2: calendar, pantry, warranty + maintenance ────────────────────────
const G2: PhoneGeom = { x: 400, y: 490, width: 600, rotate: 2 }

function Ball() {
  return (
    <svg viewBox="0 0 200 200" width={150} height={150} style={{ position: 'absolute', left: 40, top: 10 }}>
      <circle cx={100} cy={100} r={80} fill="#fff" stroke={C.ink} strokeWidth={7} />
      <path d="M 100 62 L 136 88 L 122 130 L 78 130 L 64 88 Z" fill={C.ink} />
      <path d="M 100 62 L 100 22 M 136 88 L 174 76 M 122 130 L 146 164 M 78 130 L 54 164 M 64 88 L 26 76" stroke={C.ink} strokeWidth={6} />
    </svg>
  )
}

function Page2() {
  const { start, len, byId } = useFeats(['d4', 'd5', 'd6'])
  const { d4, d5, d6 } = byId
  const swap = d6.m(0.5)
  const screens: { key: ScreenKey; at: number }[] = [{ key: 'calendar', at: 0 }, { key: 'pantry', at: d5.at + 4 }, { key: 'inventory-detail', at: d6.at + 4 }, { key: 'maintenance', at: d6.at + swap }]
  return (
    <Page paper="peach" from={start} len={len}>
      <PhoneMockup g={G2} screens={screens} enter={10} from="left">
        <In f={d4}>
          <ScribbleCircle x={16} y={680} w={358} h={52} start={d4.m(0.55)} />
        </In>
        <In f={d5}>
          <ScribbleCircle x={18} y={492} w={354} h={100} start={d5.m(0.12)} color={C.red} />
          <MarkerHighlight x={16} y={600} w={358} h={26} start={d5.m(0.45)} color="rgba(233,166,106,0.55)" />
        </In>
        <In f={d6}>
          <ScribbleCircle x={37} y={572} w={129} h={24} start={d6.m(0.18)} color={C.teal} out={swap - 8} />
          <Sequence from={swap} layout="none">
            <ScribbleCircle x={22} y={462} w={346} h={130} start={14} color={C.orange} />
          </Sequence>
        </In>
      </PhoneMockup>

      <Sequence from={d4.at} durationInFrames={d4.len}>
        <TapeLabel x={50} y={440} num={4} text="Kalendar" start={12} size={42} />
        <PhotoCard x={735} y={560} w={230} h={170} rotate={6} start={d4.m(0.15)} caption="PIBG"><Prop name="house" x={115} y={90} size={0.8} sound={false} /></PhotoCard>
        <PhotoCard x={720} y={870} w={230} h={170} rotate={-5} start={d4.m(0.3)} caption="Kenduri" bg="#f6e2cf"><Prop name="family" x={115} y={80} size={1} sound={false} /></PhotoCard>
        <PhotoCard x={745} y={1180} w={230} h={170} rotate={4} start={d4.m(0.45)} caption="Bola" bg="#dcefd8"><Ball /></PhotoCard>
        <AnimatedArrow from={[730, 1330]} to={pt(G2, 300, 720)} bend={-0.25} start={d4.m(0.6)} />
      </Sequence>

      <Sequence from={d5.at} durationInFrames={d5.len}>
        <TapeLabel x={50} y={440} num={5} text="Stok Dapur" start={4} size={42} />
        <Stamp text="LUPUT!" x={860} y={700} start={d5.m(0.2)} size={66} rotate={8} />
        <StickyNote x={730} y={900} w={300} rotate={-5} color="peach" start={d5.m(0.5)} size={46}>Guna<br />dulu!</StickyNote>
        <AnimatedArrow from={[735, 990]} to={pt(G2, 360, 612)} bend={0.2} start={d5.m(0.55)} color={C.orange} />
        <Prop name="milk" x={890} y={1260} size={0.9} rotate={-8} start={d5.m(0.62)} />
      </Sequence>

      <Sequence from={d6.at} durationInFrames={d6.len}>
        <TapeLabel x={50} y={440} num={6} text="Waranti & Servis" start={4} size={42} />
        <StickyNote x={735} y={640} w={300} rotate={4} color="green" start={d6.m(0.2)} size={42} out={swap}>Waranti<br />sampai 2028</StickyNote>
        <AnimatedArrow from={[740, 740]} to={pt(G2, 170, 584)} start={d6.m(0.24)} color={C.teal} out={swap} />
        <Prop name="aircond" x={880} y={760} size={1.1} start={swap + 8} />
        <StickyNote x={725} y={930} w={310} rotate={-4} color="yellow" start={swap + 14} size={42}>Ingatkan<br />7 hari awal</StickyNote>
        <AnimatedArrow from={[735, 1020]} to={pt(G2, 370, 530)} bend={0.3} start={swap + 18} color={C.orange} />
      </Sequence>

      <Narrator feats={[d4, d5, d6]} enterAt={14} />
    </Page>
  )
}

// ── Page 3: bills, expenses, invite code, notifications ─────────────────────
const G3: PhoneGeom = { x: 400, y: 490, width: 600, rotate: -2 }

function Page3() {
  const { start, len, byId } = useFeats(['d7', 'd8', 'd9', 'd10'])
  const { d7, d8, d9, d10 } = byId
  const screens: { key: ScreenKey; at: number }[] = [{ key: 'bills', at: 0 }, { key: 'expenses', at: d8.at + 4 }, { key: 'invite-code', at: d9.at + 4 }, { key: 'notifications', at: d10.at + 4 }]
  const tap = d7.m(0.68)
  return (
    <Page paper="graph" from={start} len={len}>
      <PhoneMockup g={G3} screens={screens} enter={10} from="right">
        <In f={d7}>
          <MarkerHighlight x={20} y={470} w={350} h={70} start={d7.m(0.12)} />
          <ScribbleCircle x={29} y={296} w={92} h={50} start={d7.m(0.4)} color={C.orange} />
          <TapRipple x={262} y={563} at={tap} />
        </In>
        <In f={d8}>
          <MarkerHighlight x={20} y={490} w={350} h={60} start={d8.m(0.15)} />
          <ScribbleCircle x={265} y={290} w={110} h={62} start={d8.m(0.55)} color={C.teal} />
        </In>
        <In f={d9}>
          <ScribbleCircle x={80} y={358} w={230} h={44} start={d9.m(0.35)} />
        </In>
        <In f={d10}>
          <ScribbleCircle x={30} y={124} w={290} h={36} start={d10.m(0.45)} />
          <ScribbleCircle x={30} y={232} w={290} h={36} start={d10.m(0.6)} color={C.orange} seed={4} />
        </In>
      </PhoneMockup>

      <Sequence from={d7.at} durationInFrames={d7.len}>
        <TapeLabel x={50} y={440} num={7} text="Bil" start={12} size={42} />
        <StickyNote x={740} y={620} w={290} rotate={5} color="yellow" start={d7.m(0.4)} size={42}>Tarikh akhir:<br /><span style={{ color: C.red }}>2 hari lagi</span></StickyNote>
        <AnimatedArrow from={[745, 690]} to={pt(G3, 375, 500)} start={d7.m(0.44)} />
        <Checkmark x={760} y={1000} size={150} start={tap + 6} />
        <Stamp text="SIAP!" x={880} y={1260} start={tap + 12} size={78} rotate={-8} color={C.teal} />
      </Sequence>

      <Sequence from={d8.at} durationInFrames={d8.len}>
        <TapeLabel x={50} y={440} num={8} text="Belanja" start={4} size={42} />
        <StickyNote x={735} y={620} w={300} rotate={-4} color="blue" start={d8.m(0.2)} size={42}>Bahagi<br />sama rata</StickyNote>
        <AnimatedArrow from={[745, 730]} to={pt(G3, 372, 520)} bend={0.25} start={d8.m(0.24)} color={C.blue} />
        <Prop name="coins" x={880} y={1040} size={1.2} start={d8.m(0.55)} />
        <Stamp text="SAMPAI KE SEN" x={820} y={1330} start={d8.m(0.75)} size={50} rotate={-6} color={C.red} />
      </Sequence>

      <Sequence from={d9.at} durationInFrames={d9.len}>
        <TapeLabel x={50} y={440} num={9} text="Ahli Keluarga" start={4} size={42} />
        <StickyNote x={740} y={620} w={290} rotate={5} color="pink" start={d9.m(0.2)} size={44}>Untuk<br />Tok Wan</StickyNote>
        <AnimatedArrow from={[745, 720]} to={pt(G3, 312, 380)} bend={0.2} start={d9.m(0.4)} />
        <Prop name="family" x={880} y={1040} size={1.2} start={d9.m(0.5)} />
        <DialogueBubble x={600} y={1180} text="Kongsi kat WhatsApp" start={d9.m(0.65)} tail="left" size={36} />
      </Sequence>

      <Sequence from={d10.at} durationInFrames={d10.len}>
        <TapeLabel x={50} y={440} num={10} text="Notifikasi" start={4} size={42} />
        <Prop name="bell" x={880} y={760} size={1.3} start={d10.m(0.1)} swing={4} />
        <Sfx name="ding" at={d10.m(0.12)} />
        <Sfx name="ding" at={d10.m(0.46)} volume={0.3} />
        <StickyNote x={730} y={960} w={300} rotate={-5} color="yellow" start={d10.m(0.5)} size={42}>Takde lagi<br />terlupa!</StickyNote>
      </Sequence>

      <Narrator feats={[d7, d8, d9, d10]} enterAt={14} />
    </Page>
  )
}

/** 1:15 — feature tour with real RumahKu screens. */
export function SceneDemo() {
  const p2 = useFeats(['d4', 'd5', 'd6'])
  const p3 = useFeats(['d7', 'd8', 'd9', 'd10'])
  return (
    <Shell id="demo">
      <Page1 />
      <Page2 />
      <Page3 />
      <PaperTransition at={p2.start} variant="page" />
      <PaperTransition at={p3.start} variant="page" />
    </Shell>
  )
}
