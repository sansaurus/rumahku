-- =============================================================================
-- RumahKu · Migration 0006 · Phase 2: chores & family calendar
-- -----------------------------------------------------------------------------
-- Also adds generic helpers reused by every later module:
--   private.stamp_household_row()   authorship + timestamps, immutable columns
--   private.log_row_activity()      activity feed entries for added/updated/deleted
--   private.assert_member()         "is this user a member of that household?"
--   private.household_today()       today's date in the household's time zone
-- Only creates new objects; nothing existing is dropped or altered.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Generic helpers
-- -----------------------------------------------------------------------------

-- For tables with: household_id, created_by, updated_by, created_at, updated_at.
create or replace function private.stamp_household_row()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := coalesce(auth.uid(), new.created_by);
    new.updated_by := new.created_by;
    new.created_at := now();
    new.updated_at := now();
  else
    new.household_id := old.household_id;
    new.created_by := old.created_by;
    new.created_at := old.created_at;
    new.updated_by := coalesce(auth.uid(), new.updated_by);
    new.updated_at := now();
  end if;
  return new;
end;
$$;

-- Activity feed entries. tg_argv[0] = entity type (e.g. 'chore'),
-- tg_argv[1] = column holding the display name (e.g. 'title').
-- Functions that write several rows in one action set rumahku.quiet = 'on'
-- for the transaction and log one meaningful entry themselves.
create or replace function private.log_row_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_entity text := tg_argv[0];
  v_name_col text := tg_argv[1];
  v_row jsonb;
begin
  if coalesce(current_setting('rumahku.quiet', true), '') = 'on' then
    return null;
  end if;
  if tg_op = 'DELETE' then
    v_row := to_jsonb(old);
  else
    v_row := to_jsonb(new);
  end if;
  if tg_op = 'UPDATE' and (to_jsonb(new) - 'updated_at' - 'updated_by') = (to_jsonb(old) - 'updated_at' - 'updated_by') then
    return null;
  end if;
  perform private.log_activity(
    (v_row ->> 'household_id')::uuid,
    v_entity || case tg_op when 'INSERT' then '.added' when 'UPDATE' then '.updated' else '.deleted' end,
    v_entity,
    (v_row ->> 'id')::uuid,
    jsonb_build_object('name', v_row ->> v_name_col));
  return null;
end;
$$;

