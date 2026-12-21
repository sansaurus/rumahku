-- =============================================================================
-- RumahKu · Phases 2–5 module tests (pgTAP): chores, calendar, inventory,
-- maintenance, file storage, bills, expenses, settlements, pantry.
-- Run with:  npx supabase test db
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;

select plan(80);

-- Aisyah (a) owns "Rumah A" with member Chong (c). Ben (b) owns "Rumah B".
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@example.com', now(), '{"full_name":"Aisyah"}', now(), now()),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b@example.com', now(), '{"full_name":"Ben"}', now(), now()),
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c@example.com', now(), '{"full_name":"Chong"}', now(), now());

create temp table ctx (k text primary key, v uuid);
grant all on ctx to authenticated, anon;
create temp table vals (k text primary key, d date, n numeric);
grant all on vals to authenticated, anon;

create function pg_temp.as_user(p text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', case p when 'a' then '00000000-0000-0000-0000-0000000000a1'
                                    when 'b' then '00000000-0000-0000-0000-0000000000b1'
                                    else '00000000-0000-0000-0000-0000000000c1' end,
                      'role', 'authenticated')::text, true);
$$;
create function pg_temp.id(p text) returns uuid language sql stable as $$ select v from ctx where k = p $$;
create function pg_temp.d(p text) returns date language sql stable as $$ select d from vals where k = p $$;
grant execute on function pg_temp.as_user(text), pg_temp.id(text), pg_temp.d(text) to authenticated, anon;

select pg_temp.as_user('a');
insert into ctx values ('hA', public.create_household('Rumah A'));
insert into public.household_members (household_id, user_id, role) values (pg_temp.id('hA'), '00000000-0000-0000-0000-0000000000c1', 'member');
select pg_temp.as_user('b');
insert into ctx values ('hB', public.create_household('Rumah B'));
insert into vals values ('today', private.household_today(pg_temp.id('hA')), null);
insert into ctx values ('a', '00000000-0000-0000-0000-0000000000a1'), ('b', '00000000-0000-0000-0000-0000000000b1'), ('c', '00000000-0000-0000-0000-0000000000c1');

set local role authenticated;

-- =============================================================================
-- Chores
-- =============================================================================
select pg_temp.as_user('a');
with x as (
  insert into public.chores (household_id, title, assigned_to, priority, due_date)
  values (pg_temp.id('hA'), '  Buang sampah ', pg_temp.id('c'), 'high', pg_temp.d('today')) returning id)
insert into ctx select 'choreOnce', id from x;
select is((select title from public.chores where id = pg_temp.id('choreOnce')), 'Buang sampah', 'chore is created (title trimmed)');
select throws_ok(
  $$ insert into public.chores (household_id, title, assigned_to) values (pg_temp.id('hA'), 'x', pg_temp.id('b')) $$,
  '23503', null, 'chores cannot be assigned to someone outside the household');
select throws_ok(
  $$ insert into public.chores (household_id, title, completed_at) values (pg_temp.id('hA'), 'x', now()) $$,
  '42501', null, 'completion cannot be written directly');
select is(public.complete_chore(pg_temp.id('choreOnce')), null::date, 'one-off chore completes');
select is((select completed_by from public.chores where id = pg_temp.id('choreOnce')), pg_temp.id('a'), 'who completed it is recorded');
select throws_ok($$ select public.complete_chore(pg_temp.id('choreOnce')) $$, '22023', null, 'a one-off chore cannot be completed twice');
select lives_ok($$ select public.undo_chore_completion(pg_temp.id('choreOnce')) $$, 'completion can be undone');
select is((select completed_at from public.chores where id = pg_temp.id('choreOnce')), null, 'undo reopens the chore');

with x as (
  insert into public.chores (household_id, title, recurrence, due_date)
  values (pg_temp.id('hA'), 'Mop floor', 'weekly', pg_temp.d('today') - 15) returning id)
insert into ctx select 'choreWeekly', id from x;
select is(public.complete_chore(pg_temp.id('choreWeekly')), pg_temp.d('today') + 6, 'recurring chore moves to its next date after today');
select is((select due_date from public.chore_completions where chore_id = pg_temp.id('choreWeekly')), pg_temp.d('today') - 15,
  'completion history keeps the date it was due');
select throws_ok(
  $$ insert into public.chores (household_id, title, recurrence) values (pg_temp.id('hA'), 'x', 'daily') $$,
  '23514', null, 'recurring chores need a due date');

