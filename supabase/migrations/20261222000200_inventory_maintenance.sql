-- =============================================================================
-- RumahKu · Migration 0007 · Phase 3: inventory, maintenance & file storage
-- -----------------------------------------------------------------------------
-- Files (item photos, receipts, warranty cards, manuals) live in the private
-- Storage bucket "household-files" under "<household_id>/...". Storage RLS
-- only lets members of that household read, upload or delete them; the
-- browser gets short-lived signed URLs to display them.
-- Only creates new objects; nothing existing is dropped or altered.
-- =============================================================================

-- =============================================================================
-- Inventory
-- =============================================================================
create table public.inventory_items (
  id                    uuid primary key default gen_random_uuid(),
  household_id          uuid not null references public.households (id) on delete cascade,
  name                  text not null check (char_length(btrim(name)) between 1 and 120),
  category              text not null default 'other' check (category in (
                          'appliance', 'electronics', 'furniture', 'kitchen', 'tools',
                          'vehicle', 'outdoor', 'other')),
  brand                 text check (brand is null or char_length(brand) <= 80),
  model                 text check (model is null or char_length(model) <= 80),
  serial_number         text check (serial_number is null or char_length(serial_number) <= 80),
  location              text check (location is null or char_length(location) <= 60),
  purchase_date         date,
  purchase_price        numeric(12, 2) check (purchase_price is null or purchase_price >= 0),
  warranty_expires_on   date,
  notes                 text check (notes is null or char_length(notes) <= 2000),
  photo_path            text check (photo_path is null or char_length(photo_path) <= 400),
  created_by            uuid references public.profiles (id) on delete set null,
  updated_by            uuid references public.profiles (id) on delete set null,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  constraint inventory_items_id_household_key unique (id, household_id),
  constraint inventory_items_photo_in_household check (photo_path is null or photo_path like household_id::text || '/%')
);

create index inventory_items_household_idx on public.inventory_items (household_id, name);

create table public.inventory_documents (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households (id) on delete cascade,
  item_id       uuid not null,
  kind          text not null default 'other' check (kind in ('receipt', 'warranty', 'manual', 'other')),
  file_path     text not null check (char_length(file_path) <= 400),
  file_name     text not null check (char_length(file_name) between 1 and 200),
  mime_type     text check (mime_type is null or char_length(mime_type) <= 100),
  size_bytes    integer check (size_bytes is null or size_bytes >= 0),
  uploaded_by   uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  constraint inventory_documents_item_fk foreign key (item_id, household_id)
    references public.inventory_items (id, household_id) on delete cascade,
  constraint inventory_documents_in_household check (file_path like household_id::text || '/%')
);

create index inventory_documents_item_idx on public.inventory_documents (item_id, created_at desc);

create or replace function private.inventory_items_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.name := btrim(new.name);
  new.location := nullif(btrim(coalesce(new.location, '')), '');
  return new;
end;
$$;

create or replace function private.inventory_documents_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.uploaded_by := coalesce(auth.uid(), new.uploaded_by);
  new.created_at := now();
  return new;
end;
$$;

create trigger inventory_items_stamp before insert or update on public.inventory_items
  for each row execute function private.stamp_household_row();
create trigger inventory_items_before_write before insert or update on public.inventory_items
  for each row execute function private.inventory_items_before_write();
create trigger inventory_items_log_activity after insert or update or delete on public.inventory_items
  for each row execute function private.log_row_activity('inventory_item', 'name');
create trigger inventory_documents_before_insert before insert on public.inventory_documents
  for each row execute function private.inventory_documents_before_insert();

