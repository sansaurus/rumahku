import './film.css'
import { createRoot } from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AppLayout } from '@/components/layout/AppLayout'
import { ToastProvider } from '@/components/ui'
import { AuthContext } from '@/features/auth/auth-context'
import { HouseholdContext } from '@/features/households/household-context'
import { permissionsFor } from '@/features/households/permissions'
import { GroceriesPage } from '@/features/groceries/GroceriesPage'
import { ChoresPage } from '@/features/chores/ChoresPage'
import { BillsPage } from '@/features/bills/BillsPage'
import { emit, HID, ME } from './fakeSupabase'
import { PEOPLE } from './people'

const members: any[] = PEOPLE.map((p, i) => ({ id: `m-${p.id}`, household_id: HID, user_id: p.id, role: i ? 'member' : 'owner', color: p.color, profile: { id: p.id, full_name: p.name, email: null, avatar_url: null } }))
const me = members.find((m) => m.user_id === ME)
const active: any = { id: HID, name: 'Rumah Kita', timezone: undefined, currency: 'MYR', membership: { id: me.id, role: me.role, color: me.color } }
const noop: any = async () => []
const auth: any = { session: {}, user: { id: ME, user_metadata: {} }, profile: { id: ME, full_name: me.profile.full_name }, loading: false, passwordRecovery: false, refreshProfile: noop, setProfile() {}, signOut: noop }
const house: any = { households: [active], active, setActiveId() {}, members, membersLoading: false, loading: false, error: null, reload: noop, reloadMembers: noop, permissions: permissionsFor(me.role), memberByUserId: (id: string) => members.find((m) => m.user_id === id) }
const page = new URLSearchParams(location.search).get('page') ?? '/groceries'

createRoot(document.getElementById('root')!).render(
  <AuthContext.Provider value={auth}><HouseholdContext.Provider value={house}><ToastProvider>
    <MemoryRouter initialEntries={[page]}><Routes><Route element={<AppLayout />}>
      <Route path="/groceries" element={<GroceriesPage />} /><Route path="/chores" element={<ChoresPage />} /><Route path="/bills" element={<BillsPage />} />
    </Route></Routes></MemoryRouter>
  </ToastProvider></HouseholdContext.Provider></AuthContext.Provider>,
)

// ── film control ─────────────────────────────────────────────────────────────
// Every CSS animation/transition the app starts is paused and stepped by film time.
const born = new WeakMap<Animation, number>()
let live = false
new MutationObserver((ms) => {
  if (!live) return
  for (const m of ms) for (const n of m.addedNodes) {
    if (!(n instanceof HTMLElement) || !['SECTION', 'LI'].includes(n.tagName) || !n.isConnected) continue
    const h = n.offsetHeight
    n.style.overflow = 'hidden'
    n.animate([{ height: '0px', opacity: 0 }, { height: `${h}px`, opacity: 1 }], { duration: 320, easing: 'cubic-bezier(.2,.9,.3,1)' })
    if (n.tagName === 'SECTION') n.querySelectorAll('li').forEach((li) => li.animate([{ backgroundColor: '#cbd9ce' }, { backgroundColor: '#e5ece6', offset: 0.6 }, { backgroundColor: 'rgba(255,255,255,0)' }], { duration: 1500 }))
  }
}).observe(document.body, { childList: true, subtree: true })
const settle = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 1)) }
const el = (sel: string) => {
  const [css, text] = sel.split('|')
  const e = [...document.querySelectorAll<HTMLElement>(css)].find((x) => !text || x.textContent!.includes(text))
  if (!e) throw new Error(`no ${sel}`)
  return e
}
Object.assign(window, {
  film: {
    emit,
    settle,
    start() { live = true },
    click: (sel: string) => el(sel).click(),
    type(sel: string, v: string) {
      const i = el(sel) as HTMLInputElement
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(i, v)
      i.dispatchEvent(new Event('input', { bubbles: true }))
    },
    rect: (sel: string) => { const r = el(sel).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } },
    scroll: (y: number) => window.scrollTo(0, y),
    step(t: number) {
      ;(window as any).__t = t
      // force a full repaint, or a capture can miss the fixed tab bar
      document.querySelectorAll<HTMLElement>('nav, header').forEach((n) => (n.style.opacity = n.style.opacity === '0.999' ? '1' : '0.999'))
      for (const a of document.getAnimations()) {
        if (!born.has(a)) { born.set(a, t); a.pause() }
        const ms = (t - born.get(a)!) * 1000, end = Number(a.effect!.getComputedTiming().endTime)
        if (ms >= end) a.finish(); else a.currentTime = ms
      }
    },
  },
})
;(window as any).__ready = true
