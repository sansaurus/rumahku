import './film.css'
import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { LogoMark } from '@/components/brand/Logo'
import { Avatar, Card } from '@/components/ui'
import { AuthContext } from '@/features/auth/auth-context'
import { GroceryItemRow } from '@/features/groceries/GroceryItemRow'
import { HouseholdContext } from '@/features/households/household-context'
import { L, LANG } from './lang'
import { PEOPLE } from './people'

export const FPS = 30
const B = 0.5 // one beat at 120 BPM
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const lin = (t: number, at: number, d: number) => clamp((t - at) / d)
const out = (x: number) => 1 - (1 - x) ** 3
const inn = (x: number) => x ** 3
const io = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2)
const back = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2)
const mix = (a: number, b: number, x: number) => a + (b - a) * x
const person = (id: string) => PEOPLE.find((p) => p.id === id)!

// ── the four real app screens ────────────────────────────────────────────────
type Phone = 'mamaList' | 'ayahShop' | 'chores' | 'bills'
const SCREENS: Record<Phone, { src: string; w: number; h: number }> = {
  mamaList: { src: 'phone.html?me=mama&page=/groceries', w: 345, h: 420 },
  ayahShop: { src: 'phone.html?me=ayah&page=/groceries', w: 345, h: 420 },
  chores: { src: 'phone.html?me=mama&page=/chores', w: 360, h: 545 },
  bills: { src: 'phone.html?me=mama&page=/bills', w: 360, h: 545 },
}
const frames: Partial<Record<Phone, HTMLIFrameElement>> = {}
const film = (p: Phone) => (frames[p]!.contentWindow as any).film
;(window as any).__relay = (me: string, table: string, event: string, row: any) => {
  const other: Record<string, Phone> = { mama: 'ayahShop', ayah: 'mamaList' }
  if (table === 'grocery_items') relay.push({ to: other[me], table, event, row })
}
let relay: Array<{ to: Phone; table: string; event: string; row: any }> = []
const deliver = () => { relay.forEach((r) => film(r.to).emit(r.table, r.event, structuredClone(r.row))); relay = [] }

// scene 3 beats
const TYPE = L.type, T0 = 13 * B, ADD = 16 * B, SYNC = 16.5 * B, TICK = 19.5 * B, SYNC2 = 20 * B
const EACH = 33.5 * B, RUB = 27 * B, PAY = 31 * B, SPLIT = 32.5 * B
type Ev = { t: number; run: () => void }
const quick = 'input[aria-label="Quick add grocery item"]'
const EVENTS: Ev[] = [
  ...[...TYPE].map((_, i) => ({ t: T0 + i * (B / 4), run: () => film('mamaList').type(quick, TYPE.slice(0, i + 1)) })),
  { t: ADD, run: () => film('mamaList').click('button[type=submit]|Add') },
  { t: SYNC, run: deliver },
  { t: TICK, run: () => film('ayahShop').click(`button[role=checkbox][aria-label^="Mark ${L.milk}"]`) },
  { t: SYNC2, run: deliver },
  { t: RUB, run: () => film('chores').click(`button[role=checkbox][aria-label*="${L.rubbish}"]`) },
  { t: PAY, run: () => film('bills').click('button|Mark paid') },
  { t: SPLIT, run: () => film('bills').click('#pay-bill-form input[type=checkbox]') },
]
type Tap = { p: Phone; t: number; sel: string; x?: number }
const TAPS: Tap[] = [
  { p: 'mamaList', t: ADD, sel: 'button[type=submit]|Add' },
  { p: 'ayahShop', t: TICK, sel: `button[role=checkbox][aria-label^="Mark ${L.milk}"]` },
  { p: 'chores', t: RUB, sel: `button[role=checkbox][aria-label*="${L.rubbish}"]` },
  { p: 'bills', t: PAY, sel: 'button|Mark paid' },
  { p: 'bills', t: SPLIT, sel: '#pay-bill-form input[type=checkbox]' },
]
const spots = new Map<Tap, { x: number; y: number }>()
// page positions, measured in setup(): the quick-add bar and the first list group
const at = { add: 0, list: 0 }
const SCROLL: Record<Phone, (t: number) => number> = {
  mamaList: (t) => mix(at.add, at.list, io(lin(t, ADD + 0.05, 0.4))),
  ayahShop: () => at.list,
  chores: () => 214,
  bills: () => 214,
}

