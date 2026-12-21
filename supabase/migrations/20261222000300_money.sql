-- =============================================================================
-- RumahKu · Migration 0008 · Phase 4: bills, shared expenses & settlements
-- -----------------------------------------------------------------------------
-- Amounts are numeric(12,2) in the household currency (RM by default).
-- Expenses and their shares are written only through save_expense(), which
-- splits equally (to the sen, remainder spread over the first people) or
-- checks that custom shares add up exactly to the total.
-- Only creates new objects; nothing existing is dropped or altered.
-- =============================================================================

-- =============================================================================
-- Bills
-- =============================================================================
create table public.bills (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households (id) on delete cascade,
  name          text not null check (char_length(btrim(name)) between 1 and 120),
  category      text not null default 'other' check (category in (
                  'electricity', 'water', 'internet', 'rent', 'mortgage', 'phone', 'gas',
                  'tv', 'insurance', 'loan', 'subscription', 'other')),
  amount        numeric(12, 2) not null check (amount > 0 and amount < 10000000),
  due_date      date not null,
  recurrence    text not null default 'monthly' check (recurrence in ('none', 'monthly', 'quarterly', 'yearly')),
  reference     text check (reference is null or char_length(reference) <= 80),
  notes         text check (notes is null or char_length(notes) <= 1000),
  paid_at       timestamptz,
  created_by    uuid references public.profiles (id) on delete set null,
  updated_by    uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint bills_id_household_key unique (id, household_id),
  constraint bills_recurring_never_paid check (recurrence = 'none' or paid_at is null)
);

comment on table public.bills is
  'A bill. Recurring bills keep one row whose due_date moves forward one period per payment; payments are kept in bill_payments.';

create index bills_household_due_idx on public.bills (household_id, paid_at, due_date);

create table public.bill_payments (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households (id) on delete cascade,
  bill_id       uuid not null,
  bill_name     text not null,
  due_date      date not null,
  amount        numeric(12, 2) not null check (amount > 0 and amount < 10000000),
  paid_on       date not null,
  paid_by       uuid references public.profiles (id) on delete set null,
  expense_id    uuid,
  recorded_by   uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  constraint bill_payments_bill_fk foreign key (bill_id, household_id)
    references public.bills (id, household_id) on delete cascade
);

create index bill_payments_household_idx on public.bill_payments (household_id, paid_on desc);
create index bill_payments_bill_idx on public.bill_payments (bill_id, created_at desc);

create or replace function private.bills_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.name := btrim(new.name);
  if tg_op = 'INSERT' then
    new.paid_at := null;
  elsif coalesce(current_setting('rumahku.quiet', true), '') <> 'on' then
    new.paid_at := old.paid_at;
  end if;
  return new;
end;
$$;

create trigger bills_stamp before insert or update on public.bills
  for each row execute function private.stamp_household_row();
create trigger bills_before_write before insert or update on public.bills
  for each row execute function private.bills_before_write();
create trigger bills_log_activity after insert or update or delete on public.bills
  for each row execute function private.log_row_activity('bill', 'name');

-- =============================================================================
-- Shared expenses
-- =============================================================================
create table public.expenses (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households (id) on delete cascade,
  description   text not null check (char_length(btrim(description)) between 1 and 120),
  amount        numeric(12, 2) not null check (amount > 0 and amount < 10000000),
  paid_by       uuid references public.profiles (id) on delete set null,
  spent_on      date not null,
  category      text not null default 'other' check (category in (
                  'groceries', 'utilities', 'rent', 'dining', 'transport', 'household',
                  'entertainment', 'health', 'education', 'travel', 'other')),
  split_method  text not null default 'equal' check (split_method in ('equal', 'custom')),
  notes         text check (notes is null or char_length(notes) <= 1000),
  created_by    uuid references public.profiles (id) on delete set null,
  updated_by    uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint expenses_id_household_key unique (id, household_id)
);

create index expenses_household_date_idx on public.expenses (household_id, spent_on desc, created_at desc);