select pg_temp.as_user('c');
select lives_ok($$ select public.undo_chore_completion(pg_temp.id('choreWeekly')) $$, 'another member can undo');
select is((select due_date from public.chores where id = pg_temp.id('choreWeekly')), pg_temp.d('today') - 15, 'undo puts the due date back');
select is(public.complete_chore(pg_temp.id('choreWeekly')), pg_temp.d('today') + 6, 'Chong completes the weekly chore');

select pg_temp.as_user('b');
select is((select count(*)::int from public.chores), 0, 'outsider cannot see chores');
select is((select count(*)::int from public.chore_completions), 0, 'outsider cannot see chore history');
select throws_ok($$ insert into public.chores (household_id, title) values (pg_temp.id('hA'), 'x') $$, '42501', null, 'outsider cannot add chores');
select throws_ok($$ select public.complete_chore(pg_temp.id('choreWeekly')) $$, 'P0002', null, 'outsider cannot complete chores');
update public.chores set title = 'Hacked' where id = pg_temp.id('choreOnce');
delete from public.chores where id = pg_temp.id('choreOnce');

select pg_temp.as_user('a');
select is((select title from public.chores where id = pg_temp.id('choreOnce')), 'Buang sampah', 'outsider update/delete had no effect');

-- =============================================================================
-- Calendar
-- =============================================================================
with x as (
  insert into public.calendar_events (household_id, title, starts_at, ends_at, member_ids, reminder_minutes)
  values (pg_temp.id('hA'), 'Klinik gigi', now() + interval '1 day', now() + interval '1 day 1 hour',
          array[pg_temp.id('a'), pg_temp.id('c'), pg_temp.id('a')], 60) returning id)
insert into ctx select 'event', id from x;
select is((select cardinality(member_ids) from public.calendar_events where id = pg_temp.id('event')), 2, 'event members are de-duplicated');
select throws_ok(
  $$ insert into public.calendar_events (household_id, title, starts_at, ends_at, member_ids)
     values (pg_temp.id('hA'), 'x', now(), now(), array[pg_temp.id('b')]) $$,
  '23503', null, 'events cannot be assigned to outsiders');
select throws_ok(
  $$ insert into public.calendar_events (household_id, title, starts_at, ends_at) values (pg_temp.id('hA'), 'x', now(), now() - interval '1 hour') $$,
  '23514', null, 'an event cannot end before it starts');
select pg_temp.as_user('c');
update public.calendar_events set title = 'Klinik gigi (Aisyah)' where id = pg_temp.id('event');
select is((select title from public.calendar_events where id = pg_temp.id('event')), 'Klinik gigi (Aisyah)', 'members can edit events');
select is((select updated_by from public.calendar_events where id = pg_temp.id('event')), pg_temp.id('c'), 'the editor is recorded');
select pg_temp.as_user('b');
select is((select count(*)::int from public.calendar_events), 0, 'outsider cannot see events');

-- =============================================================================
-- Inventory & maintenance
-- =============================================================================
select pg_temp.as_user('a');
with x as (
  insert into public.inventory_items (household_id, name, category, brand, model, location, purchase_price, warranty_expires_on, photo_path)
  values (pg_temp.id('hA'), 'Aircon bilik', 'appliance', 'Daikin', 'FTKF25', 'Bedroom', 1899.00, pg_temp.d('today') + 300,
          pg_temp.id('hA')::text || '/inventory/photo.jpg') returning id)
insert into ctx select 'aircon', id from x;
select isnt(pg_temp.id('aircon'), null, 'inventory item is created');
select throws_ok(
  $$ insert into public.inventory_items (household_id, name, photo_path) values (pg_temp.id('hA'), 'x', pg_temp.id('hB')::text || '/x.jpg') $$,
  '23514', null, 'an item cannot point at another household''s files');
with x as (
  insert into public.maintenance_schedules (household_id, inventory_item_id, title, interval_months, next_due_date)
  values (pg_temp.id('hA'), pg_temp.id('aircon'), 'Aircon servicing', 6, pg_temp.d('today') + 10) returning id)
insert into ctx select 'sched', id from x;
with x as (
  insert into public.maintenance_records (household_id, schedule_id, title, service_date, cost, technician_name, technician_contact)
  values (pg_temp.id('hA'), pg_temp.id('sched'), 'Aircon servicing', pg_temp.d('today'), 150, 'Ah Kow Aircon', '012-3456789') returning id)
