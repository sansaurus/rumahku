/**
 * RumahKu · Phase 1 integration test
 *
 * Exercises the real Supabase stack (Auth, PostgREST, RPCs, RLS, Realtime)
 * with three independent user sessions.
 *
 *   SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_KEY=<publishable key> npm run test:integration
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

async function signUp(name) {
  const c = client()
  const email = `rumahku-test-${name.toLowerCase()}-${stamp}@example.com`
  const { data, error } = await c.auth.signUp({ email, password, options: { data: { full_name: name } } })
  if (error) throw error
  if (!data.session) throw new Error('No session returned — is e-mail confirmation enabled?')
  return { c, email, id: data.user.id }
}

/** Subscribe to grocery changes and collect events. */
async function listen(c, householdId) {
  const events = []
  const channel = c
    .channel(`test:${Math.random()}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'grocery_items', filter: `household_id=eq.${householdId}` }, (p) => events.push(p))
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'grocery_items' }, (p) => events.push({ ...p, unfiltered: true }))
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'household_activity_logs', filter: `household_id=eq.${householdId}` }, (p) => events.push({ ...p, activity: true }))
  // Ready only once the server confirms change streaming (sent after SUBSCRIBED).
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

console.log(`\nRumahKu Phase 1 integration test → ${url}\n`)

console.log('Authentication')
const A = await signUp('Aisyah')
const B = await signUp('Ben')
const C = await signUp('Chong')
check(A.id && B.id && C.id, 'three users registered')
{
  const { data } = await A.c.from('profiles').select('full_name').eq('id', A.id).single()
  check(data?.full_name === 'Aisyah', 'profile created with full name')
  const login = client()
  const { error } = await login.auth.signInWithPassword({ email: A.email, password })
  check(!error, 'login with e-mail + password')
  const { error: badErr } = await client().auth.signInWithPassword({ email: A.email, password: 'wrong-password-1' })
  check(badErr && /invalid login credentials/i.test(badErr.message), 'wrong password is rejected')
  await login.auth.signOut()
  const { data: afterOut } = await login.auth.getSession()
  check(afterOut.session === null, 'logout clears the session')
}

console.log('\nHousehold creation')
const { data: hA, error: hErr } = await A.c.rpc('create_household', { p_name: 'Rumah Aisyah', p_description: 'Integration test' })
check(!hErr && hA, 'owner creates household', hErr)
const { data: hC } = await C.c.rpc('create_household', { p_name: 'Rumah Chong' })
{
  const { data } = await A.c.from('household_members').select('role').eq('household_id', hA).eq('user_id', A.id).single()
  check(data?.role === 'owner', 'creator is owner')
  const { data: list } = await A.c.from('grocery_lists').select('id').eq('household_id', hA).eq('is_default', true).single()
  check(!!list?.id, 'default grocery list exists')
}

console.log('\nInvitations')
{
  const { error } = await B.c.rpc('invite_household_member', { p_household_id: hA, p_email: C.email })
  check(error?.code === '42501', 'non-member cannot invite')
  const { data: invRows, error: invErr } = await A.c.rpc('invite_household_member', { p_household_id: hA, p_email: B.email.toUpperCase(), p_role: 'member' })
  const invId = invRows?.[0]?.invitation_id
  const code = invRows?.[0]?.code
  check(!invErr && invId && /^[A-Z2-9]{8}$/.test(code ?? ''), 'owner invites Ben and gets an 8-character code', invErr)
  const { data: listed, error: listErr } = await A.c.from('household_invitations').select('id, failed_attempts').eq('id', invId)
  check(!listErr && listed?.length === 1, 'owner lists the invitation', listErr)
  const { error: hashErr } = await A.c.from('household_invitations').select('code_hash').eq('id', invId)
  check(hashErr?.code === '42501', 'code hash is not readable through the API')
  const { data: forC } = await C.c.rpc('get_my_invitations')
  check(forC?.length === 0, "Chong cannot see Ben's invitation")
  const { error: stealErr } = await C.c.rpc('accept_invitation', { p_invitation_id: invId, p_code: code })
  check(stealErr?.code === 'P0002', "Chong cannot accept Ben's invitation, even with the code")
  const { data: forB } = await B.c.rpc('get_my_invitations')
  check(forB?.length === 1 && forB[0].household_name === 'Rumah Aisyah', 'Ben sees his invitation')
  const { data: wrong } = await B.c.rpc('accept_invitation', { p_invitation_id: invId, p_code: 'AAAAAAAA' })
  check(wrong?.result === 'invalid_code' && wrong.attempts_left === 4, 'a wrong code is refused')
  const { data: joined, error: joinErr } = await B.c.rpc('accept_invitation', { p_invitation_id: invId, p_code: code.slice(0, 4).toLowerCase() + '-' + code.slice(4) })
  check(joined?.result === 'joined' && joined.household_id === hA && !joinErr, 'Ben accepts with the code and joins', joinErr)
  const { data: members } = await B.c.from('household_members').select('user_id').eq('household_id', hA)
  check(members?.length === 2, 'Ben sees both members')
}

console.log('\nGrocery CRUD + Realtime (Ben watches, Aisyah edits)')
const watcherB = await listen(B.c, hA)
const watcherC = await listen(C.c, hA) // outsider trying to snoop
let itemId
{
  const { data: list } = await A.c.from('grocery_lists').select('id').eq('household_id', hA).single()
  const { data: item, error } = await A.c
    .from('grocery_items')
    .insert({ household_id: hA, list_id: list.id, name: 'Beras', quantity: 5, unit: 'kg', category: 'pantry' })
    .select('*')
    .single()
  check(!error && item.created_by === A.id, 'create item (created_by stamped)', error)
  itemId = item.id
  check(await waitFor(() => watcherB.events.some((e) => e.eventType === 'INSERT' && e.new.id === itemId)), 'Ben receives INSERT in real time')

  const { error: upErr } = await A.c.from('grocery_items').update({ quantity: 10, notes: 'Jasmine' }).eq('id', itemId)
  check(!upErr, 'edit item', upErr)
  check(await waitFor(() => watcherB.events.some((e) => e.eventType === 'UPDATE' && Number(e.new.quantity) === 10)), 'Ben receives UPDATE in real time')

  const { data: bought } = await B.c.from('grocery_items').update({ is_purchased: true }).eq('id', itemId).select('*').single()
  check(bought?.is_purchased && bought.purchased_by === B.id, 'Ben marks purchased (purchased_by = Ben)')

  const { data: listA } = await A.c.from('grocery_items').select('id').eq('household_id', hA).eq('is_purchased', false)
  check(Array.isArray(listA) && listA.length === 0, 'filter unpurchased returns none')
  const { data: search } = await A.c.from('grocery_items').select('id').eq('household_id', hA).ilike('name', '%ber%')
  check(search?.length === 1, 'search by name')

  const { error: delErr } = await A.c.from('grocery_items').delete().eq('id', itemId)
  check(!delErr, 'delete item', delErr)
  check(await waitFor(() => watcherB.events.some((e) => e.eventType === 'DELETE' && e.old.id === itemId)), 'Ben receives DELETE in real time')
  check(await waitFor(() => watcherB.events.filter((e) => e.activity).length >= 3), 'Ben receives activity feed entries in real time')
}

console.log('\nIsolation')
{
  await sleep(1500)
  const leaked = watcherC.events.filter((e) => !e.unfiltered)
  check(leaked.length === 0, 'outsider receives no realtime rows for another household', leaked)
  const leakedDeletes = watcherC.events.filter((e) => e.unfiltered)
  check(leakedDeletes.every((e) => Object.keys(e.old).every((k) => k === 'id')), 'unfiltered DELETE events expose only the row id')
  const { data: items } = await C.c.from('grocery_items').select('id').eq('household_id', hA)
  check(items?.length === 0, "outsider cannot read another household's groceries")
  const { data: hh } = await C.c.from('households').select('id')
  check(hh?.length === 1 && hh[0].id === hC, 'outsider only sees own household')
  const { error: insErr } = await C.c.from('grocery_items').insert({ household_id: hA, name: 'Spam' })
  check(!!insErr, "outsider cannot insert into another household's list")
  const anon = client()
  const { error: anonErr } = await anon.from('grocery_items').select('id')
  check(anonErr?.code === '42501', 'anonymous requests are denied')
}

console.log('\nMember management')
{
  const { data: bRow } = await A.c.from('household_members').select('id').eq('household_id', hA).eq('user_id', B.id).single()
  const { error: selfPromote } = await B.c.rpc('update_member_role', { p_member_id: bRow.id, p_role: 'admin' })
  check(selfPromote?.code === '42501', 'member cannot promote themselves')
  const { error: promote } = await A.c.rpc('update_member_role', { p_member_id: bRow.id, p_role: 'admin' })
  check(!promote, 'owner promotes Ben to admin')
  const { error: rem } = await A.c.rpc('remove_household_member', { p_member_id: bRow.id })
  check(!rem, 'owner removes Ben')
  const { data: after } = await B.c.from('grocery_items').select('id').eq('household_id', hA)
  const { data: hhB } = await B.c.from('households').select('id')
  check(after?.length === 0 && hhB?.length === 0, 'removed member loses access immediately')
}

for (const w of [watcherB, watcherC]) await w.channel.unsubscribe()
for (const u of [A, B, C]) {
  u.c.removeAllChannels()
  await u.c.auth.signOut()
}

console.log(`\n${passed} passed, ${failed} failed\n`)
process.exit(failed ? 1 : 0)
