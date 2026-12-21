// Seeds a realistic Malaysian demo household on the LOCAL stack only, for promo screenshots.
import { createClient } from '@supabase/supabase-js'
import fs from 'fs'

const API = 'http://127.0.0.1:54321'
const KEY = 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH'
const PW = 'Rumahku123'
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const day = (n) => iso(new Date(Date.now() + n * 86400000))
const at = (n, h, m = 0) => { const d = new Date(Date.now() + n * 86400000); d.setHours(h, m, 0, 0); return d.toISOString() }
const must = ({ data, error }) => { if (error) throw error; return data }

async function makeUser(slug, name) {
  const c = createClient(API, KEY, { auth: { persistSession: false } })
  const email = `${slug}@example.com`
  const { data, error } = await c.auth.signUp({ email, password: PW, options: { data: { full_name: name } } })
  if (error) throw error
  return { c, email, id: data.user.id, name }
}

const A = await makeUser('amir.hakim', 'Amir Hakim')
const S = await makeUser('siti.aminah', 'Siti Aminah')
const K = await makeUser('aiman.hakim', 'Aiman')
const hid = must(await A.c.rpc('create_household', { p_name: 'Rumah Keluarga Amir', p_description: 'Taman Melati, Kuala Lumpur' }))
for (const u of [S, K]) {
  const inv = must(await A.c.rpc('invite_household_member', { p_household_id: hid, p_email: u.email, p_role: u === S ? 'admin' : 'member' }))
  must(await u.c.rpc('accept_invitation', { p_invitation_id: inv[0].invitation_id, p_code: inv[0].code }))
}
const c = A.c
const H = { household_id: hid }

// Groceries
const list = must(await c.from('grocery_lists').select('id').eq('household_id', hid).eq('is_default', true).single())
const groc = [
  ['Susu segar', 2, 'botol', 'dairy_eggs'], ['Telur ayam', 30, 'biji', 'dairy_eggs'], ['Beras wangi 10kg', 1, 'beg', 'pantry'],
  ['Bawang merah', 1, 'kg', 'produce'], ['Sayur bayam', 2, 'ikat', 'produce'], ['Ayam', 1, 'ekor', 'meat_seafood'],
  ['Roti Gardenia', 1, 'buku', 'bakery'], ['Milo 1kg', 1, 'tin', 'beverages'], ['Sabun basuh baju', 1, 'botol', 'household'],
]
for (const [name, quantity, unit, category] of groc) must(await c.from('grocery_items').insert({ ...H, list_id: list.id, name, quantity, unit, category }))
const bought = must(await c.from('grocery_items').select('id,name').eq('household_id', hid).in('name', ['Roti Gardenia', 'Sayur bayam']))
for (const b of bought) must(await S.c.from('grocery_items').update({ is_purchased: true }).eq('id', b.id))

// Chores
const chores = [
  ['Buang sampah', K.id, 'high', 'daily', 0], ['Sidai baju', S.id, 'medium', 'daily', 0], ['Siram pokok bunga', K.id, 'low', 'weekly', 0],
  ['Vakum ruang tamu', A.id, 'medium', 'weekly', 1], ['Cuci tandas', A.id, 'high', 'weekly', 2], ['Cuci kereta', K.id, 'low', 'weekly', 5],
]
for (const [title, assigned_to, priority, recurrence, d] of chores) must(await c.from('chores').insert({ ...H, title, assigned_to, priority, recurrence, recurrence_interval: 1, due_date: day(d) }))
const sidai = must(await c.from('chores').select('id').eq('household_id', hid).eq('title', 'Sidai baju').single())
must(await S.c.rpc('complete_chore', { p_chore_id: sidai.id }))

// Calendar
const events = [
  ['Mesyuarat PIBG sekolah Aiman', at(1, 9), at(1, 11), [A.id, S.id], 'SK Taman Melati'],
  ['Kenduri kahwin Kak Long', at(3, 12), at(3, 15), [A.id, S.id, K.id], 'Dewan Seri Melati'],
  ['Servis kereta Myvi', at(2, 10), at(2, 12), [A.id], 'Bengkel Ah Seng'],
  ['Latihan bola Aiman', at(0, 17), at(0, 19), [K.id], 'Padang Taman Melati'],
  ['Makan malam keluarga', at(5, 20), at(5, 22), [A.id, S.id, K.id], 'Rumah Tok Wan'],
]
for (const [title, starts_at, ends_at, member_ids, location] of events) must(await c.from('calendar_events').insert({ ...H, title, starts_at, ends_at, member_ids, location, reminder_minutes: 60 }))