function Screen({ p, w, h, top = 0, t, style }: { p: Phone; w: number; h: number; top?: number; t: number; style?: CSSProperties }) {
  const s = w / SCREENS[p].w
  const tap = TAPS.find((x) => x.p === p && t >= x.t - 0.2 && t < x.t + 0.2)
  const spot = tap && spots.get(tap)
  const k = tap ? lin(t, tap.t - 0.2, 0.2) : 0, off = tap ? lin(t, tap.t, 0.2) : 0
  return (
    <div className="absolute overflow-hidden bg-canvas" style={{ width: w, height: h, borderRadius: 52, boxShadow: '0 0 0 10px #252b27, 0 50px 90px -30px rgb(37 43 39 / .45)', ...style }}>
      <iframe ref={(e) => { if (e) frames[p] = e }} src={`${SCREENS[p].src}&lang=${LANG}`} title={p} style={{ position: 'absolute', left: 0, top: -top * s, width: SCREENS[p].w, height: SCREENS[p].h, border: 0, transform: `scale(${s})`, transformOrigin: '0 0' }} />
      {spot && <span style={{ position: 'absolute', left: spot.x * s, top: (spot.y - top) * s, width: 120, height: 120, margin: -60, borderRadius: 99, background: 'rgb(37 43 39 / .28)', border: '4px solid rgb(255 255 255 / .8)', opacity: k * (1 - off), transform: `scale(${mix(1.5, 0.75, out(k)) + off * 0.9})` }} />}
    </div>
  )
}

// ── text ─────────────────────────────────────────────────────────────────────
const H: CSSProperties = { fontWeight: 800, letterSpacing: '-0.035em', lineHeight: 1.06 }
/** Lines rise in behind a mask; leave upward. */
function Rise({ t, at, end = 99, children, d = 0.36 }: { t: number; at: number; end?: number; children: ReactNode; d?: number }) {
  const y = t >= end - 0.2 ? -110 * inn(lin(t, end - 0.2, 0.2)) : 110 * (1 - out(lin(t, at, d)))
  return <span style={{ display: 'block', overflow: 'hidden', paddingBottom: '0.16em', marginBottom: '-0.16em' }}><span style={{ display: 'block', transform: `translateY(${y}%)` }}>{children}</span></span>
}
const Title = ({ y = 262, size = 100, children }: { y?: number; size?: number; children: ReactNode }) => <h1 className="absolute text-ink" style={{ ...H, left: 90, right: 60, top: y, fontSize: size }}>{children}</h1>

// ── scenes ───────────────────────────────────────────────────────────────────
function Bubble({ t, at, who, y, side = 'l', size = 88, tone = 'white', dotsFrom, children }: { t: number; at: number; who: string; y: number; side?: 'l' | 'r'; size?: number; tone?: 'white' | 'green' | 'orange'; dotsFrom?: number; children: ReactNode }) {
  const from = dotsFrom ?? at
  if (t < from) return null
  const p = person(who), typing = t < at
  const s = mix(0.6, 1, back(lin(t, typing ? from : at, 0.28)))
  const look = { white: 'bg-surface text-ink border-line-strong', green: 'bg-sage-800 text-white border-sage-800', orange: 'bg-accent-400 text-ink border-accent-400' }[tone]
  return (
    <div className="absolute flex items-end gap-5" style={{ top: y, [side === 'l' ? 'left' : 'right']: side === 'l' ? 70 : 100, flexDirection: side === 'l' ? 'row' : 'row-reverse', transformOrigin: side === 'l' ? '0 100%' : '100% 100%', transform: `scale(${s})`, opacity: lin(t, from, 0.08) }}>
      <span className="flex" style={{ zoom: 2.4 }}><Avatar name={p.name} color={p.color} size="md" /></span>
      <div>
        <p className="font-semibold text-ink-soft" style={{ fontSize: 34, margin: '0 26px 10px', textAlign: side === 'l' ? 'left' : 'right' }}>{p.name}</p>
        <div className={`border-3 shadow-pop ${look}`} style={{ ...H, fontSize: size, padding: '0.34em 0.5em 0.42em', borderRadius: 52, whiteSpace: 'nowrap', [side === 'l' ? 'borderBottomLeftRadius' : 'borderBottomRightRadius']: 12 }}>
          {typing ? <span className="flex items-center gap-4" style={{ height: '1.06em', width: '2em', justifyContent: 'center' }}>{[0, 1, 2].map((i) => <i key={i} className="rounded-full bg-ink" style={{ width: 20, height: 20, opacity: 0.35 + 0.65 * Math.max(0, Math.sin((t - from) * 12.57 - i)) }} />)}</span> : children}
        </div>
      </div>
    </div>
  )
}
function Hook({ t }: { t: number }) {
  return (
    <div className="absolute inset-0 bg-canvas" style={{ transform: `scale(${mix(1, 1.035, t / 4)})` }}>
      <Bubble t={t} at={-0.12} who="mama" y={262} size={L.hookSize} tone="green">{L.hook[0]}<br />{L.hook[1]}</Bubble>
      <Bubble t={t} at={2 * B} who="ayah" y={690} side="r" size={L.noSize}>{L.no}</Bubble>
      <Bubble t={t} at={3 * B} who="kakak" y={890} size={L.noSize}>{L.no}</Bubble>
      <Bubble t={t} at={4 * B} who="aiman" y={1090} side="r" size={L.noSize}>{L.no}</Bubble>
      <Bubble t={t} at={6 * B} dotsFrom={5 * B} who="ayah" y={1290} tone="orange">{L.had}</Bubble>
    </div>
  )
}