insert into ctx select 'rec', id from x;
select is((select next_due_date from public.maintenance_schedules where id = pg_temp.id('sched')),
  (pg_temp.d('today') + interval '6 months')::date, 'logging a service moves the next due date forward');
select is((select inventory_item_id from public.maintenance_records where id = pg_temp.id('rec')), pg_temp.id('aircon'),
  'service record is linked to the item through its schedule');
insert into public.maintenance_records (household_id, schedule_id, title, service_date) values (pg_temp.id('hA'), pg_temp.id('sched'), 'Old service', pg_temp.d('today') - 100);
select is((select next_due_date from public.maintenance_schedules where id = pg_temp.id('sched')),
  (pg_temp.d('today') + interval '6 months')::date, 'adding an older record does not move the schedule back');
select is((select count(*)::int from public.maintenance_records where inventory_item_id = pg_temp.id('aircon')), 2, 'item shows its full service history');
insert into public.inventory_documents (household_id, item_id, kind, file_path, file_name)
values (pg_temp.id('hA'), pg_temp.id('aircon'), 'receipt', pg_temp.id('hA')::text || '/inventory/receipt.pdf', 'receipt.pdf');
select is((select uploaded_by from public.inventory_documents where item_id = pg_temp.id('aircon')), pg_temp.id('a'), 'document uploader is recorded');

select pg_temp.as_user('b');
select is((select count(*)::int from public.inventory_items) + (select count(*)::int from public.maintenance_schedules)
          + (select count(*)::int from public.maintenance_records) + (select count(*)::int from public.inventory_documents), 0,
  'outsider cannot see inventory, documents or maintenance');
select throws_ok(
  $$ insert into public.maintenance_records (household_id, title, service_date) values (pg_temp.id('hA'), 'x', current_date) $$,
  '42501', null, 'outsider cannot add service records');

-- Storage: one folder per household
select pg_temp.as_user('a');
select lives_ok(
  $$ insert into storage.objects (bucket_id, name, owner) values ('household-files', pg_temp.id('hA')::text || '/inventory/a.jpg', pg_temp.id('a')) $$,
  'members can upload to their household folder');
select pg_temp.as_user('b');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, owner) values ('household-files', pg_temp.id('hA')::text || '/inventory/evil.jpg', pg_temp.id('b')) $$,
  '42501', null, 'outsiders cannot upload into another household''s folder');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, owner) values ('household-files', 'not-a-household/x.jpg', pg_temp.id('b')) $$,
  '42501', null, 'files must go in a household folder');
select is((select count(*)::int from storage.objects where bucket_id = 'household-files'), 0, 'outsider cannot list another household''s files');
select lives_ok(
  $$ insert into storage.objects (bucket_id, name, owner) values ('household-files', pg_temp.id('hB')::text || '/inventory/b.jpg', pg_temp.id('b')) $$,
  'outsider can use their own household folder');

select pg_temp.as_user('a');
delete from public.inventory_items where id = pg_temp.id('aircon');
select is((select inventory_item_id from public.maintenance_schedules where id = pg_temp.id('sched')), null,
  'deleting an item keeps its schedule (unlinked)');
select is((select count(*)::int from public.inventory_documents), 0, 'deleting an item removes its document records');

-- =============================================================================
-- Bills
-- =============================================================================
with x as (
  insert into public.bills (household_id, name, category, amount, due_date, recurrence)
  values (pg_temp.id('hA'), 'TNB', 'electricity', 120.50, pg_temp.d('today') - 3, 'monthly') returning id)
insert into ctx select 'tnb', id from x;
select throws_ok(
  $$ insert into public.bills (household_id, name, amount, due_date, paid_at) values (pg_temp.id('hA'), 'x', 1, current_date, now()) $$,
  '42501', null, 'paid state cannot be written directly');
select lives_ok($$ select public.pay_bill(pg_temp.id('tnb'), 120.50, pg_temp.d('today'), pg_temp.id('a')) $$, 'a recurring bill can be paid');
select is((select due_date from public.bills where id = pg_temp.id('tnb')), (pg_temp.d('today') - 3 + interval '1 month')::date,
  'paying a monthly bill moves it to next month');
select is((select due_date from public.bill_payments where bill_id = pg_temp.id('tnb')), pg_temp.d('today') - 3, 'payment history keeps the period');
select lives_ok($$ select public.undo_bill_payment(pg_temp.id('tnb')) $$, 'a payment can be undone');
select is((select due_date from public.bills where id = pg_temp.id('tnb')), pg_temp.d('today') - 3, 'undo puts the bill back');

