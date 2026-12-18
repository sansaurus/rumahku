-- =============================================================================
-- RumahKu · Migration 0003 · Shared grocery lists
-- -----------------------------------------------------------------------------
-- grocery_lists supports several lists per household in the future (e.g.
-- "Weekly shop", "Hardware store"). Phase 1 uses the default list that is
-- created automatically for each household.
-- =============================================================================

create table public.grocery_lists (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households (id) on delete cascade,
  name          text not null check (char_length(btrim(name)) between 1 and 60),
  is_default    boolean not null default false,
  created_by    uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  -- target for the composite FK below (guarantees list and item share a household)
  constraint grocery_lists_id_household_key unique (id, household_id)
);

create index grocery_lists_household_idx on public.grocery_lists (household_id);
create unique index grocery_lists_one_default_idx
  on public.grocery_lists (household_id) where is_default;

create trigger grocery_lists_set_updated_at
  before update on public.grocery_lists
  for each row execute function private.set_updated_at();

-- Every new household gets a default shopping list.
create or replace function private.create_default_grocery_list()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.grocery_lists (household_id, name, is_default, created_by)
  values (new.id, 'Shopping list', true, new.created_by);
  return new;
end;
$$;

create trigger households_create_default_grocery_list
  after insert on public.households
  for each row execute function private.create_default_grocery_list();

-- -----------------------------------------------------------------------------
-- grocery_items
-- -----------------------------------------------------------------------------
create table public.grocery_items (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households (id) on delete cascade,
  list_id       uuid not null,
  name          text not null check (char_length(btrim(name)) between 1 and 120),
  quantity      numeric(10, 2) not null default 1 check (quantity > 0 and quantity < 100000),
  unit          text check (unit is null or char_length(unit) <= 20),
  category      text not null default 'other' check (category in (
                  'produce', 'meat_seafood', 'dairy_eggs', 'bakery', 'pantry',
                  'frozen', 'beverages', 'snacks', 'household', 'personal_care',
                  'baby', 'pet', 'other')),
  notes         text check (notes is null or char_length(notes) <= 300),
  is_purchased  boolean not null default false,
  purchased_by  uuid references public.profiles (id) on delete set null,
  purchased_at  timestamptz,
  created_by    uuid references public.profiles (id) on delete set null,
  updated_by    uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint grocery_items_list_fk foreign key (list_id, household_id)
    references public.grocery_lists (id, household_id) on delete cascade
);

comment on column public.grocery_items.category is
  'Aisle category. Implemented as text + CHECK (not an enum) so new categories are a one-line migration.';

create index grocery_items_household_status_idx
  on public.grocery_items (household_id, is_purchased, created_at desc);
create index grocery_items_list_idx on public.grocery_items (list_id);

-- Server-side bookkeeping: authorship, purchase stamps, immutable columns,
-- default list resolution. Clients cannot forge any of these values.
create or replace function private.grocery_items_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.list_id is null then
      select id into new.list_id
        from public.grocery_lists
       where household_id = new.household_id and is_default;
    end if;
    new.name := btrim(new.name);
    new.created_by := coalesce(auth.uid(), new.created_by);
    new.updated_by := new.created_by;
    new.created_at := now();
    new.updated_at := now();
    if new.is_purchased then
      new.purchased_by := new.created_by;
      new.purchased_at := now();
    else
      new.purchased_by := null;
      new.purchased_at := null;
    end if;
  else
    -- immutable
    new.household_id := old.household_id;
    new.created_by := old.created_by;
    new.created_at := old.created_at;

    new.name := btrim(new.name);
    new.updated_by := coalesce(auth.uid(), new.updated_by);
    new.updated_at := now();

    if new.is_purchased is distinct from old.is_purchased then
      if new.is_purchased then
        new.purchased_by := auth.uid();
        new.purchased_at := now();
      else
        new.purchased_by := null;
        new.purchased_at := null;
      end if;
    else
      new.purchased_by := old.purchased_by;
      new.purchased_at := old.purchased_at;
    end if;
  end if;
  return new;
end;
$$;

