-- =============================================================================
-- RumahKu · Migration 0001 · Foundation
-- -----------------------------------------------------------------------------
-- Profiles, households, household membership, role helpers and the household
-- activity log. Every later module (chores, calendar, bills, inventory, ...)
-- hangs off `public.households` and reuses the `private.*` permission helpers.
--
-- Conventions used throughout RumahKu migrations:
--   * UUID primary keys (gen_random_uuid()).
--   * Every household-scoped table carries a NOT NULL `household_id` with
--     ON DELETE CASCADE, so RLS can be expressed with one helper call and
--     Realtime can filter on it.
--   * `created_at` / `updated_at` timestamptz columns, `updated_at` maintained
--     by private.set_updated_at().
--   * RLS is enabled on every table. Privileges are granted explicitly; the
--     `anon` role gets nothing.
--   * Multi-step or privileged writes go through SECURITY DEFINER functions
--     with an empty search_path and fully-qualified names.
-- =============================================================================

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- -----------------------------------------------------------------------------
-- Enums
-- -----------------------------------------------------------------------------
create type public.household_role as enum ('owner', 'admin', 'member');

-- -----------------------------------------------------------------------------
-- Generic trigger: keep updated_at current
-- -----------------------------------------------------------------------------
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- profiles: one row per auth user (created automatically on sign-up)
-- -----------------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text not null,
  full_name   text not null default '' check (char_length(full_name) <= 100),
  avatar_url  text check (avatar_url is null or char_length(avatar_url) <= 500),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table public.profiles is 'Public profile for each authenticated user. Visible to the user and to members of households they share.';

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

-- Create a profile whenever a new auth user is created.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    lower(coalesce(new.email, '')),
    left(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), 100)
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Keep profiles.email in sync when a user changes their e-mail address.
create or replace function private.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
     set email = lower(coalesce(new.email, ''))
   where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function private.handle_user_email_change();