/** The real logo, drawn on: tile, then the house outline, then the leaves. */
function DrawnLogo({ t, at, size }: { t: number; at: number; size: number }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const [house, leafA, leafB] = [...ref.current!.querySelectorAll('path')]
    house.setAttribute('pathLength', '1'); house.style.strokeDasharray = t >= at + 0.45 ? 'none' : '1'; house.style.strokeDashoffset = String(1 - io(lin(t, at, 0.45)))
    ;[leafA, leafB].forEach((l, i) => { l.style.transformOrigin = '32px 47.5px'; l.style.transform = `scale(${back(lin(t, at + 0.4 + i * 0.08, 0.3))})` })
  })
  return <div ref={ref} style={{ width: size, height: size }}><LogoMark className="size-full rounded-[25%] ring-3 ring-white/15" /></div>
}
const Green = ({ children }: { children: ReactNode }) => (
  <div className="absolute inset-0 overflow-hidden bg-sage-800 text-white">
    <div className="absolute rounded-full bg-sage-700/60" style={{ right: -260, top: -260, width: 900, height: 900 }} />
    <div className="absolute rounded-full bg-sage-900/50" style={{ left: -260, bottom: -300, width: 1080, height: 1080 }} />
    {children}
  </div>
)
function Reveal({ t }: { t: number }) {
  return (
    <Green>
      <div className="absolute flex flex-col items-center text-center" style={{ left: 0, right: 0, top: 470 }}>
        <DrawnLogo t={t} at={3.85} size={400} />
        <p style={{ ...H, fontSize: 130, marginTop: 50 }}><Rise t={t} at={4}>RumahKu</Rise></p>
        <p style={{ ...H, fontSize: 92, marginTop: 60, fontWeight: 700 }}><Rise t={t} at={4.12}>{L.tag[0]}</Rise><Rise t={t} at={4.2}><span className="text-accent-400">{L.tag[1]}</span></Rise></p>
      </div>
    </Green>
  )
}