create table public.expense_shares (
  expense_id    uuid not null,
  household_id  uuid not null references public.households (id) on delete cascade,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  amount        numeric(12, 2) not null check (amount >= 0),
  primary key (expense_id, user_id),
  constraint expense_shares_expense_fk foreign key (expense_id, household_id)
    references public.expenses (id, household_id) on delete cascade
);

create index expense_shares_household_idx on public.expense_shares (household_id, user_id);

alter table public.bill_payments
  add constraint bill_payments_expense_fk foreign key (expense_id, household_id)
    references public.expenses (id, household_id) on delete set null (expense_id);

create table public.settlements (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households (id) on delete cascade,
  from_user     uuid references public.profiles (id) on delete set null,
  to_user       uuid references public.profiles (id) on delete set null,
  amount        numeric(12, 2) not null check (amount > 0 and amount < 10000000),
  settled_on    date not null,
  note          text check (note is null or char_length(note) <= 300),
  created_by    uuid references public.profiles (id) on delete set null,
  updated_by    uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint settlements_two_people check (from_user is distinct from to_user)
);

comment on table public.settlements is 'A repayment: from_user paid to_user back.';

create index settlements_household_idx on public.settlements (household_id, settled_on desc);

create or replace function private.settlements_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.assert_member(new.household_id, new.from_user);
  perform private.assert_member(new.household_id, new.to_user);
  if new.from_user is null or new.to_user is null then
    raise exception 'Choose who paid and who received.' using errcode = '23502';
  end if;
  return new;
end;
$$;

create or replace function private.settlements_log_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.settlements;
begin
  v_row := case when tg_op = 'DELETE' then old else new end;
  perform private.log_activity(v_row.household_id,
    case when tg_op = 'DELETE' then 'settlement.deleted' else 'settlement.added' end,
    'settlement', v_row.id,
    jsonb_build_object(
      'amount', v_row.amount,
      'from_name', (select coalesce(nullif(p.full_name, ''), split_part(p.email, '@', 1)) from public.profiles p where p.id = v_row.from_user),
      'to_name', (select coalesce(nullif(p.full_name, ''), split_part(p.email, '@', 1)) from public.profiles p where p.id = v_row.to_user)));
  return null;
end;
$$;

create trigger settlements_stamp before insert or update on public.settlements
  for each row execute function private.stamp_household_row();
create trigger settlements_before_insert before insert on public.settlements
  for each row execute function private.settlements_before_insert();
create trigger settlements_log_activity after insert or delete on public.settlements
  for each row execute function private.settlements_log_activity();

create trigger expenses_stamp before insert or update on public.expenses
  for each row execute function private.stamp_household_row();
create trigger expenses_log_activity after insert or update or delete on public.expenses
  for each row execute function private.log_row_activity('expense', 'description');

