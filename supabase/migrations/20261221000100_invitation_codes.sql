-- =============================================================================
-- RumahKu · Migration 0005 · Invitation codes
-- -----------------------------------------------------------------------------
-- Adds a one-time invite code to every invitation, so accepting requires BOTH:
--   1. being signed in with the invited e-mail address, and
--   2. entering the code the inviter shared (e.g. over WhatsApp).
--
-- This keeps invitations safe even when Supabase "Confirm email" is turned
-- off (where anyone could register with someone else's e-mail address).
--
--   * Codes are 8 characters from an unambiguous alphabet (~40 bits).
--   * Only a bcrypt hash is stored; the plain code is returned once, to the
--     inviter, and can be replaced with regenerate_invitation_code().
--   * 5 wrong attempts lock (revoke) the invitation.
--   * The hash column is not readable through the API (column-level grants).
--
-- Replaces respond_to_invitation() with accept_invitation() / decline_invitation(),
-- and changes invite_household_member() to return the code.
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;

alter table public.household_invitations
  add column code_hash text,
  add column failed_attempts smallint not null default 0 check (failed_attempts >= 0);

comment on column public.household_invitations.code_hash is
  'bcrypt hash of the one-time invite code. Never exposed to clients.';

-- Clients may read every column except code_hash.
revoke select on public.household_invitations from authenticated;
grant select (id, household_id, email, role, status, message, invited_by, responded_by,
              created_at, responded_at, expires_at, failed_attempts)
  on public.household_invitations to authenticated;

-- -----------------------------------------------------------------------------
-- Code helpers
-- -----------------------------------------------------------------------------
create or replace function private.generate_invite_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; -- no 0/O, 1/I/L
  bytes bytea := extensions.gen_random_bytes(8);
  code text := '';
  i int;
begin
  for i in 0..7 loop
    code := code || substr(alphabet, 1 + (get_byte(bytes, i) % length(alphabet)), 1);
  end loop;
  return code;
end;
$$;

-- Accepts "abcd-efgh", "ABCD EFGH", "abcdefgh" ...
create or replace function private.normalise_invite_code(p_code text)
returns text
language sql
immutable
set search_path = ''
as $$
  select upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
$$;

revoke all on function private.generate_invite_code() from public, anon, authenticated;
revoke all on function private.normalise_invite_code(text) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- invite_household_member: now also returns the one-time code
-- -----------------------------------------------------------------------------
drop function if exists public.invite_household_member(uuid, text, public.household_role, text);

create function public.invite_household_member(
  p_household_id uuid,
  p_email text,
  p_role public.household_role default 'member',
  p_message text default null
)
returns table (invitation_id uuid, code text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_code text := private.generate_invite_code();
  v_id uuid;
begin
  if not private.has_household_role(p_household_id, array['owner','admin']::public.household_role[]) then
    raise exception 'Only household owners and admins can invite members.' using errcode = '42501';
  end if;
  if p_role = 'owner' then
    raise exception 'Invitations cannot grant the owner role.' using errcode = '22023';
  end if;
  if p_role = 'admin' and not private.has_household_role(p_household_id, array['owner']::public.household_role[]) then
    raise exception 'Only the household owner can invite admins.' using errcode = '42501';
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Please enter a valid e-mail address.' using errcode = '22023';
  end if;
  if exists (
    select 1
      from public.household_members m
      join public.profiles p on p.id = m.user_id
     where m.household_id = p_household_id and p.email = v_email
  ) then
    raise exception 'This person is already a member of the household.' using errcode = '23505';
  end if;

  update public.household_invitations
     set status = 'revoked', responded_at = now()
   where household_id = p_household_id and email = v_email
     and status = 'pending' and expires_at <= now();

  begin
    insert into public.household_invitations (household_id, email, role, message, invited_by, code_hash)
    values (p_household_id, v_email, p_role, nullif(btrim(coalesce(p_message, '')), ''), auth.uid(),
            extensions.crypt(v_code, extensions.gen_salt('bf', 8)))
    returning id into v_id;
  exception when unique_violation then
    raise exception 'An invitation has already been sent to this e-mail address. Use "New code" on the Members page if they lost the code.' using errcode = '23505';
  end;

  perform private.log_activity(p_household_id, 'invitation.sent', 'household_invitation', v_id,
    jsonb_build_object('email', v_email, 'role', p_role));

  return query select v_id, v_code;
end;
$$;

-- -----------------------------------------------------------------------------
-- regenerate_invitation_code: owner/admin replaces a lost code.
-- Resets the attempt counter and extends the expiry. Old code stops working.
-- -----------------------------------------------------------------------------
create or replace function public.regenerate_invitation_code(p_invitation_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inv public.household_invitations;
  v_code text := private.generate_invite_code();
begin
  select * into v_inv from public.household_invitations where id = p_invitation_id for update;
  if not found or not private.has_household_role(v_inv.household_id, array['owner','admin']::public.household_role[]) then
    raise exception 'Invitation not found.' using errcode = 'P0002';
  end if;
  if v_inv.status <> 'pending' then
    raise exception 'This invitation is no longer pending. Send a new invitation instead.' using errcode = '22023';
  end if;

  update public.household_invitations
     set code_hash = extensions.crypt(v_code, extensions.gen_salt('bf', 8)),
         failed_attempts = 0,
         expires_at = greatest(expires_at, now() + interval '14 days')
   where id = p_invitation_id;

  return v_code;
end;
$$;

-- -----------------------------------------------------------------------------
-- accept_invitation: e-mail must match AND the code must be right.
-- Returns jsonb instead of raising for a wrong code, so the attempt counter
-- is persisted (an exception would roll it back):
--   {"result":"joined","household_id":...}
--   {"result":"invalid_code","attempts_left":n}
--   {"result":"locked"}
-- -----------------------------------------------------------------------------
drop function if exists public.respond_to_invitation(uuid, boolean);

create or replace function public.accept_invitation(p_invitation_id uuid, p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  max_attempts constant int := 5;
  v_user uuid := auth.uid();
  v_email text := private.current_confirmed_email();
  v_inv public.household_invitations;
  v_member_id uuid;
begin
  if v_user is null then
    raise exception 'You must be signed in.' using errcode = '42501';
  end if;

  select * into v_inv from public.household_invitations where id = p_invitation_id for update;

  if not found or v_email is null or v_inv.email <> v_email then
    raise exception 'Invitation not found.' using errcode = 'P0002';
  end if;
  if v_inv.status <> 'pending' then
    raise exception 'This invitation is no longer available. Ask the household to send a new one.' using errcode = '22023';
  end if;
  if v_inv.expires_at <= now() then
    raise exception 'This invitation has expired. Ask the household to send a new one.' using errcode = '22023';
  end if;

  if v_inv.code_hash is null
     or extensions.crypt(private.normalise_invite_code(p_code), v_inv.code_hash) <> v_inv.code_hash then
    update public.household_invitations
       set failed_attempts = failed_attempts + 1,
           status = case when failed_attempts + 1 >= max_attempts then 'revoked'::public.invitation_status else status end,
           responded_at = case when failed_attempts + 1 >= max_attempts then now() else responded_at end
     where id = v_inv.id;

    if v_inv.failed_attempts + 1 >= max_attempts then
      perform private.log_activity(v_inv.household_id, 'invitation.locked', 'household_invitation', v_inv.id,
        jsonb_build_object('email', v_inv.email));
      return jsonb_build_object('result', 'locked');
    end if;
    return jsonb_build_object('result', 'invalid_code', 'attempts_left', max_attempts - (v_inv.failed_attempts + 1));
  end if;

  update public.household_invitations
     set status = 'accepted', responded_at = now(), responded_by = v_user
   where id = v_inv.id;

  insert into public.household_members (household_id, user_id, role, color)
  values (v_inv.household_id, v_user, v_inv.role, private.next_member_color(v_inv.household_id))
  on conflict (household_id, user_id) do nothing
  returning id into v_member_id;

  if v_member_id is not null then
    perform private.log_activity(v_inv.household_id, 'member.joined', 'household_member', v_member_id,
      jsonb_build_object('role', v_inv.role));
  end if;

  return jsonb_build_object('result', 'joined', 'household_id', v_inv.household_id);
end;
$$;

-- -----------------------------------------------------------------------------
-- decline_invitation: no code needed (declining grants nothing).
-- -----------------------------------------------------------------------------
create or replace function public.decline_invitation(p_invitation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := private.current_confirmed_email();
  v_inv public.household_invitations;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in.' using errcode = '42501';
  end if;
  select * into v_inv from public.household_invitations where id = p_invitation_id for update;
  if not found or v_email is null or v_inv.email <> v_email then
    raise exception 'Invitation not found.' using errcode = 'P0002';
  end if;
  if v_inv.status <> 'pending' then
    raise exception 'This invitation is no longer available.' using errcode = '22023';
  end if;

  update public.household_invitations
     set status = 'declined', responded_at = now(), responded_by = auth.uid()
   where id = v_inv.id;

  perform private.log_activity(v_inv.household_id, 'invitation.declined', 'household_invitation', v_inv.id,
    jsonb_build_object('email', v_inv.email));
end;
$$;

-- -----------------------------------------------------------------------------
-- Function privileges
-- -----------------------------------------------------------------------------
revoke execute on function public.invite_household_member(uuid, text, public.household_role, text) from public, anon;
revoke execute on function public.regenerate_invitation_code(uuid) from public, anon;
revoke execute on function public.accept_invitation(uuid, text) from public, anon;
revoke execute on function public.decline_invitation(uuid) from public, anon;
grant execute on function public.invite_household_member(uuid, text, public.household_role, text) to authenticated;
grant execute on function public.regenerate_invitation_code(uuid) to authenticated;
grant execute on function public.accept_invitation(uuid, text) to authenticated;
grant execute on function public.decline_invitation(uuid) to authenticated;