function Who({ t, at, id, where, y }: { t: number; at: number; id: string; where: string; y: number }) {
  const p = person(id), k = out(lin(t, at, 0.35))
  return <div className="absolute flex items-center gap-4" style={{ left: 100, top: y, opacity: k, transform: `translateY(${(1 - k) * 30}px)`, fontSize: 40 }}><span className="flex" style={{ zoom: 1.5 }}><Avatar name={p.name} color={p.color} size="md" /></span><b className="font-bold text-ink">{p.name}</b><span className="text-ink-soft">{where}</span></div>
}
const S3 = 6, S4 = 12, S5 = 15, S6 = 18, S7 = 21
function Groceries({ t }: { t: number }) {
  const gone = -1200 * inn(lin(t, S4 - 0.25, 0.25))
  const a = out(lin(t, S3 + 0.12, 0.45)), b = out(lin(t, S3 + 0.25, 0.45))
  const buzz = lin(t, SYNC, 0.4), nudge = t > SYNC && buzz < 1 ? Math.sin(buzz * 18) * 7 * (1 - buzz) : 0
  const on = t >= S3 - 0.05 && t < S4
  return (
    <div className="absolute inset-0" style={{ transform: `translateX(${on ? gone : 3000}px)` }}>
      <Title><Rise t={t} at={S3 + 0.1}>{L.list[0]}</Rise><Rise t={t} at={S3 + 0.2}>{L.list[1]}</Rise></Title>
      <Who t={t} at={S3 + 0.2} id="mama" where={L.home} y={490} />
      <Screen p="mamaList" t={t} top={64} w={840} h={380} style={{ left: 100, top: 596, transform: `translateY(${(1 - a) * 1400}px)` }} />
      <Who t={t} at={S3 + 0.35} id="ayah" where={L.shop} y={1016} />
      <Screen p="ayahShop" t={t} top={64} w={840} h={600} style={{ left: 100, top: 1108, transform: `translate(${nudge}px, ${(1 - b) * 1400}px)` }} />
    </div>
  )
}
function Pages({ t }: { t: number }) {
  const on = t >= S4 - 0.05 && t < S6
  const up = out(lin(t, S4, 0.45)), down = inn(lin(t, S6 - 0.28, 0.28)), swap = io(lin(t, S5 - 0.15, 0.35))
  const w = 780, h = 545 * (w / 360)
  return (
    <div className="absolute inset-0" style={{ transform: `translateX(${on ? 0 : 3000}px)` }}>
      <Title><Rise t={t} at={S4 + 0.05} end={S5}>{L.chore[0]}</Rise><Rise t={t} at={S4 + 0.15} end={S5}>{L.chore[1]}</Rise></Title>
      <Title><Rise t={t} at={S5 + 0.02}  end={S6 - 0.05}>{L.bill[0]}</Rise><Rise t={t} at={S5 + 0.12} end={S6 - 0.05}>{L.bill[1]}</Rise></Title>
      <div className="absolute overflow-hidden bg-canvas" style={{ left: 150, top: 530, width: w, height: h, borderRadius: 52, boxShadow: '0 0 0 10px #252b27, 0 50px 90px -30px rgb(37 43 39 / .45)', transform: `translateY(${(1 - up) * 1500 + down * 1500}px)` }}>
        <Screen p="chores" t={t} w={w} h={h} style={{ left: -swap * w, top: 0, borderRadius: 0, boxShadow: 'none' }} />
        <Screen p="bills" t={t} w={w} h={h} style={{ left: (1 - swap) * w, top: 0, borderRadius: 0, boxShadow: 'none' }} />
      </div>
      <div className="absolute rounded-full bg-accent-400 text-ink shadow-pop" style={{ ...H, left: L.eachX, top: 1368, padding: '22px 44px 28px', fontSize: 58, opacity: lin(t, EACH, 0.08), transform: `translateY(${down * 1500}px) scale(${mix(0.5, 1, back(lin(t, EACH, 0.3)))})` }}>{L.each}</div>
    </div>
  )
}

const members: any[] = PEOPLE.map((p) => ({ user_id: p.id, color: p.color, profile: { full_name: p.name } }))
function Punchline({ t }: { t: number }) {
  const c = back(lin(t, S6 + 3 * B + 0.1, 0.35)), now = new Date().toISOString()
  return (
    <div className="absolute inset-0">
      <Title y={430} size={124}><span className="text-ink"><Rise t={t} at={S6 - 0.1}>{L.still[0]}</Rise><Rise t={t} at={S6 - 0.02}>{L.still[1]}</Rise><Rise t={t} at={S6 + 0.06}>{L.still[2]}</Rise></span></Title>
      <Title y={930} size={124}><span className="text-sage-700"><Rise t={t} at={S6 + 3 * B} d={0.28}>{L.but[0]}</Rise><Rise t={t} at={S6 + 3 * B + 0.06} d={0.28}>{L.but[1]}</Rise></span></Title>
      <div className="absolute" style={{ left: 90, top: 1270, width: 360, transform: `scale(${2.36 * mix(0.7, 1, c)})`, transformOrigin: '0 0', opacity: lin(t, S6 + 3 * B + 0.1, 0.1) }}>
        <AuthContext.Provider value={{ user: { id: 'mama' } } as any}><HouseholdContext.Provider value={{ memberByUserId: (id: string) => members.find((m) => m.user_id === id) } as any}>
          <Card className="overflow-hidden shadow-pop"><ul><GroceryItemRow onToggle={() => {}} onEdit={() => {}} onDelete={() => {}} item={{ id: 'x', name: L.milk, quantity: 2, unit: 'L', category: 'dairy_eggs', notes: null, is_purchased: true, purchased_at: now, purchased_by: 'ayah', created_by: 'mama', created_at: now } as any} /></ul></Card>
        </HouseholdContext.Provider></AuthContext.Provider>
      </div>
    </div>
  )
}
function Outro({ t }: { t: number }) {
  const k = out(lin(t, S7 + 0.45, 0.4))
  return (
    <Green>
      <div className="absolute flex flex-col items-center text-center" style={{ left: 0, right: 0, top: 440 }}>
        <DrawnLogo t={t} at={S7 - 0.15} size={280} />
        <p style={{ ...H, fontSize: 116, marginTop: 46 }}><Rise t={t} at={S7 + 0.1}>{L.tag[0]}</Rise><Rise t={t} at={S7 + 0.2}><span className="text-accent-400">{L.tag[1]}</span></Rise></p>
        <div className="rounded-full bg-white text-sage-900" style={{ marginTop: 90, padding: '30px 52px 34px', fontSize: 52, fontWeight: 750, letterSpacing: '-0.02em', opacity: k, transform: `translateY(${(1 - k) * 50}px)` }}>rumahku-app1.netlify.app</div>
        <p className="text-white/85" style={{ marginTop: 44, fontSize: 44, fontWeight: 550, opacity: out(lin(t, S7 + 0.65, 0.4)) }}>{L.start}</p>
      </div>
    </Green>
  )
}
const Wipe = ({ t, at, x, y, children }: { t: number; at: number; x: number; y: number; children: ReactNode }) => { const k = io(lin(t, at - 0.3, 0.42)); return k <= 0 ? null : <div className="absolute inset-0">{k < 1 && <div className="absolute inset-0 bg-accent-400" style={{ clipPath: `circle(${k * 1900 + 90 * Math.sin(k * 3.14)}px at ${x}px ${y}px)` }} />}<div className="absolute inset-0" style={{ clipPath: k < 1 ? `circle(${k * 1900}px at ${x}px ${y}px)` : undefined }}>{children}</div></div> }

