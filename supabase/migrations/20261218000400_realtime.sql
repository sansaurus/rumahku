-- =============================================================================
-- RumahKu · Migration 0004 · Realtime
-- -----------------------------------------------------------------------------
-- Publish household-scoped tables to Supabase Realtime. Postgres Changes
-- evaluates the SELECT RLS policies for every subscriber, so members only
-- receive rows of households they belong to.
--
-- DELETE events: with RLS enabled, Realtime sends only the primary key of the
-- deleted row and cannot filter deletes by column, so clients subscribe to
-- deletes unfiltered and simply drop the id from local state if present.
-- =============================================================================

do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
end;
$$;

alter publication supabase_realtime add table
  public.households,
  public.grocery_items,
  public.household_members,
  public.household_activity_logs;
