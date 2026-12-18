-- =============================================================================
-- RumahKu · Migration 0002 · Household invitations
-- -----------------------------------------------------------------------------
-- Invitation model: an owner/admin invites an e-mail address. The invited
-- person signs in (or registers) with that same, confirmed e-mail address and
-- sees the invitation in-app, where they can accept or decline it.
--
-- Security properties:
--   * No secret tokens exist, so none can leak. Acceptance is bound to the
--     identity of the signed-in user: auth.users.email must match and must be
--     confirmed.
--   * Only owners/admins can read a household's invitations. Invitees read
--     their own pending invitations through get_my_invitations(), which
--     returns only the fields they need (not other invitations, not members).
--   * All writes go through SECURITY DEFINER RPCs; there are no client
--     INSERT/UPDATE/DELETE policies on the table.
-- =============================================================================

create type public.invitation_status as enum ('pending', 'accepted', 'declined', 'revoked');

create table public.household_invitations (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households (id) on delete cascade,
  email         text not null check (
                  email = lower(btrim(email))
                  and char_length(email) <= 254
                  and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  role          public.household_role not null default 'member' check (role <> 'owner'),
  status        public.invitation_status not null default 'pending',
  message       text check (message is null or char_length(message) <= 300),
  invited_by    uuid references public.profiles (id) on delete set null,
  responded_by  uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  responded_at  timestamptz,
  expires_at    timestamptz not null default (now() + interval '14 days')
);

comment on table public.household_invitations is
  'E-mail based invitations to join a household. Accepted only by a signed-in user whose confirmed e-mail matches.';

-- Only one open invitation per e-mail per household.
create unique index household_invitations_one_pending_idx
  on public.household_invitations (household_id, email) where status = 'pending';
create index household_invitations_email_pending_idx
  on public.household_invitations (email) where status = 'pending';

alter table public.household_invitations enable row level security;

create policy "invitations: owner/admin can read"
  on public.household_invitations for select to authenticated
  using (private.has_household_role(household_id, array['owner','admin']::public.household_role[]));

revoke all on public.household_invitations from anon, authenticated;
grant select on public.household_invitations to authenticated;

-- -----------------------------------------------------------------------------
-- RPC: invite someone by e-mail
--   owners may invite admins or members; admins may invite members.
-- -----------------------------------------------------------------------------
create or replace function public.invite_household_member(
  p_household_id uuid,
  p_email text,
  p_role public.household_role default 'member',
  p_message text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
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

  -- An expired pending invitation is replaced by a fresh one.
  update public.household_invitations
     set status = 'revoked', responded_at = now()
   where household_id = p_household_id and email = v_email
     and status = 'pending' and expires_at <= now();

  begin
    insert into public.household_invitations (household_id, email, role, message, invited_by)
    values (p_household_id, v_email, p_role, nullif(btrim(coalesce(p_message, '')), ''), auth.uid())
    returning id into v_id;
  exception when unique_violation then
    raise exception 'An invitation has already been sent to this e-mail address.' using errcode = '23505';
  end;

  perform private.log_activity(p_household_id, 'invitation.sent', 'household_invitation', v_id,
    jsonb_build_object('email', v_email, 'role', p_role));

  return v_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- RPC: revoke a pending invitation (owner/admin)
-- -----------------------------------------------------------------------------
create or replace function public.revoke_invitation(p_invitation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inv public.household_invitations;
begin
  select * into v_inv from public.household_invitations where id = p_invitation_id;
  if not found or not private.has_household_role(v_inv.household_id, array['owner','admin']::public.household_role[]) then
    raise exception 'Invitation not found.' using errcode = 'P0002';
  end if;
  if v_inv.status <> 'pending' then
    raise exception 'This invitation is no longer pending.' using errcode = '22023';
  end if;

  update public.household_invitations
     set status = 'revoked', responded_at = now(), responded_by = auth.uid()
   where id = p_invitation_id;

  perform private.log_activity(v_inv.household_id, 'invitation.revoked', 'household_invitation', v_inv.id,
    jsonb_build_object('email', v_inv.email));
end;
$$;

-- -----------------------------------------------------------------------------
-- Current user's confirmed e-mail (null when unconfirmed).
-- -----------------------------------------------------------------------------
create or replace function private.current_confirmed_email()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select lower(u.email)
    from auth.users u
   where u.id = auth.uid()
     and u.email_confirmed_at is not null;
$$;

-- -----------------------------------------------------------------------------
-- RPC: list invitations addressed to the signed-in user
-- -----------------------------------------------------------------------------
create or replace function public.get_my_invitations()
returns table (
  id uuid,
  household_id uuid,
  household_name text,
  role public.household_role,
  message text,
  invited_by_name text,
  created_at timestamptz,
  expires_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id,
         i.household_id,
         h.name,
         i.role,
         i.message,
         coalesce(nullif(p.full_name, ''), split_part(p.email, '@', 1)),
         i.created_at,
         i.expires_at
    from public.household_invitations i
    join public.households h on h.id = i.household_id
    left join public.profiles p on p.id = i.invited_by
   where i.status = 'pending'
     and i.expires_at > now()
     and i.email = private.current_confirmed_email()
     and not exists (
       select 1 from public.household_members m
        where m.household_id = i.household_id and m.user_id = auth.uid())
   order by i.created_at desc;
$$;

-- -----------------------------------------------------------------------------
-- RPC: accept or decline an invitation addressed to the signed-in user.
-- Returns the household id on accept, null on decline.
-- -----------------------------------------------------------------------------
create or replace function public.respond_to_invitation(p_invitation_id uuid, p_accept boolean)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_email text := private.current_confirmed_email();
  v_inv public.household_invitations;
  v_member_id uuid;
begin
  if v_user is null then
    raise exception 'You must be signed in.' using errcode = '42501';
  end if;

  select * into v_inv
    from public.household_invitations
   where id = p_invitation_id
   for update;

  -- Same message whether it does not exist or belongs to someone else.
  if not found or v_email is null or v_inv.email <> v_email then
    raise exception 'Invitation not found.' using errcode = 'P0002';
  end if;
  if v_inv.status <> 'pending' then
    raise exception 'This invitation is no longer available.' using errcode = '22023';
  end if;
  if v_inv.expires_at <= now() then
    raise exception 'This invitation has expired. Ask the household to send a new one.' using errcode = '22023';
  end if;

  update public.household_invitations
     set status = case when p_accept then 'accepted'::public.invitation_status
                       else 'declined'::public.invitation_status end,
         responded_at = now(),
         responded_by = v_user
   where id = v_inv.id;

  if not p_accept then
    perform private.log_activity(v_inv.household_id, 'invitation.declined', 'household_invitation', v_inv.id,
      jsonb_build_object('email', v_inv.email));
    return null;
  end if;

  insert into public.household_members (household_id, user_id, role, color)
  values (v_inv.household_id, v_user, v_inv.role, private.next_member_color(v_inv.household_id))
  on conflict (household_id, user_id) do nothing
  returning id into v_member_id;

  if v_member_id is not null then
    perform private.log_activity(v_inv.household_id, 'member.joined', 'household_member', v_member_id,
      jsonb_build_object('role', v_inv.role));
  end if;

  return v_inv.household_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Function privileges
-- -----------------------------------------------------------------------------
revoke all on function private.current_confirmed_email() from public, anon;
grant execute on function private.current_confirmed_email() to authenticated;

revoke execute on function public.invite_household_member(uuid, text, public.household_role, text) from public, anon;
revoke execute on function public.revoke_invitation(uuid) from public, anon;
revoke execute on function public.get_my_invitations() from public, anon;
revoke execute on function public.respond_to_invitation(uuid, boolean) from public, anon;
grant execute on function public.invite_household_member(uuid, text, public.household_role, text) to authenticated;
grant execute on function public.revoke_invitation(uuid) to authenticated;
grant execute on function public.get_my_invitations() to authenticated;
grant execute on function public.respond_to_invitation(uuid, boolean) to authenticated;