create or replace function private.assert_member(p_household_id uuid, p_user_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_user_id is not null and not exists (
    select 1 from public.household_members m
     where m.household_id = p_household_id and m.user_id = p_user_id
  ) then
    raise exception 'That person is not a member of this household.' using errcode = '23503';
  end if;
end;
$$;

create or replace function private.household_today(p_household_id uuid)
returns date
language sql
stable
security definer
set search_path = ''
as $$
  select (now() at time zone coalesce(
            (select h.timezone from public.households h where h.id = p_household_id),
            'Asia/Kuala_Lumpur'))::date;
$$;

revoke all on function private.stamp_household_row() from public, anon, authenticated;
revoke all on function private.log_row_activity() from public, anon, authenticated;
revoke all on function private.assert_member(uuid, uuid) from public, anon, authenticated;
revoke all on function private.household_today(uuid) from public, anon, authenticated;

-- =============================================================================
-- Chores
-- =============================================================================
create table public.chores (
  id                  uuid primary key default gen_random_uuid(),
  household_id        uuid not null references public.households (id) on delete cascade,
  title               text not null check (char_length(btrim(title)) between 1 and 120),
  description         text check (description is null or char_length(description) <= 1000),
  assigned_to         uuid references public.profiles (id) on delete set null,
  priority            text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  recurrence          text not null default 'none' check (recurrence in ('none', 'daily', 'weekly', 'monthly')),
  recurrence_interval smallint not null default 1 check (recurrence_interval between 1 and 30),
  due_date            date,
  completed_at        timestamptz,
  completed_by        uuid references public.profiles (id) on delete set null,
  created_by          uuid references public.profiles (id) on delete set null,
  updated_by          uuid references public.profiles (id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint chores_recurring_needs_due check (recurrence = 'none' or due_date is not null),
  constraint chores_recurring_never_done check (recurrence = 'none' or completed_at is null),
  constraint chores_id_household_key unique (id, household_id)
);

comment on table public.chores is
  'A chore. Recurring chores keep one row whose due_date moves forward when completed; every completion is kept in chore_completions.';

create index chores_household_due_idx on public.chores (household_id, completed_at, due_date);
create index chores_assigned_idx on public.chores (assigned_to);

create table public.chore_completions (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households (id) on delete cascade,
  chore_id      uuid not null,
  chore_title   text not null,
  due_date      date,
  completed_by  uuid references public.profiles (id) on delete set null,
  completed_at  timestamptz not null default now(),
  constraint chore_completions_chore_fk foreign key (chore_id, household_id)
    references public.chores (id, household_id) on delete cascade
);

create index chore_completions_household_idx on public.chore_completions (household_id, completed_at desc);
create index chore_completions_chore_idx on public.chore_completions (chore_id, completed_at desc);

create or replace function private.chores_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.title := btrim(new.title);
  if tg_op = 'INSERT' or new.assigned_to is distinct from old.assigned_to then
    perform private.assert_member(new.household_id, new.assigned_to);
  end if;
  if tg_op = 'INSERT' then
    new.completed_at := null;
    new.completed_by := null;
  elsif coalesce(current_setting('rumahku.quiet', true), '') <> 'on' then
    -- completion state only changes through complete_chore / undo_chore_completion
    new.completed_at := old.completed_at;
    new.completed_by := old.completed_by;
  end if;
  return new;
end;
$$;

create trigger chores_stamp before insert or update on public.chores
  for each row execute function private.stamp_household_row();
create trigger chores_before_write before insert or update on public.chores
  for each row execute function private.chores_before_write();
create trigger chores_log_activity after insert or update or delete on public.chores
  for each row execute function private.log_row_activity('chore', 'title');

-- Mark a chore done. One-off chores are closed; recurring chores move to their
-- next due date after today. Returns the new due date (null for one-off).
create or replace function public.complete_chore(p_chore_id uuid)
returns date
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_chore public.chores;
  v_today date;
  v_next date;
  v_step interval;
begin
  select * into v_chore from public.chores where id = p_chore_id for update;
  if not found or not private.is_household_member(v_chore.household_id) then
    raise exception 'Chore not found.' using errcode = 'P0002';
  end if;
  if v_chore.recurrence = 'none' and v_chore.completed_at is not null then
    raise exception 'This chore is already done.' using errcode = '22023';
  end if;

  perform set_config('rumahku.quiet', 'on', true);

  insert into public.chore_completions (household_id, chore_id, chore_title, due_date, completed_by)
  values (v_chore.household_id, v_chore.id, v_chore.title, v_chore.due_date, auth.uid());

  if v_chore.recurrence = 'none' then
    update public.chores set completed_at = now(), completed_by = auth.uid() where id = v_chore.id;
  else
    v_today := private.household_today(v_chore.household_id);
    v_step := case v_chore.recurrence
                when 'daily' then make_interval(days => v_chore.recurrence_interval)
                when 'weekly' then make_interval(weeks => v_chore.recurrence_interval)
                else make_interval(months => v_chore.recurrence_interval) end;
    v_next := (v_chore.due_date + v_step)::date;
    while v_next <= v_today loop
      v_next := (v_next + v_step)::date;
    end loop;
    update public.chores set due_date = v_next where id = v_chore.id;
  end if;

  perform set_config('rumahku.quiet', 'off', true);
  perform private.log_activity(v_chore.household_id, 'chore.completed', 'chore', v_chore.id,
    jsonb_build_object('name', v_chore.title));
  return v_next;
end;
$$;

-- Undo the most recent completion (puts the due date back / reopens).
create or replace function public.undo_chore_completion(p_chore_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_chore public.chores;
  v_done public.chore_completions;
begin
  select * into v_chore from public.chores where id = p_chore_id for update;
  if not found or not private.is_household_member(v_chore.household_id) then
    raise exception 'Chore not found.' using errcode = 'P0002';
  end if;
  select * into v_done from public.chore_completions
   where chore_id = p_chore_id order by completed_at desc limit 1;
  if not found then
    raise exception 'There is nothing to undo.' using errcode = '22023';
  end if;

  perform set_config('rumahku.quiet', 'on', true);
  delete from public.chore_completions where id = v_done.id;
  update public.chores
     set completed_at = null,
         completed_by = null,
         due_date = case when recurrence = 'none' then due_date else v_done.due_date end
   where id = p_chore_id;
  perform set_config('rumahku.quiet', 'off', true);

  perform private.log_activity(v_chore.household_id, 'chore.reopened', 'chore', v_chore.id,
    jsonb_build_object('name', v_chore.title));
end;
$$;

-- =============================================================================
-- Calendar
-- =============================================================================
create table public.calendar_events (
  id                uuid primary key default gen_random_uuid(),
  household_id      uuid not null references public.households (id) on delete cascade,
  title             text not null check (char_length(btrim(title)) between 1 and 120),
  description       text check (description is null or char_length(description) <= 2000),
  location          text check (location is null or char_length(location) <= 200),
  starts_at         timestamptz not null,
  ends_at           timestamptz not null,
  all_day           boolean not null default false,
  member_ids        uuid[] not null default '{}' check (cardinality(member_ids) <= 50),
  reminder_minutes  integer check (reminder_minutes is null or reminder_minutes between 0 and 40320),
  created_by        uuid references public.profiles (id) on delete set null,
  updated_by        uuid references public.profiles (id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint calendar_events_order check (ends_at >= starts_at),
  constraint calendar_events_length check (ends_at - starts_at <= interval '366 days')
);

comment on column public.calendar_events.member_ids is
  'Household members the event is for (drives the member colour). Validated against household_members on write.';
comment on column public.calendar_events.reminder_minutes is
  'Remind this many minutes before starts_at (null = no reminder). Shown in the in-app notification centre.';

create index calendar_events_household_time_idx on public.calendar_events (household_id, starts_at);
create index calendar_events_members_idx on public.calendar_events using gin (member_ids);

create or replace function private.calendar_events_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  new.title := btrim(new.title);
  if tg_op = 'INSERT' or new.member_ids is distinct from old.member_ids then
    select coalesce(array_agg(distinct x), '{}') into new.member_ids from unnest(new.member_ids) x;
    foreach v_id in array new.member_ids loop
      perform private.assert_member(new.household_id, v_id);
    end loop;
  end if;
  return new;
end;
$$;

create trigger calendar_events_stamp before insert or update on public.calendar_events
  for each row execute function private.stamp_household_row();
create trigger calendar_events_before_write before insert or update on public.calendar_events
  for each row execute function private.calendar_events_before_write();
create trigger calendar_events_log_activity after insert or update or delete on public.calendar_events
  for each row execute function private.log_row_activity('calendar_event', 'title');

-- =============================================================================
-- Row Level Security & privileges
-- Every member can manage the household's shared chores and calendar.
-- =============================================================================
alter table public.chores enable row level security;
alter table public.chore_completions enable row level security;
alter table public.calendar_events enable row level security;

create policy "chores: members can read" on public.chores for select to authenticated
  using (private.is_household_member(household_id));
create policy "chores: members can add" on public.chores for insert to authenticated
  with check (private.is_household_member(household_id));
create policy "chores: members can update" on public.chores for update to authenticated
  using (private.is_household_member(household_id)) with check (private.is_household_member(household_id));
create policy "chores: members can delete" on public.chores for delete to authenticated
  using (private.is_household_member(household_id));

create policy "chore_completions: members can read" on public.chore_completions for select to authenticated
  using (private.is_household_member(household_id));

create policy "calendar_events: members can read" on public.calendar_events for select to authenticated
  using (private.is_household_member(household_id));
create policy "calendar_events: members can add" on public.calendar_events for insert to authenticated
  with check (private.is_household_member(household_id));
create policy "calendar_events: members can update" on public.calendar_events for update to authenticated
  using (private.is_household_member(household_id)) with check (private.is_household_member(household_id));
create policy "calendar_events: members can delete" on public.calendar_events for delete to authenticated
  using (private.is_household_member(household_id));

revoke all on public.chores, public.chore_completions, public.calendar_events from anon, authenticated;

grant select, delete on public.chores to authenticated;
grant insert (household_id, title, description, assigned_to, priority, recurrence, recurrence_interval, due_date)
  on public.chores to authenticated;
grant update (title, description, assigned_to, priority, recurrence, recurrence_interval, due_date)
  on public.chores to authenticated;

grant select on public.chore_completions to authenticated;

grant select, delete on public.calendar_events to authenticated;
grant insert (household_id, title, description, location, starts_at, ends_at, all_day, member_ids, reminder_minutes)
  on public.calendar_events to authenticated;
grant update (title, description, location, starts_at, ends_at, all_day, member_ids, reminder_minutes)
  on public.calendar_events to authenticated;

revoke all on function private.chores_before_write() from public, anon, authenticated;
revoke all on function private.calendar_events_before_write() from public, anon, authenticated;
revoke execute on function public.complete_chore(uuid) from public, anon;
revoke execute on function public.undo_chore_completion(uuid) from public, anon;
grant execute on function public.complete_chore(uuid) to authenticated;
grant execute on function public.undo_chore_completion(uuid) to authenticated;

alter publication supabase_realtime add table public.chores, public.chore_completions, public.calendar_events;