with x as (
  insert into public.bills (household_id, name, amount, due_date, recurrence) values (pg_temp.id('hA'), 'Paip bocor', 80, pg_temp.d('today'), 'none') returning id)
insert into ctx select 'repair', id from x;
select lives_ok($$ select public.pay_bill(pg_temp.id('repair'), 80, null, pg_temp.id('c')) $$, 'a one-off bill can be paid');
select isnt((select paid_at from public.bills where id = pg_temp.id('repair')), null, 'one-off bill is marked paid');
select throws_ok($$ select public.pay_bill(pg_temp.id('repair'), 80, null, pg_temp.id('c')) $$, '22023', null, 'a paid one-off bill cannot be paid again');

with x as (
  insert into public.bills (household_id, name, category, amount, due_date) values (pg_temp.id('hA'), 'Unifi', 'internet', 100, pg_temp.d('today') + 5) returning id)
insert into ctx select 'unifi', id from x;
select lives_ok($$ select public.pay_bill(pg_temp.id('unifi'), 100, pg_temp.d('today'), pg_temp.id('a'), array[pg_temp.id('a'), pg_temp.id('c')]) $$,
  'a bill payment can be split with the household');
select is((select array_agg(s.amount order by s.user_id) from public.expense_shares s join public.bill_payments p on p.expense_id = s.expense_id
           where p.bill_id = pg_temp.id('unifi')), array[50.00, 50.00]::numeric[], 'the split expense has equal shares');

select pg_temp.as_user('b');
select is((select count(*)::int from public.bills) + (select count(*)::int from public.bill_payments), 0, 'outsider cannot see bills');
select throws_ok($$ select public.pay_bill(pg_temp.id('tnb'), 1, null, pg_temp.id('b')) $$, 'P0002', null, 'outsider cannot pay bills');

-- =============================================================================
-- Expenses, balances & settlements
-- =============================================================================
select pg_temp.as_user('a');
select throws_ok(
  $$ select public.save_expense(pg_temp.id('hA'), 'x', 10, pg_temp.id('a'), null, array[pg_temp.id('a'), pg_temp.id('b')]) $$,
  '23503', null, 'outsiders cannot be part of a split');
insert into ctx values ('dinner', public.save_expense(pg_temp.id('hA'), 'Makan malam', 100.01, pg_temp.id('a'), pg_temp.d('today'),
  array[pg_temp.id('a'), pg_temp.id('c')], 'equal', null, 'dining'));
select is((select array_agg(amount order by user_id) from public.expense_shares where expense_id = pg_temp.id('dinner')),
  array[50.01, 50.00]::numeric[], 'equal split is exact to the sen (extra sen goes to the first person)');
select throws_ok(
  $$ select public.save_expense(pg_temp.id('hA'), 'x', 100, pg_temp.id('c'), null, array[pg_temp.id('a'), pg_temp.id('c')], 'custom', array[30, 60]) $$,
  '22023', null, 'custom shares must add up to the total');
select throws_ok(
  $$ select public.save_expense(pg_temp.id('hA'), 'x', 0, pg_temp.id('a'), null, array[pg_temp.id('a')]) $$,
  '22023', null, 'amount must be above zero');

select pg_temp.as_user('c');
insert into ctx values ('groceries', public.save_expense(pg_temp.id('hA'), 'Barang dapur', 100, pg_temp.id('c'), pg_temp.d('today'),
  array[pg_temp.id('a'), pg_temp.id('c')], 'custom', array[30, 70], 'groceries'));
select is((select sum(amount) from public.expense_shares where expense_id = pg_temp.id('groceries')), 100.00, 'custom split is saved');
select throws_ok(
  $$ select public.save_expense(pg_temp.id('hA'), 'Changed', 1, pg_temp.id('c'), null, array[pg_temp.id('c')], 'equal', null, 'other', null, pg_temp.id('dinner')) $$,
  '42501', null, 'a member cannot edit someone else''s expense');
delete from public.expenses where id = pg_temp.id('dinner');
select is((select count(*)::int from public.expenses where id = pg_temp.id('dinner')), 1, 'a member cannot delete someone else''s expense');