// Pantry
const pantry = [
  ['Susu segar', 1, 'botol', 'dairy_eggs', 'fridge', day(1)], ['Roti Gardenia', 1, 'buku', 'bakery', 'pantry', day(0)],
  ['Yogurt', 4, 'cawan', 'dairy_eggs', 'fridge', day(2)], ['Ayam beku', 2, 'pek', 'meat_seafood', 'freezer', day(45)],
  ['Santan kotak', 3, 'kotak', 'pantry', 'cabinet', day(120)], ['Beras wangi', 1, 'beg', 'pantry', 'pantry', day(200)],
  ['Sos cili', 1, 'botol', 'pantry', 'fridge', day(-2)], ['Telur ayam', 12, 'biji', 'dairy_eggs', 'fridge', day(14)],
]
for (const [name, quantity, unit, category, storage, expires_on] of pantry) must(await c.from('pantry_items').insert({ ...H, name, quantity, unit, category, storage, expires_on }))

// Inventory + maintenance
const ac = must(await c.from('inventory_items').insert({ ...H, name: 'Aircond bilik utama', category: 'appliance', brand: 'Daikin', model: 'FTKF25', location: 'Bilik utama', purchase_date: day(-700), purchase_price: 1899, warranty_expires_on: day(395) }).select('id').single())
const fridge = must(await c.from('inventory_items').insert({ ...H, name: 'Peti sejuk', category: 'appliance', brand: 'Panasonic', model: 'NR-BX421', location: 'Dapur', purchase_date: day(-400), purchase_price: 2499, warranty_expires_on: day(330) }).select('id').single())
const wm = must(await c.from('inventory_items').insert({ ...H, name: 'Mesin basuh', category: 'appliance', brand: 'Samsung', model: 'WW80T', location: 'Ampaian', purchase_date: day(-900), purchase_price: 1599, warranty_expires_on: day(-170) }).select('id').single())
must(await c.from('inventory_items').insert({ ...H, name: 'Perodua Myvi', category: 'vehicle', brand: 'Perodua', model: 'Myvi 1.5 AV', location: 'Porch', purchase_date: day(-1100), purchase_price: 59000 }))
must(await c.from('inventory_items').insert({ ...H, name: 'Smart TV 55"', category: 'electronics', brand: 'Sony', model: 'Bravia X80L', location: 'Ruang tamu', purchase_date: day(-200), purchase_price: 3299, warranty_expires_on: day(530) }))
must(await c.from('maintenance_schedules').insert({ ...H, inventory_item_id: ac.id, title: 'Servis aircond', interval_months: 6, next_due_date: day(4), remind_days_before: 7, last_service_date: day(-178) }))
must(await c.from('maintenance_schedules').insert({ ...H, inventory_item_id: fridge.id, title: 'Cuci getah pintu peti sejuk', interval_months: 3, next_due_date: day(25), remind_days_before: 7 }))
must(await c.from('maintenance_schedules').insert({ ...H, inventory_item_id: wm.id, title: 'Cuci drum mesin basuh', interval_months: 1, next_due_date: day(9), remind_days_before: 3 }))
must(await c.from('maintenance_records').insert({ ...H, inventory_item_id: ac.id, title: 'Servis aircond', service_date: day(-178), cost: 120, technician_name: 'Encik Rahman Aircond', technician_contact: '012-345 6789', description: 'Cuci filter dan isi gas' }))

// Bills
const bills = [
  ['Bil TNB', 'electricity', 187.4, 2, 'monthly', '2200 1234 5678'], ['Air Selangor', 'water', 42.1, 6, 'monthly', 'AS-998812'],
  ['Unifi 300Mbps', 'internet', 139, 9, 'monthly', null], ['Sewa rumah', 'rent', 1500, 10, 'monthly', null],
  ['Insurans kereta', 'insurance', 1120, 40, 'yearly', null], ['Netflix', 'subscription', 55, -1, 'monthly', null],
]
for (const [name, category, amount, d, recurrence, reference] of bills) must(await c.from('bills').insert({ ...H, name, category, amount, due_date: day(d), recurrence, reference }))
const netflix = must(await c.from('bills').select('id').eq('household_id', hid).eq('name', 'Netflix').single())
must(await c.rpc('pay_bill', { p_bill_id: netflix.id, p_amount: 55, p_paid_on: day(0), p_paid_by: A.id, p_split_with: null }))

// Expenses
const all = [A.id, S.id, K.id]
const exps = [
  ['Barang dapur Mydin', 286.5, S.id, -1, all, 'groceries'], ['Makan malam nasi kandar', 64.8, A.id, -3, all, 'dining'],
  ['Minyak kereta', 120, A.id, -4, [A.id, S.id], 'transport'], ['Ubat klinik', 45, S.id, -6, [S.id, K.id], 'health'],
  ['Barang dapur Lotus\'s', 198.3, A.id, -9, all, 'groceries'], ['Gas memasak', 26, S.id, -12, [A.id, S.id], 'utilities'],
]
for (const [d, amt, by, dd, parts, cat] of exps) must(await c.rpc('save_expense', { p_household_id: hid, p_description: d, p_amount: amt, p_paid_by: by, p_spent_on: day(dd), p_participants: parts, p_category: cat }))

fs.writeFileSync(new URL('./demo-users.json', import.meta.url), JSON.stringify({ hid, users: [A, S, K].map((u) => ({ email: u.email, name: u.name, id: u.id })), PW }, null, 2))
console.log('seeded', hid)