create trigger grocery_items_before_write
  before insert or update on public.grocery_items
  for each row execute function private.grocery_items_before_write();

-- Activity feed entries for grocery changes.
create or replace function private.grocery_items_log_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.log_activity(new.household_id, 'grocery_item.added', 'grocery_item', new.id,
      jsonb_build_object('name', new.name));
  elsif tg_op = 'UPDATE' then
    if new.is_purchased is distinct from old.is_purchased then
      perform private.log_activity(new.household_id,
        case when new.is_purchased then 'grocery_item.purchased' else 'grocery_item.unpurchased' end,
        'grocery_item', new.id, jsonb_build_object('name', new.name));
    elsif (new.name, new.quantity, new.unit, new.category, new.notes)
          is distinct from (old.name, old.quantity, old.unit, old.category, old.notes) then
      perform private.log_activity(new.household_id, 'grocery_item.updated', 'grocery_item', new.id,
        jsonb_build_object('name', new.name));
    end if;
  elsif tg_op = 'DELETE' then
    perform private.log_activity(old.household_id, 'grocery_item.deleted', 'grocery_item', old.id,
      jsonb_build_object('name', old.name));
  end if;
  return null;
end;
$$;

create trigger grocery_items_log_activity
  after insert or update or delete on public.grocery_items
  for each row execute function private.grocery_items_log_activity();

-- -----------------------------------------------------------------------------
-- RPC: remove all purchased items from a list in one statement
-- (RLS still applies because this runs as the caller).
-- -----------------------------------------------------------------------------
create or replace function public.clear_purchased_grocery_items(p_household_id uuid)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_count integer;
begin
  delete from public.grocery_items
   where household_id = p_household_id and is_purchased;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.grocery_lists enable row level security;
alter table public.grocery_items enable row level security;

create policy "grocery_lists: members can read"
  on public.grocery_lists for select to authenticated
  using (private.is_household_member(household_id));

create policy "grocery_lists: owner/admin can create"
  on public.grocery_lists for insert to authenticated
  with check (private.has_household_role(household_id, array['owner','admin']::public.household_role[]));

create policy "grocery_lists: owner/admin can update"
  on public.grocery_lists for update to authenticated
  using (private.has_household_role(household_id, array['owner','admin']::public.household_role[]))
  with check (private.has_household_role(household_id, array['owner','admin']::public.household_role[]));

create policy "grocery_lists: owner/admin can delete non-default"
  on public.grocery_lists for delete to authenticated
  using (not is_default
         and private.has_household_role(household_id, array['owner','admin']::public.household_role[]));

create policy "grocery_items: members can read"
  on public.grocery_items for select to authenticated
  using (private.is_household_member(household_id));

create policy "grocery_items: members can add"
  on public.grocery_items for insert to authenticated
  with check (private.is_household_member(household_id));

create policy "grocery_items: members can update"
  on public.grocery_items for update to authenticated
  using (private.is_household_member(household_id))
  with check (private.is_household_member(household_id));

create policy "grocery_items: members can delete"
  on public.grocery_items for delete to authenticated
  using (private.is_household_member(household_id));

-- -----------------------------------------------------------------------------
-- Privileges
-- -----------------------------------------------------------------------------
revoke all on public.grocery_lists, public.grocery_items from anon, authenticated;

grant select, delete on public.grocery_lists to authenticated;
grant insert (household_id, name) on public.grocery_lists to authenticated;
grant update (name) on public.grocery_lists to authenticated;

grant select, delete on public.grocery_items to authenticated;
grant insert (household_id, list_id, name, quantity, unit, category, notes, is_purchased)
  on public.grocery_items to authenticated;
grant update (list_id, name, quantity, unit, category, notes, is_purchased)
  on public.grocery_items to authenticated;

revoke all on function private.create_default_grocery_list() from public, anon, authenticated;
revoke all on function private.grocery_items_before_write() from public, anon, authenticated;
revoke all on function private.grocery_items_log_activity() from public, anon, authenticated;

revoke execute on function public.clear_purchased_grocery_items(uuid) from public, anon;
grant execute on function public.clear_purchased_grocery_items(uuid) to authenticated;