-- Aisyah paid 100 (Unifi) + 100.01 (dinner); her shares 50 + 50.01 + 30 → net +70
select is((select net from public.get_household_balances(pg_temp.id('hA')) where user_id = pg_temp.id('a')), 70.00, 'balance: Aisyah is owed RM70');
select is((select net from public.get_household_balances(pg_temp.id('hA')) where user_id = pg_temp.id('c')), -70.00, 'balance: Chong owes RM70');
select throws_ok(
  $$ insert into public.settlements (household_id, from_user, to_user, amount, settled_on) values (pg_temp.id('hA'), pg_temp.id('c'), pg_temp.id('c'), 5, current_date) $$,
  '23514', null, 'cannot settle with yourself');
select throws_ok(
  $$ insert into public.settlements (household_id, from_user, to_user, amount, settled_on) values (pg_temp.id('hA'), pg_temp.id('c'), pg_temp.id('b'), 5, current_date) $$,
  '23503', null, 'cannot settle with an outsider');
insert into public.settlements (household_id, from_user, to_user, amount, settled_on) values (pg_temp.id('hA'), pg_temp.id('c'), pg_temp.id('a'), 70, pg_temp.d('today'));
select is((select array_agg(net order by user_id) from public.get_household_balances(pg_temp.id('hA'))), array[0.00, 0.00]::numeric[],
  'after settling up everyone is even');

select pg_temp.as_user('a');
select lives_ok(
  $$ select public.save_expense(pg_temp.id('hA'), 'Barang dapur (edited)', 100, pg_temp.id('c'), null, array[pg_temp.id('a'), pg_temp.id('c')], 'equal', null, 'groceries', null, pg_temp.id('groceries')) $$,
  'the owner can edit any expense');
select is((select array_agg(amount order by user_id) from public.expense_shares where expense_id = pg_temp.id('groceries')),
  array[50.00, 50.00]::numeric[], 'editing replaces the shares');

select pg_temp.as_user('b');
select is((select count(*)::int from public.expenses) + (select count(*)::int from public.expense_shares) + (select count(*)::int from public.settlements), 0,
  'outsider cannot see expenses, shares or settlements');
select throws_ok(
  $$ select public.save_expense(pg_temp.id('hA'), 'x', 10, pg_temp.id('b'), null, array[pg_temp.id('b')]) $$,
  '42501', null, 'outsider cannot add expenses');
select is((select count(*)::int from public.get_household_balances(pg_temp.id('hA'))), 0, 'outsider gets no balances');

-- =============================================================================
-- Pantry
-- =============================================================================
select pg_temp.as_user('a');
with x as (
  insert into public.pantry_items (household_id, name, quantity, unit, category, storage, expires_on)
  values (pg_temp.id('hA'), 'Susu', 2, 'carton', 'dairy_eggs', 'fridge', pg_temp.d('today') + 2) returning id)
insert into ctx select 'milk', id from x;
select pg_temp.as_user('c');
update public.pantry_items set quantity = quantity - 1 where id = pg_temp.id('milk');
select is((select quantity from public.pantry_items where id = pg_temp.id('milk')), 1.00, 'members can use up pantry items');
select throws_ok($$ update public.pantry_items set quantity = -1 where id = pg_temp.id('milk') $$, '23514', null, 'quantity cannot go below zero');
select pg_temp.as_user('b');
select is((select count(*)::int from public.pantry_items), 0, 'outsider cannot see the pantry');
select throws_ok($$ insert into public.pantry_items (household_id, name) values (pg_temp.id('hA'), 'x') $$, '42501', null, 'outsider cannot add to the pantry');

-- =============================================================================
-- Activity log & anonymous access
-- =============================================================================
select pg_temp.as_user('a');
select ok(
  (select array_agg(distinct action) from public.household_activity_logs where household_id = pg_temp.id('hA'))
    @> array['chore.added', 'chore.completed', 'chore.reopened', 'calendar_event.added', 'calendar_event.updated',
             'inventory_item.added', 'maintenance_record.added', 'bill.paid', 'bill.payment_undone',
             'expense.added', 'settlement.added', 'pantry_item.added'],
  'activity log records every module');
select is((select count(*)::int from public.household_activity_logs where action = 'chore.updated'), 0,
  'completing chores does not add noisy "updated" entries');

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok($$ select * from public.chores $$, '42501', null, 'anon cannot read chores');
select throws_ok($$ select * from public.expenses $$, '42501', null, 'anon cannot read expenses');
select throws_ok($$ select public.save_expense(gen_random_uuid(), 'x', 1, gen_random_uuid(), null, array[gen_random_uuid()]) $$, '42501', null, 'anon cannot call money functions');

select * from finish();
rollback;