-- -----------------------------------------------------------------------------
-- save_expense: create (p_expense_id null) or replace an expense and its shares.
--   p_participants   who shares the cost
--   p_custom_amounts same order as p_participants, only for split_method 'custom'
-- Only the creator, the payer or an owner/admin may edit an existing expense.
-- -----------------------------------------------------------------------------
create or replace function public.save_expense(
  p_household_id   uuid,
  p_description    text,
  p_amount         numeric,
  p_paid_by        uuid,
  p_spent_on       date,
  p_participants   uuid[],
  p_split_method   text default 'equal',
  p_custom_amounts numeric[] default null,
  p_category       text default 'other',
  p_notes          text default null,
  p_expense_id     uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := p_expense_id;
  v_existing public.expenses;
  v_people uuid[];
  v_n int;
  v_cents bigint;
  v_base bigint;
  v_extra int;
  v_sum numeric := 0;
  i int;
begin
  if not private.is_household_member(p_household_id) then
    raise exception 'Household not found.' using errcode = '42501';
  end if;
  if p_amount is null or p_amount <= 0 or p_amount <> round(p_amount, 2) then
    raise exception 'Enter an amount above zero (at most 2 decimal places).' using errcode = '22023';
  end if;
  if p_split_method not in ('equal', 'custom') then
    raise exception 'Unknown split method.' using errcode = '22023';
  end if;
  if p_paid_by is null then
    raise exception 'Choose who paid.' using errcode = '22023';
  end if;
  perform private.assert_member(p_household_id, p_paid_by);

  -- participants: unique, in the order given, all current members
  select array_agg(x order by ord) into v_people
    from (select distinct on (x) x, ord from unnest(p_participants) with ordinality as t(x, ord)
           where x is not null order by x, ord) d;
  v_n := coalesce(cardinality(v_people), 0);
  if v_n = 0 then
    raise exception 'Choose at least one person to share the cost.' using errcode = '22023';
  end if;
  for i in 1 .. v_n loop
    perform private.assert_member(p_household_id, v_people[i]);
  end loop;

  if p_split_method = 'custom' then
    if p_custom_amounts is null or cardinality(p_custom_amounts) <> cardinality(p_participants) then
      raise exception 'Give an amount for every person.' using errcode = '22023';
    end if;
    if cardinality(p_participants) <> v_n then
      raise exception 'Each person can only appear once.' using errcode = '22023';
    end if;
    for i in 1 .. v_n loop
      if p_custom_amounts[i] is null or p_custom_amounts[i] < 0 or p_custom_amounts[i] <> round(p_custom_amounts[i], 2) then
        raise exception 'Shares must be zero or more, with at most 2 decimal places.' using errcode = '22023';
      end if;
      v_sum := v_sum + p_custom_amounts[i];
    end loop;
    if v_sum <> p_amount then
      raise exception 'The shares add up to %, but the total is %.', v_sum, p_amount using errcode = '22023';
    end if;
  end if;

  if v_id is null then
    insert into public.expenses (household_id, description, amount, paid_by, spent_on, category, split_method, notes)
    values (p_household_id, btrim(p_description), p_amount, p_paid_by, coalesce(p_spent_on, private.household_today(p_household_id)),
            coalesce(p_category, 'other'), p_split_method, nullif(btrim(coalesce(p_notes, '')), ''))
    returning id into v_id;
  else
    select * into v_existing from public.expenses where id = v_id and household_id = p_household_id for update;
    if not found then
      raise exception 'Expense not found.' using errcode = 'P0002';
    end if;
    if not (v_existing.created_by = auth.uid() or v_existing.paid_by = auth.uid()
            or private.has_household_role(p_household_id, array['owner','admin']::public.household_role[])) then
      raise exception 'Only the person who added or paid this expense, or an admin, can change it.' using errcode = '42501';
    end if;
    update public.expenses
       set description = btrim(p_description), amount = p_amount, paid_by = p_paid_by,
           spent_on = coalesce(p_spent_on, spent_on), category = coalesce(p_category, 'other'),
           split_method = p_split_method, notes = nullif(btrim(coalesce(p_notes, '')), '')
     where id = v_id;
    delete from public.expense_shares where expense_id = v_id;
  end if;

  if p_split_method = 'equal' then
    v_cents := (p_amount * 100)::bigint;
    v_base := v_cents / v_n;
    v_extra := (v_cents - v_base * v_n)::int;
    for i in 1 .. v_n loop
      insert into public.expense_shares (expense_id, household_id, user_id, amount)
      values (v_id, p_household_id, v_people[i], (v_base + case when i <= v_extra then 1 else 0 end) / 100.0);
    end loop;
  else
    for i in 1 .. v_n loop
      insert into public.expense_shares (expense_id, household_id, user_id, amount)
      values (v_id, p_household_id, p_participants[i], p_custom_amounts[i]);
    end loop;
  end if;

  return v_id;
end;
$$;

-- Per-person totals for a household. net > 0: the household owes them;
-- net < 0: they owe the household. Runs with the caller's RLS.
create or replace function public.get_household_balances(p_household_id uuid)
returns table (user_id uuid, paid numeric, share numeric, settled_out numeric, settled_in numeric, net numeric)
language sql
stable
security invoker
set search_path = ''
as $$
  with people as (
    select e.paid_by as uid from public.expenses e where e.household_id = p_household_id and e.paid_by is not null
    union select s.user_id from public.expense_shares s where s.household_id = p_household_id
    union select t.from_user from public.settlements t where t.household_id = p_household_id and t.from_user is not null
    union select t.to_user from public.settlements t where t.household_id = p_household_id and t.to_user is not null
  ),
  totals as (
    select p.uid,
      coalesce((select sum(e.amount) from public.expenses e where e.household_id = p_household_id and e.paid_by = p.uid), 0) as paid,
      coalesce((select sum(s.amount) from public.expense_shares s where s.household_id = p_household_id and s.user_id = p.uid), 0) as share,
      coalesce((select sum(t.amount) from public.settlements t where t.household_id = p_household_id and t.from_user = p.uid), 0) as settled_out,
      coalesce((select sum(t.amount) from public.settlements t where t.household_id = p_household_id and t.to_user = p.uid), 0) as settled_in
    from people p
  )
  select uid, paid, share, settled_out, settled_in, paid - share + settled_out - settled_in
    from totals
   order by 6 desc;
$$;

-- -----------------------------------------------------------------------------
-- pay_bill: record a payment. One-off bills close; recurring bills move to the
-- next period. Optionally records the payment as a shared expense split
-- equally among p_split_with.
-- -----------------------------------------------------------------------------
create or replace function public.pay_bill(
  p_bill_id     uuid,
  p_amount      numeric,
  p_paid_on     date,
  p_paid_by     uuid,
  p_split_with  uuid[] default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_bill public.bills;
  v_payment uuid;
  v_expense uuid;
  v_step interval;
begin
  select * into v_bill from public.bills where id = p_bill_id for update;
  if not found or not private.is_household_member(v_bill.household_id) then
    raise exception 'Bill not found.' using errcode = 'P0002';
  end if;
  if v_bill.recurrence = 'none' and v_bill.paid_at is not null then
    raise exception 'This bill is already paid.' using errcode = '22023';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Enter the amount paid.' using errcode = '22023';
  end if;
  perform private.assert_member(v_bill.household_id, p_paid_by);

  if p_split_with is not null and cardinality(p_split_with) > 0 then
    v_expense := public.save_expense(v_bill.household_id, v_bill.name, p_amount, p_paid_by, p_paid_on,
                                     p_split_with, 'equal', null, 'utilities', 'Bill payment', null);
  end if;

  perform set_config('rumahku.quiet', 'on', true);
  insert into public.bill_payments (household_id, bill_id, bill_name, due_date, amount, paid_on, paid_by, expense_id, recorded_by)
  values (v_bill.household_id, v_bill.id, v_bill.name, v_bill.due_date, p_amount,
          coalesce(p_paid_on, private.household_today(v_bill.household_id)), p_paid_by, v_expense, auth.uid())
  returning id into v_payment;

  if v_bill.recurrence = 'none' then
    update public.bills set paid_at = now() where id = v_bill.id;
  else
    v_step := case v_bill.recurrence when 'monthly' then interval '1 month'
                                     when 'quarterly' then interval '3 months'
                                     else interval '1 year' end;
    update public.bills set due_date = (due_date + v_step)::date where id = v_bill.id;
  end if;
  perform set_config('rumahku.quiet', 'off', true);

  perform private.log_activity(v_bill.household_id, 'bill.paid', 'bill', v_bill.id,
    jsonb_build_object('name', v_bill.name, 'amount', p_amount));
  return v_payment;
end;
$$;

-- Undo the most recent payment of a bill (and its linked expense, if any).
create or replace function public.undo_bill_payment(p_bill_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_bill public.bills;
  v_pay public.bill_payments;
begin
  select * into v_bill from public.bills where id = p_bill_id for update;
  if not found or not private.is_household_member(v_bill.household_id) then
    raise exception 'Bill not found.' using errcode = 'P0002';
  end if;
  select * into v_pay from public.bill_payments where bill_id = p_bill_id order by created_at desc limit 1;
  if not found then
    raise exception 'There is no payment to undo.' using errcode = '22023';
  end if;

  perform set_config('rumahku.quiet', 'on', true);
  delete from public.bill_payments where id = v_pay.id;
  if v_pay.expense_id is not null then
    delete from public.expenses where id = v_pay.expense_id;
  end if;
  update public.bills
     set paid_at = null,
         due_date = case when recurrence = 'none' then due_date else v_pay.due_date end
   where id = p_bill_id;
  perform set_config('rumahku.quiet', 'off', true);

  perform private.log_activity(v_bill.household_id, 'bill.payment_undone', 'bill', v_bill.id,
    jsonb_build_object('name', v_bill.name, 'amount', v_pay.amount));
end;
$$;

-- =============================================================================
-- Row Level Security & privileges
-- =============================================================================
alter table public.bills enable row level security;
alter table public.bill_payments enable row level security;
alter table public.expenses enable row level security;
alter table public.expense_shares enable row level security;
alter table public.settlements enable row level security;

create policy "bills: members can read" on public.bills for select to authenticated
  using (private.is_household_member(household_id));
create policy "bills: members can add" on public.bills for insert to authenticated
  with check (private.is_household_member(household_id));
create policy "bills: members can update" on public.bills for update to authenticated
  using (private.is_household_member(household_id)) with check (private.is_household_member(household_id));
create policy "bills: members can delete" on public.bills for delete to authenticated
  using (private.is_household_member(household_id));

create policy "bill_payments: members can read" on public.bill_payments for select to authenticated
  using (private.is_household_member(household_id));

create policy "expenses: members can read" on public.expenses for select to authenticated
  using (private.is_household_member(household_id));
create policy "expenses: creator, payer or admin can delete" on public.expenses for delete to authenticated
  using (private.is_household_member(household_id)
         and (created_by = auth.uid() or paid_by = auth.uid()
              or private.has_household_role(household_id, array['owner','admin']::public.household_role[])));

create policy "expense_shares: members can read" on public.expense_shares for select to authenticated
  using (private.is_household_member(household_id));

create policy "settlements: members can read" on public.settlements for select to authenticated
  using (private.is_household_member(household_id));
create policy "settlements: members can add" on public.settlements for insert to authenticated
  with check (private.is_household_member(household_id));
create policy "settlements: creator or admin can delete" on public.settlements for delete to authenticated
  using (private.is_household_member(household_id)
         and (created_by = auth.uid()
              or private.has_household_role(household_id, array['owner','admin']::public.household_role[])));

revoke all on public.bills, public.bill_payments, public.expenses, public.expense_shares, public.settlements
  from anon, authenticated;

grant select, delete on public.bills to authenticated;
grant insert (household_id, name, category, amount, due_date, recurrence, reference, notes) on public.bills to authenticated;
grant update (name, category, amount, due_date, recurrence, reference, notes) on public.bills to authenticated;
grant select on public.bill_payments to authenticated;
grant select, delete on public.expenses to authenticated;
grant select on public.expense_shares to authenticated;
grant select, delete on public.settlements to authenticated;
grant insert (household_id, from_user, to_user, amount, settled_on, note) on public.settlements to authenticated;

revoke all on function private.bills_before_write() from public, anon, authenticated;
revoke all on function private.settlements_before_insert() from public, anon, authenticated;
revoke all on function private.settlements_log_activity() from public, anon, authenticated;

revoke execute on function public.save_expense(uuid, text, numeric, uuid, date, uuid[], text, numeric[], text, text, uuid) from public, anon;
revoke execute on function public.get_household_balances(uuid) from public, anon;
revoke execute on function public.pay_bill(uuid, numeric, date, uuid, uuid[]) from public, anon;
revoke execute on function public.undo_bill_payment(uuid) from public, anon;
grant execute on function public.save_expense(uuid, text, numeric, uuid, date, uuid[], text, numeric[], text, text, uuid) to authenticated;
grant execute on function public.get_household_balances(uuid) to authenticated;
grant execute on function public.pay_bill(uuid, numeric, date, uuid, uuid[]) to authenticated;
grant execute on function public.undo_bill_payment(uuid) to authenticated;

alter publication supabase_realtime add table
  public.bills, public.bill_payments, public.expenses, public.expense_shares, public.settlements;
