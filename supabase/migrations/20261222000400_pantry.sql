-- =============================================================================
-- RumahKu · Migration 0009 · Phase 5: kitchen pantry & expiry tracking
-- -----------------------------------------------------------------------------
-- Food and household consumables with quantities and expiry dates. Expiry
-- alerts are computed from expires_on (see the notification centre).
-- Only creates new objects; nothing existing is dropped or altered.
-- =============================================================================

create table public.pantry_items (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households (id) on delete cascade,
  name          text not null check (char_length(btrim(name)) between 1 and 120),
  quantity      numeric(10, 2) not null default 1 check (quantity >= 0 and quantity < 100000),
  unit          text check (unit is null or char_length(unit) <= 20),
  category      text not null default 'other' check (category in (
                  'produce', 'meat_seafood', 'dairy_eggs', 'bakery', 'pantry',
                  'frozen', 'beverages', 'snacks', 'household', 'personal_care',
                  'baby', 'pet', 'other')),
  storage       text not null default 'pantry' check (storage in ('pantry', 'fridge', 'freezer', 'cabinet', 'other')),
  expires_on    date,
  notes         text check (notes is null or char_length(notes) <= 300),
  created_by    uuid references public.profiles (id) on delete set null,
  updated_by    uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

comment on column public.pantry_items.category is 'Same categories as grocery_items, so items can move to the shopping list.';

create index pantry_items_household_expiry_idx on public.pantry_items (household_id, expires_on nulls last);

create or replace function private.pantry_items_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.name := btrim(new.name);
  return new;
end;
$$;

-- Log adds/removals and real edits, but not quantity-only changes (using
-- things up one by one would flood the activity feed).
create or replace function private.pantry_items_log_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.log_activity(new.household_id, 'pantry_item.added', 'pantry_item', new.id, jsonb_build_object('name', new.name));
  elsif tg_op = 'DELETE' then
    perform private.log_activity(old.household_id, 'pantry_item.deleted', 'pantry_item', old.id, jsonb_build_object('name', old.name));
  elsif (new.name, new.unit, new.category, new.storage, new.expires_on, new.notes)
        is distinct from (old.name, old.unit, old.category, old.storage, old.expires_on, old.notes) then
    perform private.log_activity(new.household_id, 'pantry_item.updated', 'pantry_item', new.id, jsonb_build_object('name', new.name));
  end if;
  return null;
end;
$$;

create trigger pantry_items_stamp before insert or update on public.pantry_items
  for each row execute function private.stamp_household_row();
create trigger pantry_items_before_write before insert or update on public.pantry_items
  for each row execute function private.pantry_items_before_write();
create trigger pantry_items_log_activity after insert or update or delete on public.pantry_items
  for each row execute function private.pantry_items_log_activity();

alter table public.pantry_items enable row level security;

create policy "pantry_items: members can read" on public.pantry_items for select to authenticated
  using (private.is_household_member(household_id));
create policy "pantry_items: members can add" on public.pantry_items for insert to authenticated
  with check (private.is_household_member(household_id));
create policy "pantry_items: members can update" on public.pantry_items for update to authenticated
  using (private.is_household_member(household_id)) with check (private.is_household_member(household_id));
create policy "pantry_items: members can delete" on public.pantry_items for delete to authenticated
  using (private.is_household_member(household_id));

revoke all on public.pantry_items from anon, authenticated;
grant select, delete on public.pantry_items to authenticated;
grant insert (household_id, name, quantity, unit, category, storage, expires_on, notes) on public.pantry_items to authenticated;
grant update (name, quantity, unit, category, storage, expires_on, notes) on public.pantry_items to authenticated;

revoke all on function private.pantry_items_before_write() from public, anon, authenticated;
revoke all on function private.pantry_items_log_activity() from public, anon, authenticated;

alter publication supabase_realtime add table public.pantry_items;
