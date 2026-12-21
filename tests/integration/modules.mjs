/**
 * RumahKu · Modules integration test (chores, calendar, inventory, storage,
 * maintenance, bills, expenses, pantry)
 *
 * Exercises the real Supabase stack (Auth, PostgREST, RPCs, RLS, Storage,
 * Realtime) with three independent user sessions.
 *
 *   SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_KEY=<publishable key> npm run test:modules
 *
 * Creates throw-away users (rumahku-test-*@example.com). Requires e-mail
 * confirmation to be disabled (true for the local stack), so do not point this
 * at production.
 */
import { createClient } from '@supabase/supabase-js'

const url = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321'
const key = process.env.SUPABASE_KEY
if (!key) {
  console.error('Set SUPABASE_KEY to the project publishable (anon) key.')
  process.exit(1)
}

let passed = 0
let failed = 0
const check = (cond, label, extra) => {
  if (cond) {
    passed++
    console.log(`  ✓ ${label}`)
  } else {
    failed++
    console.log(`  ✗ ${label}`, extra ?? '')
  }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const client = () => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
const stamp = Date.now()
const password = 'Rumahku-test-123'
const iso = (d) => d.toISOString().slice(0, 10)
const today = iso(new Date())
const addDays = (s, n) => iso(new Date(Date.parse(s) + n * 86400000))

async function signUp(name) {
  const c = client()
  const email = `rumahku-test-${name.toLowerCase()}-${stamp}@example.com`
  const { data, error } = await c.auth.signUp({ email, password, options: { data: { full_name: name } } })
  if (error) throw error
  if (!data.session) throw new Error('No session returned — is e-mail confirmation enabled?')
  return { c, email, id: data.user.id }
}

async function listen(c, tables, householdId) {
  const events = []
  let channel = c.channel(`test:${Math.random()}`)
  for (const table of tables) {
    channel = channel.on('postgres_changes', { event: '*', schema: 'public', table, filter: `household_id=eq.${householdId}` }, (p) => events.push({ table, ...p }))
  }
  await new Promise((resolve, reject) => {
    channel.on('system', {}, (p) => p?.extension === 'postgres_changes' && p.status === 'ok' && resolve())
    channel.subscribe((status) => {
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') reject(new Error(`realtime ${status}`))
    })
    setTimeout(() => reject(new Error('realtime: no postgres_changes confirmation')), 15000)
  })
  return { events, channel }
}

async function waitFor(fn, ms = 6000) {
  const start = Date.now()
  while (Date.now() - start < ms) {
    if (fn()) return true
    await sleep(100)
  }
  return false
}

console.log(`\nRumahKu modules integration test → ${url}\n`)

console.log('Setup')
const A = await signUp('Aisyah')
const B = await signUp('Ben')
const C = await signUp('Chong') // outsider
const { data: hA } = await A.c.rpc('create_household', { p_name: 'Rumah Modules' })
await C.c.rpc('create_household', { p_name: 'Rumah Chong' })
const { data: inv } = await A.c.rpc('invite_household_member', { p_household_id: hA, p_email: B.email, p_role: 'member' })
const { data: joined } = await B.c.rpc('accept_invitation', { p_invitation_id: inv[0].invitation_id, p_code: inv[0].code })
check(joined?.household_id === hA || joined?.ok !== false, 'Ben joins Aisyah’s household with the invite code', joined)

const watchB = await listen(B.c, ['chores', 'pantry_items', 'expenses', 'bills'], hA)
const watchC = await listen(C.c, ['chores', 'pantry_items', 'expenses', 'bills'], hA)

console.log('\nChores')
{
  const { data: chore, error } = await A.c
    .from('chores')
    .insert({ household_id: hA, title: '  Buang sampah ', assigned_to: B.id, priority: 'high', recurrence: 'weekly', recurrence_interval: 1, due_date: today })
    .select('*')
    .single()
  check(!error && chore.title === 'Buang sampah' && chore.created_by === A.id, 'create a recurring chore (title trimmed, author stamped)', error)
  check(await waitFor(() => watchB.events.some((e) => e.table === 'chores' && e.new?.id === chore?.id)), 'member receives the chore over realtime')
  const { error: badAssign } = await A.c.from('chores').insert({ household_id: hA, title: 'x', assigned_to: C.id })
  check(!!badAssign, 'cannot assign a chore to a non-member')
  const { data: next, error: cErr } = await B.c.rpc('complete_chore', { p_chore_id: chore.id })
  check(!cErr && next === addDays(today, 7), 'completing a weekly chore moves it to next week', cErr ?? next)
  const { data: comps } = await A.c.from('chore_completions').select('*').eq('chore_id', chore.id)
  check(comps?.length === 1 && comps[0].completed_by === B.id, 'completion history records who did it')
  const { error: uErr } = await B.c.rpc('undo_chore_completion', { p_chore_id: chore.id })
  const { data: back } = await A.c.from('chores').select('due_date').eq('id', chore.id).single()
  check(!uErr && back.due_date === today, 'undo restores the previous due date', uErr)
  const { data: seen } = await C.c.from('chores').select('id').eq('household_id', hA)
  check(seen?.length === 0, 'outsider cannot read chores')
  const { error: forge } = await A.c.from('chores').update({ completed_at: new Date().toISOString() }).eq('id', chore.id)
  check(!!forge, 'completion cannot be forged with a direct update')
}

console.log('\nCalendar')
{
  const start = new Date(Date.now() + 86400000)
  const { data: ev, error } = await A.c
    .from('calendar_events')
    .insert({ household_id: hA, title: 'Klinik gigi', starts_at: start.toISOString(), ends_at: new Date(start.getTime() + 3600000).toISOString(), member_ids: [B.id, B.id, A.id], reminder_minutes: 60 })
    .select('*')
    .single()
  check(!error && ev.member_ids.length === 2, 'create an event (duplicate members removed)', error)
  const { error: endErr } = await A.c.from('calendar_events').insert({ household_id: hA, title: 'bad', starts_at: start.toISOString(), ends_at: new Date(start.getTime() - 1).toISOString() })
  check(!!endErr, 'end before start is rejected')
  const { error: outsiderMember } = await A.c.from('calendar_events').insert({ household_id: hA, title: 'x', starts_at: start.toISOString(), ends_at: start.toISOString(), member_ids: [C.id] })
  check(!!outsiderMember, 'cannot add a non-member to an event')
  const { data: seen } = await C.c.from('calendar_events').select('id').eq('household_id', hA)
  check(seen?.length === 0, 'outsider cannot read events')
}

console.log('\nInventory, storage & maintenance')
{
  // 1×1 PNG
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')
  const path = `${hA}/inventory/test-${stamp}.png`
  const { error: upErr } = await A.c.storage.from('household-files').upload(path, png, { contentType: 'image/png' })
  check(!upErr, 'member uploads a photo to the household folder', upErr)
  const { error: cUp } = await C.c.storage.from('household-files').upload(`${hA}/inventory/evil-${stamp}.png`, png, { contentType: 'image/png' })
  check(!!cUp, 'outsider cannot upload into another household’s folder')
  const { error: typeErr } = await A.c.storage.from('household-files').upload(`${hA}/inventory/x-${stamp}.txt`, Buffer.from('hi'), { contentType: 'text/plain' })
  check(!!typeErr, 'disallowed file types are rejected')
  const { data: signedB } = await B.c.storage.from('household-files').createSignedUrl(path, 60)
  const fetched = signedB ? await fetch(signedB.signedUrl) : null
  check(fetched?.ok, 'another member can open the photo with a signed URL')
  const { data: signedC } = await C.c.storage.from('household-files').createSignedUrl(path, 60)
  check(!signedC, 'outsider cannot get a signed URL')

  const { data: item, error } = await A.c
    .from('inventory_items')
    .insert({ household_id: hA, name: 'Aircon bilik utama', category: 'appliance', brand: 'Daikin', purchase_price: 1899, warranty_expires_on: addDays(today, 300), photo_path: path })
    .select('*')
    .single()
  check(!error && item.photo_path === path, 'create an inventory item with a photo', error)
  const { error: badPath } = await A.c.from('inventory_items').insert({ household_id: hA, name: 'x', photo_path: `someone-else/${stamp}.png` })
  check(!!badPath, 'photo path must be inside the household folder')
  const { data: doc, error: docErr } = await A.c
    .from('inventory_documents')
    .insert({ household_id: hA, item_id: item.id, kind: 'receipt', file_path: path, file_name: 'receipt.png', mime_type: 'image/png', size_bytes: png.length })
    .select('*')
    .single()
  check(!docErr && doc.uploaded_by === A.id, 'attach a receipt to the item', docErr)

  const { data: sched, error: sErr } = await A.c
    .from('maintenance_schedules')
    .insert({ household_id: hA, inventory_item_id: item.id, title: 'Aircon servicing', interval_months: 6, next_due_date: addDays(today, -3) })
    .select('*')
    .single()
  check(!sErr, 'create a 6-month maintenance schedule for the item', sErr)
  const { data: rec, error: rErr } = await B.c
    .from('maintenance_records')
    .insert({ household_id: hA, schedule_id: sched.id, title: 'Chemical wash', service_date: today, cost: 180, technician_name: 'Ah Kow', technician_contact: '012-3456789' })
    .select('*')
    .single()
  check(!rErr && rec.inventory_item_id === item.id, 'log a service (item inherited from the schedule)', rErr)
  const { data: sAfter } = await A.c.from('maintenance_schedules').select('next_due_date, last_service_date').eq('id', sched.id).single()
  const expected = new Date(today)
  expected.setUTCMonth(expected.getUTCMonth() + 6)
  check(sAfter.last_service_date === today && sAfter.next_due_date === iso(expected), 'schedule moves to the next due date after a service', sAfter)

  const { error: rmErr } = await A.c.storage.from('household-files').remove([path])
  const { data: after } = await A.c.storage.from('household-files').createSignedUrl(path, 60)
  check(!rmErr && !after, 'member deletes the file through the Storage API', rmErr)
  const { error: delItem } = await A.c.from('inventory_items').delete().eq('id', item.id)
  const { data: orphan } = await A.c.from('maintenance_schedules').select('inventory_item_id').eq('id', sched.id).single()
  check(!delItem && orphan.inventory_item_id === null, 'deleting an item keeps its schedule (unlinked)')
}

console.log('\nExpenses & balances')
{
  const { data: expId, error } = await A.c.rpc('save_expense', {
    p_household_id: hA,
    p_description: 'Groceries at Mydin',
    p_amount: 100.01,
    p_paid_by: A.id,
    p_spent_on: today,
    p_participants: [A.id, B.id],
    p_category: 'groceries',
  })
  check(!error && !!expId, 'add an expense split equally', error)
  const { data: shares } = await A.c.from('expense_shares').select('user_id, amount').eq('expense_id', expId)
  const sa = shares?.find((s) => s.user_id === A.id)
  const sb = shares?.find((s) => s.user_id === B.id)
  check(Number(sa?.amount) === 50.01 && Number(sb?.amount) === 50, 'equal split is exact to the sen (50.01 + 50.00)', shares)
  check(await waitFor(() => watchB.events.some((e) => e.table === 'expenses')), 'member receives the expense over realtime')
  const { error: badCustom } = await A.c.rpc('save_expense', {
    p_household_id: hA, p_description: 'x', p_amount: 30, p_paid_by: A.id, p_spent_on: today, p_participants: [A.id, B.id], p_split_method: 'custom', p_custom_amounts: [10, 10],
  })
  check(!!badCustom, 'custom shares that don’t add up are rejected')
  const { error: directInsert } = await A.c.from('expenses').insert({ household_id: hA, description: 'x', amount: 1, paid_by: A.id })
  check(!!directInsert, 'expenses can only be written through save_expense')
  const { data: bal } = await B.c.rpc('get_household_balances', { p_household_id: hA })
  const net = (id) => Number(bal?.find((b) => b.user_id === id)?.net ?? NaN)
  check(net(A.id) === 50 && net(B.id) === -50, 'balances: Ben owes Aisyah RM 50.00', bal)
  const { error: sErr } = await B.c.from('settlements').insert({ household_id: hA, from_user: B.id, to_user: A.id, amount: 50, settled_on: today })
  const { data: bal2 } = await A.c.rpc('get_household_balances', { p_household_id: hA })
  check(!sErr && bal2.every((b) => Number(b.net) === 0), 'recording the repayment settles everyone', sErr ?? bal2)
  const { data: cBal } = await C.c.rpc('get_household_balances', { p_household_id: hA })
  check(!cBal || cBal.length === 0, 'outsider sees no balances')
  const { data: cDel } = await B.c.from('expenses').delete().eq('id', expId).select('id')
  check(cDel?.length === 0, 'a member who neither added nor paid cannot delete the expense')
}

console.log('\nBills')
{
  const { data: bill, error } = await A.c
    .from('bills')
    .insert({ household_id: hA, name: 'TNB', category: 'electricity', amount: 120.5, due_date: today, recurrence: 'monthly' })
    .select('*')
    .single()
  check(!error, 'add a monthly bill', error)
  const { error: pErr } = await B.c.rpc('pay_bill', { p_bill_id: bill.id, p_amount: 120.5, p_paid_on: today, p_paid_by: B.id, p_split_with: [A.id, B.id] })
  const { data: after } = await A.c.from('bills').select('due_date, paid_at').eq('id', bill.id).single()
  const nextMonth = new Date(today)
  nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1)
  check(!pErr && after.due_date === iso(nextMonth) && after.paid_at === null, 'paying a monthly bill rolls it to next month', pErr ?? after)
  const { data: pay } = await A.c.from('bill_payments').select('*').eq('bill_id', bill.id).single()
  check(pay?.paid_by === B.id && !!pay?.expense_id, 'payment recorded and split into an expense')
  const { error: uErr } = await A.c.rpc('undo_bill_payment', { p_bill_id: bill.id })
  const { data: restored } = await A.c.from('bills').select('due_date').eq('id', bill.id).single()
  const { data: gone } = await A.c.from('expenses').select('id').eq('id', pay.expense_id)
  check(!uErr && restored.due_date === today && gone.length === 0, 'undo restores the due date and removes the split expense', uErr)
}

