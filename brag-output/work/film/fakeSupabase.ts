// In-memory stand-in for the Supabase client. Rows are placeholders; writes send
// realtime events to this phone and (through the parent page) to the other one.
type Row = Record<string, any>
const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString()
const day = (n: number) => { const d = new Date(Date.now()); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
export const HID = 'home'
export const ME = new URLSearchParams(location.search).get('me') ?? 'mama'
const g = (id: string, name: string, quantity: number, unit: string | null, category: string, by: string, min: number, bought?: string) => ({
  id, household_id: HID, list_id: 'list', name, quantity, unit, category, notes: null, created_by: by, created_at: ago(min), updated_at: ago(min),
  is_purchased: !!bought, purchased_by: bought ?? null, purchased_at: bought ? ago(1) : null })
const c = (id: string, title: string, who: string, due: number, rec: string, priority = 'medium') => ({
  id, household_id: HID, title, description: null, assigned_to: who, priority, recurrence: rec, recurrence_interval: 1, due_date: day(due), completed_at: null, created_at: ago(9999), created_by: 'mama' })
const b = (id: string, name: string, category: string, amount: number, due: number) => ({
  id, household_id: HID, name, category, amount, due_date: day(due), recurrence: 'monthly', reference: null, notes: null, paid_at: null, created_at: ago(9999) })
export const db: Record<string, Row[]> = {
  grocery_lists: [{ id: 'list', household_id: HID, is_default: true }],
  grocery_items: [g('bread', 'Bread', 1, 'loaf', 'bakery', 'kakak', 42, 'ayah'), g('rice', 'Rice', 5, 'kg', 'pantry', 'mama', 130), g('soap', 'Dish soap', 1, 'bottle', 'household', 'ayah', 200)],
  chores: [c('rubbish', 'Take out the rubbish', 'aiman', -3, 'weekly', 'high'), c('dishes', 'Wash the dishes', 'kakak', 0, 'daily'), c('plants', 'Water the plants', 'ayah', 0, 'weekly'), c('fan', 'Clean the fans', 'mama', 2, 'monthly')],
  chore_completions: [],
  bills: [b('tnb', 'TNB', 'electricity', 186, 1), b('water', 'Air Selangor', 'water', 24.5, 4), b('net', 'Unifi', 'internet', 139, 6)],
  bill_payments: [],
}
type H = { event: string; table: string; fn: (p: any) => void }
const handlers = new Set<H>()
export function emit(table: string, event: 'INSERT' | 'UPDATE', row: Row) {
  const rows = (db[table] ??= []); const i = rows.findIndex((r) => r.id === row.id)
  if (i < 0) rows.unshift(row); else rows[i] = row
  handlers.forEach((h) => h.table === table && h.event === event && h.fn({ new: row, old: {} }))
}
const broadcast = (table: string, event: 'INSERT' | 'UPDATE', row: Row) => {
  emit(table, event, row); (parent as any).__relay?.(ME, table, event, row)
}
function query(table: string) {
  let op: null | (() => Row) = null; const f: Array<[string, any]> = []; let single = false
  const q: any = {
    select: () => q, limit: () => q, order: () => q, gte: () => q, lte: () => q, lt: () => q, gt: () => q, is: () => q, not: () => q, in: () => q, or: () => q, neq: () => q,
    eq: (k: string, v: any) => (f.push([k, v]), q), single: () => ((single = true), q), maybeSingle: () => ((single = true), q),
    insert: (v: Row) => { op = () => { const now = new Date().toISOString(); const row = { id: `new-${v.name}`, created_by: ME, created_at: now, updated_at: now, is_purchased: false, purchased_at: null, purchased_by: null, ...v }; broadcast(table, 'INSERT', row); return row }; return q },
    update: (v: Row) => { op = () => { const id = f.find(([k]) => k === 'id')![1]; const now = new Date().toISOString(); const row = { ...db[table].find((r) => r.id === id), ...v, updated_at: now } as Row; if (table === 'grocery_items' && 'is_purchased' in v) { row.purchased_by = v.is_purchased ? ME : null; row.purchased_at = v.is_purchased ? now : null } broadcast(table, 'UPDATE', row); return row }; return q },
    then: (ok: any, no: any) => Promise.resolve().then(() => {
      const data = op ? op() : (db[table] ?? []).filter((r) => f.every(([k, v]) => !(k in r) || r[k] === v))
      return { data: single && Array.isArray(data) ? data[0] ?? null : structuredClone(data), error: null }
    }).then(ok, no),
  }
  return q
}
export const supabase: any = {
  from: query,
  rpc: async (name: string, a: any) => {
    if (name === 'complete_chore') {
      const ch = db.chores.find((x) => x.id === a.p_chore_id)!
      const next = day(4) // three days overdue + weekly
      db.chore_completions.unshift({ id: 'done', household_id: HID, chore_id: ch.id, chore_title: ch.title, completed_by: ch.assigned_to, completed_at: new Date().toISOString(), due_date: ch.due_date })
      ch.due_date = next
      return { data: next, error: null }
    }
    return { data: [], error: null }
  },
  channel: () => {
    const mine: H[] = []
    const ch: any = {
      on: (type: string, o: any, fn: any) => { if (type === 'postgres_changes') mine.push({ event: o.event, table: o.table, fn }); return ch },
      subscribe: (cb?: any) => { mine.forEach((h) => handlers.add(h)); Promise.resolve().then(() => cb?.('SUBSCRIBED')); ch.off = () => mine.forEach((h) => handlers.delete(h)); return ch },
    }
    return ch
  },
  removeChannel: (ch: any) => ch.off?.(),
  auth: { onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }), getSession: async () => ({ data: { session: null } }) },
  storage: { from: () => ({ createSignedUrls: async () => ({ data: [], error: null }) }) },
}