function Film({ t }: { t: number }) {
  const lift = io(lin(t, S3 - 0.12, 0.42))
  return (
    <div className="relative overflow-hidden bg-canvas" style={{ width: 1080, height: 1920 }}>
      {t < 4.2 && <Hook t={t} />}
      <Groceries t={t} />
      <Pages t={t} />
      {t >= S6 - 0.12 && <Punchline t={t} />}
      {t >= 3.6 && lift < 1 && <div className="absolute inset-0" style={{ transform: `translateY(${-lift * 2050}px)`, borderRadius: lift > 0 ? '0 0 90px 90px' : 0, overflow: lift > 0 ? 'hidden' : undefined }}><Wipe t={t} at={4} x={540} y={1400}><Reveal t={t} /></Wipe></div>}
      <Wipe t={t} at={S7} x={540} y={1400}><Outro t={t} /></Wipe>
    </div>
  )
}

const root = createRoot(document.getElementById('root')!)
const paint = (t: number) => flushSync(() => root.render(<Film t={t} />))
paint(0)
const phones = () => Object.keys(SCREENS) as Phone[]
const stepAll = async (t: number) => { const m = frames.bills?.contentDocument?.querySelector('[role=dialog] .overflow-y-auto'); if (m) m.scrollTop = 400 * io(lin(t, SPLIT + 0.1, 0.35)); for (const p of phones()) { film(p).scroll(SCROLL[p](t)); await film(p).settle(); film(p).step(t) } }
let next = 0
;(window as any).setup = async () => {
  while (!phones().every((p) => (frames[p]?.contentWindow as any)?.__ready)) await new Promise((r) => setTimeout(r, 30))
  for (const p of phones()) { for (let i = 0; i < 5; i++) await film(p).settle(); await frames[p]!.contentDocument!.fonts.load('600 16px "Plus Jakarta Sans Variable"') }
  await document.fonts.load('800 90px "Plus Jakarta Sans Variable"')
  film('mamaList').click('button|All')
  film('ayahShop').click('button|All')
  await stepAll(0)
  at.add = film('mamaList').rect(quick).y - 64 - 16; at.list = film('mamaList').rect('section h3').y - 64
  await stepAll(0)
  await stepAll(1)
  phones().forEach((p) => film(p).start())
}
;(window as any).seek = async (n: number) => {
  const t = n / FPS
  // find each tap target just before it is needed
  const locate = (upTo: number) => TAPS.forEach((x) => { if (upTo >= x.t - 0.25 && upTo <= x.t) try { const r = film(x.p).rect(x.sel); spots.set(x, { x: r.x + r.w / 2, y: r.y + r.h / 2 }) } catch { /* not on screen yet */ } })
  while (next < EVENTS.length && EVENTS[next].t <= t + 1e-6) {
    const e = EVENTS[next++]
    await stepAll(e.t); locate(e.t); e.run(); await stepAll(e.t)
  }
  await stepAll(t); locate(t)
  paint(t)
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
}