console.log('\nPantry')
{
  const { data: p, error } = await B.c.from('pantry_items').insert({ household_id: hA, name: 'Telur', quantity: 10, unit: 'pcs', category: 'dairy_eggs', storage: 'fridge', expires_on: addDays(today, 2) }).select('*').single()
  check(!error && p.created_by === B.id, 'add a pantry item with an expiry date', error)
  const { error: qErr } = await A.c.from('pantry_items').update({ quantity: 9 }).eq('id', p.id)
  check(!qErr, 'update the quantity', qErr)
  const { error: negErr } = await A.c.from('pantry_items').update({ quantity: -1 }).eq('id', p.id)
  check(!!negErr, 'negative quantity is rejected')
  check(await waitFor(() => watchB.events.some((e) => e.table === 'pantry_items' && e.eventType === 'UPDATE')), 'quantity change arrives over realtime')
  const { data: logs } = await A.c.from('household_activity_logs').select('action').eq('household_id', hA).eq('entity_id', p.id)
  check(logs?.length === 1 && logs[0].action === 'pantry_item.added', 'quantity-only changes don’t flood the activity feed', logs)
}

console.log('\nActivity & isolation')
{
  const { data: logs } = await B.c.from('household_activity_logs').select('action').eq('household_id', hA)
  const actions = new Set(logs?.map((l) => l.action))
  for (const a of ['chore.added', 'chore.completed', 'chore.reopened', 'calendar_event.added', 'inventory_item.added', 'maintenance_record.added', 'expense.added', 'settlement.added', 'bill.paid', 'bill.payment_undone', 'pantry_item.added']) {
    check(actions.has(a), `activity logged: ${a}`)
  }
  await sleep(500)
  check(watchC.events.length === 0, 'outsider received no realtime rows from the household', watchC.events.length)
}

for (const w of [watchB, watchC]) await w.channel.unsubscribe()
console.log(`\n${passed} passed, ${failed} failed\n`)
process.exit(failed ? 1 : 0)