-- =============================================================================
-- Maintenance
-- =============================================================================
create table public.maintenance_schedules (
  id                  uuid primary key default gen_random_uuid(),
  household_id        uuid not null references public.households (id) on delete cascade,
  inventory_item_id   uuid,
  title               text not null check (char_length(btrim(title)) between 1 and 120),
  description         text check (description is null or char_length(description) <= 1000),
  interval_months     smallint not null check (interval_months between 1 and 120),
  next_due_date       date not null,
  remind_days_before  smallint not null default 14 check (remind_days_before between 0 and 90),
  last_service_date   date,
  is_active           boolean not null default true,
  created_by          uuid references public.profiles (id) on delete set null,
  updated_by          uuid references public.profiles (id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint maintenance_schedules_id_household_key unique (id, household_id),
  constraint maintenance_schedules_item_fk foreign key (inventory_item_id, household_id)
    references public.inventory_items (id, household_id) on delete set null (inventory_item_id)
);

comment on table public.maintenance_schedules is
  'Recurring service plan, e.g. "Aircon servicing every 6 months". Logging a service moves next_due_date forward.';

create index maintenance_schedules_household_due_idx on public.maintenance_schedules (household_id, is_active, next_due_date);
create index maintenance_schedules_item_idx on public.maintenance_schedules (inventory_item_id);

create table public.maintenance_records (
  id                  uuid primary key default gen_random_uuid(),
  household_id        uuid not null references public.households (id) on delete cascade,
  schedule_id         uuid,
  inventory_item_id   uuid,
  title               text not null check (char_length(btrim(title)) between 1 and 120),
  service_date        date not null,
  cost                numeric(12, 2) check (cost is null or cost >= 0),
  technician_name     text check (technician_name is null or char_length(technician_name) <= 100),
  technician_contact  text check (technician_contact is null or char_length(technician_contact) <= 100),
  description         text check (description is null or char_length(description) <= 2000),
  created_by          uuid references public.profiles (id) on delete set null,
  updated_by          uuid references public.profiles (id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint maintenance_records_schedule_fk foreign key (schedule_id, household_id)
    references public.maintenance_schedules (id, household_id) on delete set null (schedule_id),
  constraint maintenance_records_item_fk foreign key (inventory_item_id, household_id)
    references public.inventory_items (id, household_id) on delete set null (inventory_item_id)
);

create index maintenance_records_household_idx on public.maintenance_records (household_id, service_date desc);
create index maintenance_records_schedule_idx on public.maintenance_records (schedule_id);
create index maintenance_records_item_idx on public.maintenance_records (inventory_item_id);

create or replace function private.maintenance_schedules_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.title := btrim(new.title);
  return new;
end;
$$;

-- A service record linked to a schedule inherits its item and, when it is the
-- latest service, moves the schedule's next due date forward.
create or replace function private.maintenance_records_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item uuid;
begin
  new.title := btrim(new.title);
  if new.schedule_id is not null and new.inventory_item_id is null then
    select inventory_item_id into v_item from public.maintenance_schedules
     where id = new.schedule_id and household_id = new.household_id;
    new.inventory_item_id := v_item;
  end if;
  return new;
end;
$$;

create or replace function private.maintenance_records_after_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.schedule_id is not null then
    update public.maintenance_schedules s
       set last_service_date = new.service_date,
           next_due_date = (new.service_date + make_interval(months => s.interval_months))::date
     where s.id = new.schedule_id
       and (s.last_service_date is null or s.last_service_date <= new.service_date);
  end if;
  return null;
end;
$$;

create trigger maintenance_schedules_stamp before insert or update on public.maintenance_schedules
  for each row execute function private.stamp_household_row();
create trigger maintenance_schedules_before_write before insert or update on public.maintenance_schedules
  for each row execute function private.maintenance_schedules_before_write();
create trigger maintenance_schedules_log_activity after insert or delete on public.maintenance_schedules
  for each row execute function private.log_row_activity('maintenance_schedule', 'title');

create trigger maintenance_records_stamp before insert or update on public.maintenance_records
  for each row execute function private.stamp_household_row();
create trigger maintenance_records_before_insert before insert on public.maintenance_records
  for each row execute function private.maintenance_records_before_insert();
create trigger maintenance_records_after_insert after insert on public.maintenance_records
  for each row execute function private.maintenance_records_after_insert();
create trigger maintenance_records_log_activity after insert or delete on public.maintenance_records
  for each row execute function private.log_row_activity('maintenance_record', 'title');

-- =============================================================================
-- Row Level Security & privileges
-- =============================================================================
alter table public.inventory_items enable row level security;
alter table public.inventory_documents enable row level security;
alter table public.maintenance_schedules enable row level security;
alter table public.maintenance_records enable row level security;

create policy "inventory_items: members can read" on public.inventory_items for select to authenticated
  using (private.is_household_member(household_id));
create policy "inventory_items: members can add" on public.inventory_items for insert to authenticated
  with check (private.is_household_member(household_id));
create policy "inventory_items: members can update" on public.inventory_items for update to authenticated
  using (private.is_household_member(household_id)) with check (private.is_household_member(household_id));
create policy "inventory_items: members can delete" on public.inventory_items for delete to authenticated
  using (private.is_household_member(household_id));

create policy "inventory_documents: members can read" on public.inventory_documents for select to authenticated
  using (private.is_household_member(household_id));
create policy "inventory_documents: members can add" on public.inventory_documents for insert to authenticated
  with check (private.is_household_member(household_id));
create policy "inventory_documents: members can delete" on public.inventory_documents for delete to authenticated
  using (private.is_household_member(household_id));

create policy "maintenance_schedules: members can read" on public.maintenance_schedules for select to authenticated
  using (private.is_household_member(household_id));
create policy "maintenance_schedules: members can add" on public.maintenance_schedules for insert to authenticated
  with check (private.is_household_member(household_id));
create policy "maintenance_schedules: members can update" on public.maintenance_schedules for update to authenticated
  using (private.is_household_member(household_id)) with check (private.is_household_member(household_id));
create policy "maintenance_schedules: members can delete" on public.maintenance_schedules for delete to authenticated
  using (private.is_household_member(household_id));

create policy "maintenance_records: members can read" on public.maintenance_records for select to authenticated
  using (private.is_household_member(household_id));
create policy "maintenance_records: members can add" on public.maintenance_records for insert to authenticated
  with check (private.is_household_member(household_id));
create policy "maintenance_records: members can update" on public.maintenance_records for update to authenticated
  using (private.is_household_member(household_id)) with check (private.is_household_member(household_id));
create policy "maintenance_records: members can delete" on public.maintenance_records for delete to authenticated
  using (private.is_household_member(household_id));

revoke all on public.inventory_items, public.inventory_documents,
              public.maintenance_schedules, public.maintenance_records from anon, authenticated;

grant select, delete on public.inventory_items to authenticated;
grant insert (household_id, name, category, brand, model, serial_number, location, purchase_date,
              purchase_price, warranty_expires_on, notes, photo_path)
  on public.inventory_items to authenticated;
grant update (name, category, brand, model, serial_number, location, purchase_date,
              purchase_price, warranty_expires_on, notes, photo_path)
  on public.inventory_items to authenticated;

grant select, delete on public.inventory_documents to authenticated;
grant insert (household_id, item_id, kind, file_path, file_name, mime_type, size_bytes)
  on public.inventory_documents to authenticated;

grant select, delete on public.maintenance_schedules to authenticated;
grant insert (household_id, inventory_item_id, title, description, interval_months, next_due_date,
              remind_days_before, last_service_date, is_active)
  on public.maintenance_schedules to authenticated;
grant update (inventory_item_id, title, description, interval_months, next_due_date,
              remind_days_before, is_active)
  on public.maintenance_schedules to authenticated;

grant select, delete on public.maintenance_records to authenticated;
grant insert (household_id, schedule_id, inventory_item_id, title, service_date, cost,
              technician_name, technician_contact, description)
  on public.maintenance_records to authenticated;
grant update (title, service_date, cost, technician_name, technician_contact, description)
  on public.maintenance_records to authenticated;

revoke all on function private.inventory_items_before_write() from public, anon, authenticated;
revoke all on function private.inventory_documents_before_insert() from public, anon, authenticated;
revoke all on function private.maintenance_schedules_before_write() from public, anon, authenticated;
revoke all on function private.maintenance_records_before_insert() from public, anon, authenticated;
revoke all on function private.maintenance_records_after_insert() from public, anon, authenticated;

alter publication supabase_realtime add table
  public.inventory_items, public.inventory_documents, public.maintenance_schedules, public.maintenance_records;

-- =============================================================================
-- Storage: private bucket, one folder per household
-- =============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('household-files', 'household-files', false, 10485760,
        array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf'])
on conflict (id) do nothing;

-- "<household_id>/..." → household_id, or null when the first folder is not a uuid.
create or replace function private.storage_household_id(p_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case when split_part(p_name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              then split_part(p_name, '/', 1)::uuid end;
$$;

grant execute on function private.storage_household_id(text) to authenticated;

create policy "household-files: members can read"
  on storage.objects for select to authenticated
  using (bucket_id = 'household-files' and private.is_household_member(private.storage_household_id(name)));

create policy "household-files: members can upload"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'household-files' and private.is_household_member(private.storage_household_id(name)));

create policy "household-files: members can delete"
  on storage.objects for delete to authenticated
  using (bucket_id = 'household-files' and private.is_household_member(private.storage_household_id(name)));