-- -----------------------------------------------------------------------------
-- households
-- -----------------------------------------------------------------------------
create table public.households (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (char_length(btrim(name)) between 1 and 80),
  description  text check (description is null or char_length(description) <= 500),
  currency     char(3) not null default 'MYR',
  timezone     text not null default 'Asia/Kuala_Lumpur',
  created_by   uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

comment on table public.households is 'A home shared by one or more users. Root of every household-scoped record.';
comment on column public.households.currency is 'ISO 4217 code. Defaults to MYR (Malaysian Ringgit) for the Phase 4 finance module.';

create trigger households_set_updated_at
  before update on public.households
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- household_members
-- -----------------------------------------------------------------------------
create table public.household_members (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households (id) on delete cascade,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  role          public.household_role not null default 'member',
  color         text not null default '#789780' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  joined_at     timestamptz not null default now(),
  constraint household_members_unique unique (household_id, user_id)
);

comment on column public.household_members.color is 'Member colour used across the app (avatars, calendar events, chore assignments).';

create index household_members_user_id_idx on public.household_members (user_id);
-- At most one owner per household.
create unique index household_members_one_owner_idx
  on public.household_members (household_id) where role = 'owner';

-- -----------------------------------------------------------------------------
-- Permission helpers (SECURITY DEFINER so they can read membership without
-- recursing through household_members' own RLS policies).
-- -----------------------------------------------------------------------------
create or replace function private.is_household_member(p_household_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.household_members m
     where m.household_id = p_household_id
       and m.user_id = (select auth.uid())
  );
$$;

create or replace function private.has_household_role(
  p_household_id uuid,
  p_roles public.household_role[]
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.household_members m
     where m.household_id = p_household_id
       and m.user_id = (select auth.uid())
       and m.role = any (p_roles)
  );
$$;

create or replace function private.shares_household_with(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.household_members mine
      join public.household_members theirs
        on theirs.household_id = mine.household_id
     where mine.user_id = (select auth.uid())
       and theirs.user_id = p_user_id
  );
$$;

-- Pick a member colour that is not yet used in the household.
create or replace function private.next_member_color(p_household_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  palette text[] := array[
    '#789780', '#E9A66A', '#6A8CAF', '#B07AA1',
    '#C9705F', '#5F9EA0', '#C7A84F', '#8C7B6B'
  ];
  used text[];
  c text;
begin
  select coalesce(array_agg(upper(color)), '{}')
    into used
    from public.household_members
   where household_id = p_household_id;

  foreach c in array palette loop
    if not (upper(c) = any (used)) then
      return c;
    end if;
  end loop;

  return palette[1 + (coalesce(array_length(used, 1), 0) % array_length(palette, 1))];
end;
$$;

-- -----------------------------------------------------------------------------
-- household_activity_logs: append-only feed written only by server-side code
-- -----------------------------------------------------------------------------
create table public.household_activity_logs (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households (id) on delete cascade,
  actor_id      uuid references public.profiles (id) on delete set null,
  action        text not null check (action ~ '^[a-z_]+\.[a-z_]+$'),
  entity_type   text not null check (char_length(entity_type) <= 50),
  entity_id     uuid,
  metadata      jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now()
);

comment on table public.household_activity_logs is
  'Household activity feed. Rows are inserted by triggers/functions only (no client INSERT policy). action uses "<entity>.<verb>", e.g. grocery_item.added.';

create index household_activity_logs_household_created_idx
  on public.household_activity_logs (household_id, created_at desc);

-- Write an activity entry. Captures the actor's display name so the feed
-- remains readable after a member leaves.
create or replace function private.log_activity(
  p_household_id uuid,
  p_action text,
  p_entity_type text,
  p_entity_id uuid,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_actor_name text;
begin
  -- Skip when the household itself is being deleted (cascade in progress).
  if not exists (select 1 from public.households h where h.id = p_household_id) then
    return;
  end if;

  if v_actor is not null then
    select coalesce(nullif(p.full_name, ''), split_part(p.email, '@', 1))
      into v_actor_name
      from public.profiles p
     where p.id = v_actor;
  end if;

  insert into public.household_activity_logs (household_id, actor_id, action, entity_type, entity_id, metadata)
  values (
    p_household_id,
    v_actor,
    p_action,
    p_entity_type,
    p_entity_id,
    coalesce(p_metadata, '{}'::jsonb) || jsonb_build_object('actor_name', v_actor_name)
  );
end;
$$;

-- Log household detail changes.
create or replace function private.log_household_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.name is distinct from old.name or new.description is distinct from old.description then
    perform private.log_activity(new.id, 'household.updated', 'household', new.id,
      jsonb_build_object('name', new.name));
  end if;
  return new;
end;
$$;

create trigger households_log_update
  after update on public.households
  for each row execute function private.log_household_update();

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.profiles                enable row level security;
alter table public.households              enable row level security;
alter table public.household_members       enable row level security;
alter table public.household_activity_logs enable row level security;

-- profiles ------------------------------------------------------------------
create policy "profiles: read own or household co-members"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.shares_household_with(id));

create policy "profiles: update own"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- households ----------------------------------------------------------------
-- INSERT happens only through public.create_household().
create policy "households: members can read"
  on public.households for select to authenticated
  using (private.is_household_member(id));

create policy "households: owner/admin can update"
  on public.households for update to authenticated
  using (private.has_household_role(id, array['owner','admin']::public.household_role[]))
  with check (private.has_household_role(id, array['owner','admin']::public.household_role[]));

create policy "households: owner can delete"
  on public.households for delete to authenticated
  using (private.has_household_role(id, array['owner']::public.household_role[]));

-- household_members ---------------------------------------------------------
-- INSERT / DELETE / role changes happen only through SECURITY DEFINER RPCs.
create policy "household_members: members can read"
  on public.household_members for select to authenticated
  using (private.is_household_member(household_id));

create policy "household_members: update own colour"
  on public.household_members for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- household_activity_logs -----------------------------------------------------
create policy "activity: members can read"
  on public.household_activity_logs for select to authenticated
  using (private.is_household_member(household_id));

-- -----------------------------------------------------------------------------
-- Privileges (explicit; column-level where clients may only touch some fields)
-- -----------------------------------------------------------------------------
revoke all on public.profiles, public.households, public.household_members,
              public.household_activity_logs from anon, authenticated;

grant select on public.profiles to authenticated;
grant update (full_name, avatar_url) on public.profiles to authenticated;

grant select, delete on public.households to authenticated;
grant update (name, description) on public.households to authenticated;

grant select on public.household_members to authenticated;
grant update (color) on public.household_members to authenticated;

grant select on public.household_activity_logs to authenticated;

-- -----------------------------------------------------------------------------
-- RPC: create a household (creator becomes owner)
-- -----------------------------------------------------------------------------
create or replace function public.create_household(p_name text, p_description text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_household_id uuid;
begin
  if v_user is null then
    raise exception 'You must be signed in.' using errcode = '42501';
  end if;
  if p_name is null or char_length(btrim(p_name)) = 0 then
    raise exception 'Household name is required.' using errcode = '22023';
  end if;

  insert into public.households (name, description, created_by)
  values (btrim(p_name), nullif(btrim(coalesce(p_description, '')), ''), v_user)
  returning id into v_household_id;

  insert into public.household_members (household_id, user_id, role, color)
  values (v_household_id, v_user, 'owner', private.next_member_color(v_household_id));

  perform private.log_activity(v_household_id, 'household.created', 'household', v_household_id,
    jsonb_build_object('name', btrim(p_name)));

  return v_household_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- RPC: change a member's role (owner only; admin <-> member)
-- -----------------------------------------------------------------------------
create or replace function public.update_member_role(p_member_id uuid, p_role public.household_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_target public.household_members;
  v_name text;
begin
  select * into v_target from public.household_members where id = p_member_id;
  if not found or not private.is_household_member(v_target.household_id) then
    raise exception 'Member not found.' using errcode = 'P0002';
  end if;
  if not private.has_household_role(v_target.household_id, array['owner']::public.household_role[]) then
    raise exception 'Only the household owner can change roles.' using errcode = '42501';
  end if;
  if p_role = 'owner' then
    raise exception 'Use transfer_household_ownership to change the owner.' using errcode = '22023';
  end if;
  if v_target.role = 'owner' then
    raise exception 'The owner''s role cannot be changed.' using errcode = '42501';
  end if;
  if v_target.role = p_role then
    return;
  end if;

  update public.household_members set role = p_role where id = p_member_id;

  select coalesce(nullif(full_name, ''), split_part(email, '@', 1)) into v_name
    from public.profiles where id = v_target.user_id;
  perform private.log_activity(v_target.household_id, 'member.role_changed', 'household_member', p_member_id,
    jsonb_build_object('member_name', v_name, 'role', p_role));
end;
$$;

-- -----------------------------------------------------------------------------
-- RPC: transfer ownership (owner only). Previous owner becomes admin.
-- -----------------------------------------------------------------------------
create or replace function public.transfer_household_ownership(p_member_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_target public.household_members;
  v_name text;
begin
  select * into v_target from public.household_members where id = p_member_id;
  if not found or not private.is_household_member(v_target.household_id) then
    raise exception 'Member not found.' using errcode = 'P0002';
  end if;
  if not private.has_household_role(v_target.household_id, array['owner']::public.household_role[]) then
    raise exception 'Only the household owner can transfer ownership.' using errcode = '42501';
  end if;
  if v_target.user_id = auth.uid() then
    return;
  end if;

  update public.household_members set role = 'admin'
   where household_id = v_target.household_id and user_id = auth.uid();
  update public.household_members set role = 'owner' where id = p_member_id;

  select coalesce(nullif(full_name, ''), split_part(email, '@', 1)) into v_name
    from public.profiles where id = v_target.user_id;
  perform private.log_activity(v_target.household_id, 'member.ownership_transferred', 'household_member', p_member_id,
    jsonb_build_object('member_name', v_name));
end;
$$;

-- -----------------------------------------------------------------------------
-- RPC: remove a member, or leave a household (p_member_id = own membership)
--   * owner may remove anyone except themselves
--   * admin may remove plain members
--   * anyone except the owner may leave
-- -----------------------------------------------------------------------------
create or replace function public.remove_household_member(p_member_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_target public.household_members;
  v_is_self boolean;
  v_name text;
begin
  select * into v_target from public.household_members where id = p_member_id;
  if not found or not private.is_household_member(v_target.household_id) then
    raise exception 'Member not found.' using errcode = 'P0002';
  end if;

  v_is_self := v_target.user_id = auth.uid();

  if v_is_self then
    if v_target.role = 'owner' then
      raise exception 'The owner cannot leave. Transfer ownership first, or delete the household.' using errcode = '42501';
    end if;
  else
    if v_target.role = 'owner' then
      raise exception 'The household owner cannot be removed.' using errcode = '42501';
    end if;
    if not (
      private.has_household_role(v_target.household_id, array['owner']::public.household_role[])
      or (v_target.role = 'member'
          and private.has_household_role(v_target.household_id, array['admin']::public.household_role[]))
    ) then
      raise exception 'You do not have permission to remove this member.' using errcode = '42501';
    end if;
  end if;

  select coalesce(nullif(full_name, ''), split_part(email, '@', 1)) into v_name
    from public.profiles where id = v_target.user_id;

  delete from public.household_members where id = p_member_id;

  perform private.log_activity(
    v_target.household_id,
    case when v_is_self then 'member.left' else 'member.removed' end,
    'household_member', p_member_id,
    jsonb_build_object('member_name', v_name));
end;
$$;

-- -----------------------------------------------------------------------------
-- Function privileges
-- -----------------------------------------------------------------------------
revoke all on all functions in schema private from public, anon;
grant execute on function private.is_household_member(uuid) to authenticated;
grant execute on function private.has_household_role(uuid, public.household_role[]) to authenticated;
grant execute on function private.shares_household_with(uuid) to authenticated;

revoke execute on function public.create_household(text, text) from public, anon;
revoke execute on function public.update_member_role(uuid, public.household_role) from public, anon;
revoke execute on function public.transfer_household_ownership(uuid) from public, anon;
revoke execute on function public.remove_household_member(uuid) from public, anon;
grant execute on function public.create_household(text, text) to authenticated;
grant execute on function public.update_member_role(uuid, public.household_role) to authenticated;
grant execute on function public.transfer_household_ownership(uuid) to authenticated;
grant execute on function public.remove_household_member(uuid) to authenticated;
