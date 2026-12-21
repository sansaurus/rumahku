-- =============================================================================
-- RumahKu · Phase 1 RLS & permission tests (pgTAP)
-- Run with:  npx supabase test db
--
-- Simulates real users by switching to the `authenticated` role and setting
-- the JWT claims that auth.uid() reads, exactly as PostgREST does.
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;

select plan(75);

-- ---------------------------------------------------------------------------
-- Fixtures: five users. dave has an unconfirmed e-mail.
-- ---------------------------------------------------------------------------
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'aisyah@example.com', now(), '{"full_name":"Aisyah"}', now(), now()),
  ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ben@example.com',    now(), '{"full_name":"Ben"}',    now(), now()),
  ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'chong@example.com',  now(), '{"full_name":"Chong"}',  now(), now()),
  ('00000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'dave@example.com',   null,  '{"full_name":"Dave"}',   now(), now()),
  ('00000000-0000-0000-0000-00000000000e', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'elly@example.com',   now(), '{"full_name":"Elly"}',   now(), now());

-- shared scratch space for ids created during the test
create temp table ctx (k text primary key, v uuid);
grant all on ctx to authenticated, anon;
create temp table inv (k text primary key, id uuid, code text);
grant all on inv to authenticated, anon;

select is((select count(*)::int from public.profiles), 5, 'profiles are created automatically on sign-up');
select is((select full_name from public.profiles where id = '00000000-0000-0000-0000-00000000000a'), 'Aisyah', 'full_name copied from sign-up metadata');

-- ---------------------------------------------------------------------------
-- Aisyah creates "Rumah Aisyah"; Ben creates "Rumah Ben"
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","email":"aisyah@example.com"}', true);
insert into ctx values ('hA', public.create_household('Rumah Aisyah', 'Our family home'));
select is((select role::text from public.household_members where household_id = (select v from ctx where k = 'hA') and user_id = auth.uid()), 'owner', 'creator becomes the owner');
select is((select count(*)::int from public.grocery_lists where household_id = (select v from ctx where k = 'hA') and is_default), 1, 'default grocery list is created');

insert into public.grocery_items (household_id, name, quantity, unit, category)
values ((select v from ctx where k = 'hA'), '  Beras  ', 5, 'kg', 'pantry');
insert into ctx select 'itemA', id from public.grocery_items where name = 'Beras';
insert into ctx select 'listA', id from public.grocery_lists where household_id = (select v from ctx where k = 'hA');
select is((select created_by from public.grocery_items where name = 'Beras'), '00000000-0000-0000-0000-00000000000a'::uuid, 'created_by is stamped by the server');
select isnt((select list_id from public.grocery_items where name = 'Beras'), null, 'item lands on the default list when list_id is omitted');
select throws_ok(
  $$ insert into public.grocery_items (household_id, name, created_by) values ((select v from ctx where k = 'hA'), 'Forged', '00000000-0000-0000-0000-00000000000b') $$,
  '42501', null, 'clients cannot set created_by');
select throws_ok(
  $$ insert into public.household_members (household_id, user_id, role) values ((select v from ctx where k = 'hA'), '00000000-0000-0000-0000-00000000000b', 'owner') $$,
  '42501', null, 'clients cannot insert memberships directly');
select throws_ok(
  $$ insert into public.household_activity_logs (household_id, action, entity_type) values ((select v from ctx where k = 'hA'), 'x.y', 'x') $$,
  '42501', null, 'clients cannot write the activity log directly');
select throws_ok(
  $$ update public.household_members set role = 'member' where user_id = auth.uid() $$,
  '42501', null, 'clients cannot change roles directly');

update public.grocery_items set is_purchased = true where name = 'Beras';
select is((select purchased_by from public.grocery_items where name = 'Beras'), '00000000-0000-0000-0000-00000000000a'::uuid, 'purchased_by is stamped when marking purchased');
update public.grocery_items set is_purchased = false where name = 'Beras';
select is((select purchased_at from public.grocery_items where name = 'Beras'), null, 'purchase stamps clear when unmarked');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated","email":"ben@example.com"}', true);
insert into ctx values ('hB', public.create_household('Rumah Ben', null));
insert into public.grocery_items (household_id, name) values ((select v from ctx where k = 'hB'), 'Milo');

-- ---------------------------------------------------------------------------
-- Household isolation: Ben cannot see or touch Aisyah's household
-- ---------------------------------------------------------------------------
select is((select count(*)::int from public.households), 1, 'Ben sees only his own household');
select is((select count(*)::int from public.households where id = (select v from ctx where k = 'hA')), 0, 'Ben cannot read Aisyah''s household');
select is((select count(*)::int from public.household_members where household_id = (select v from ctx where k = 'hA')), 0, 'Ben cannot read Aisyah''s members');
select is((select count(*)::int from public.grocery_items where household_id = (select v from ctx where k = 'hA')), 0, 'Ben cannot read Aisyah''s groceries');
select is((select count(*)::int from public.grocery_lists where household_id = (select v from ctx where k = 'hA')), 0, 'Ben cannot read Aisyah''s lists');
select is((select count(*)::int from public.household_activity_logs where household_id = (select v from ctx where k = 'hA')), 0, 'Ben cannot read Aisyah''s activity');
select is((select count(*)::int from public.profiles where id = '00000000-0000-0000-0000-00000000000a'), 0, 'Ben cannot read Aisyah''s profile');
select throws_ok(
  $$ insert into public.grocery_items (household_id, name) values ((select v from ctx where k = 'hA'), 'Intruder') $$,
  '42501', null, 'Ben cannot add groceries to Aisyah''s household');
select throws_ok(
  $$ insert into public.grocery_items (household_id, list_id, name) values ((select v from ctx where k = 'hB'), (select v from ctx where k = 'listA'), 'Cross-list') $$,
  '23503', null, 'item cannot reference another household''s list');

update public.grocery_items set name = 'Hacked' where id = (select v from ctx where k = 'itemA');
delete from public.grocery_items where id = (select v from ctx where k = 'itemA');
update public.households set name = 'Hacked' where id = (select v from ctx where k = 'hA');
delete from public.households where id = (select v from ctx where k = 'hA');
select throws_ok(
  $$ select public.invite_household_member((select v from ctx where k = 'hA'), 'x@example.com') $$,
  '42501', null, 'Ben cannot invite people to Aisyah''s household');
select throws_ok(
  $$ select public.remove_household_member((select id from public.household_members where user_id = '00000000-0000-0000-0000-00000000000a' limit 1)) $$,
  'P0002', null, 'Ben cannot remove Aisyah''s members');

reset role;
select is((select name from public.grocery_items where id = (select v from ctx where k = 'itemA')), 'Beras', 'Ben''s update/delete of Aisyah''s item had no effect');
select is((select name from public.households where id = (select v from ctx where k = 'hA')), 'Rumah Aisyah', 'Ben''s update/delete of Aisyah''s household had no effect');

-- ---------------------------------------------------------------------------
-- Anonymous visitors get nothing
-- ---------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok($$ select * from public.grocery_items $$, '42501', null, 'anon cannot read grocery_items');
select throws_ok($$ select * from public.households $$, '42501', null, 'anon cannot read households');
select throws_ok($$ select * from public.profiles $$, '42501', null, 'anon cannot read profiles');
select throws_ok($$ select public.create_household('Anon home') $$, '42501', null, 'anon cannot create households');
select throws_ok($$ select public.accept_invitation(gen_random_uuid(), 'AAAAAAAA') $$, '42501', null, 'anon cannot try invite codes');

-- ---------------------------------------------------------------------------
-- Invitations (e-mail match + one-time code)
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","email":"aisyah@example.com"}', true);
insert into inv select 'C', invitation_id, code from public.invite_household_member((select v from ctx where k = 'hA'), '  Chong@Example.com ', 'member', 'Welcome!');
insert into inv select 'D', invitation_id, code from public.invite_household_member((select v from ctx where k = 'hA'), 'dave@example.com', 'member');
select matches((select code from inv where k = 'C'), '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$', 'inviting returns an 8-character code');
select isnt((select code from inv where k = 'C'), (select code from inv where k = 'D'), 'every invitation gets its own code');
select throws_ok(
  $$ select code_hash from public.household_invitations $$,
  '42501', null, 'the code hash cannot be read through the API');
select throws_ok(
  $$ select public.invite_household_member((select v from ctx where k = 'hA'), 'chong@example.com') $$,
  '23505', null, 'duplicate pending invitation is rejected');
select throws_ok(
  $$ select public.invite_household_member((select v from ctx where k = 'hA'), 'aisyah@example.com') $$,
  '23505', null, 'cannot invite an existing member');
select throws_ok(
  $$ select public.invite_household_member((select v from ctx where k = 'hA'), 'not-an-email') $$,
  '22023', null, 'invalid e-mail is rejected');
select is((select count(*)::int from public.household_invitations where household_id = (select v from ctx where k = 'hA')), 2, 'owner can list the household''s invitations');

-- Ben cannot see or accept Chong's invitation, even with the right code
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated","email":"ben@example.com"}', true);
select is((select count(*)::int from public.household_invitations), 0, 'non-admins of the household cannot read its invitations');
select is((select count(*)::int from public.get_my_invitations()), 0, 'Ben has no invitations');
select throws_ok(
  $$ select public.accept_invitation((select id from inv where k = 'C'), (select code from inv where k = 'C')) $$,
  'P0002', null, 'Ben cannot accept Chong''s invitation even with the code');
select throws_ok(
  $$ select public.regenerate_invitation_code((select id from inv where k = 'C')) $$,
  'P0002', null, 'Ben cannot make a new code for Aisyah''s invitation');

-- Dave (unconfirmed e-mail) cannot see or accept his invitation
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated","email":"dave@example.com"}', true);
select is((select count(*)::int from public.get_my_invitations()), 0, 'unconfirmed e-mail cannot see invitations');
select throws_ok(
  $$ select public.accept_invitation((select id from inv where k = 'D'), (select code from inv where k = 'D')) $$,
  'P0002', null, 'unconfirmed e-mail cannot accept invitations');

-- Chong: wrong code, then the right one (any case, with a dash)
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","email":"chong@example.com"}', true);
select is((select household_name from public.get_my_invitations()), 'Rumah Aisyah', 'Chong sees his invitation with the household name');
select is(public.accept_invitation((select id from inv where k = 'C'), 'WRONG-CODE'),
  '{"result":"invalid_code","attempts_left":4}'::jsonb, 'a wrong code is refused');
select is(public.accept_invitation((select id from inv where k = 'C'), ''),
  '{"result":"invalid_code","attempts_left":3}'::jsonb, 'failed attempts are counted');
select is((select count(*)::int from public.households), 0, 'a wrong code grants nothing');
select is(public.accept_invitation((select id from inv where k = 'C'),
    lower(substr((select code from inv where k = 'C'), 1, 4) || '-' || substr((select code from inv where k = 'C'), 5))),
  jsonb_build_object('result', 'joined', 'household_id', (select v from ctx where k = 'hA')), 'Chong accepts with the code and joins');
select throws_ok(
  $$ select public.accept_invitation((select id from inv where k = 'C'), (select code from inv where k = 'C')) $$,
  '22023', null, 'an invitation cannot be used twice');
select is((select count(*)::int from public.grocery_items where household_id = (select v from ctx where k = 'hA')), 1, 'Chong now sees the household groceries');
select is((select count(*)::int from public.profiles where id = '00000000-0000-0000-0000-00000000000a'), 1, 'Chong can read co-member profiles');

-- Ben guesses 5 times: the invitation locks
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","email":"aisyah@example.com"}', true);
insert into inv select 'B', invitation_id, code from public.invite_household_member((select v from ctx where k = 'hA'), 'ben@example.com');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated","email":"ben@example.com"}', true);
do $$ begin for i in 1..4 loop perform public.accept_invitation((select id from inv where k = 'B'), 'AAAAAAAA'); end loop; end $$;
select is(public.accept_invitation((select id from inv where k = 'B'), (select code from inv where k = 'C')),
  '{"result":"locked"}'::jsonb, 'the 5th wrong code locks the invitation');
select throws_ok(
  $$ select public.accept_invitation((select id from inv where k = 'B'), (select code from inv where k = 'B')) $$,
  '22023', null, 'a locked invitation cannot be accepted, even with the right code');
select is((select count(*)::int from public.households where id = (select v from ctx where k = 'hA')), 0, 'Ben is still not a member');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","email":"aisyah@example.com"}', true);
select is((select status::text || '/' || failed_attempts from public.household_invitations where id = (select id from inv where k = 'B')), 'revoked/5', 'owner sees the invitation as locked');
select throws_ok(
  $$ select public.regenerate_invitation_code((select id from inv where k = 'B')) $$,
  '22023', null, 'a locked invitation cannot get a new code');

-- Member permissions (as Chong)
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","email":"chong@example.com"}', true);
select throws_ok(
  $$ select public.invite_household_member((select v from ctx where k = 'hA'), 'elly@example.com') $$,
  '42501', null, 'plain members cannot invite');
update public.households set name = 'Renamed by member' where id = (select v from ctx where k = 'hA');
delete from public.households where id = (select v from ctx where k = 'hA');
select throws_ok(
  $$ select public.remove_household_member((select id from public.household_members where user_id = '00000000-0000-0000-0000-00000000000a' and household_id = (select v from ctx where k = 'hA'))) $$,
  '42501', null, 'members cannot remove the owner');
update public.grocery_items set quantity = 10 where id = (select v from ctx where k = 'itemA');
select is((select quantity from public.grocery_items where id = (select v from ctx where k = 'itemA')), 10.00::numeric, 'members can edit shared groceries');

-- Promote Chong to admin
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","email":"aisyah@example.com"}', true);
select is((select name from public.households where id = (select v from ctx where k = 'hA')), 'Rumah Aisyah', 'member could not rename or delete the household');
select lives_ok(
  $$ select public.update_member_role((select id from public.household_members where user_id = '00000000-0000-0000-0000-00000000000c'), 'admin') $$,
  'owner can promote a member to admin');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","email":"chong@example.com"}', true);
select throws_ok(
  $$ select public.invite_household_member((select v from ctx where k = 'hA'), 'elly@example.com', 'admin') $$,
  '42501', null, 'admins cannot invite admins');
insert into inv select 'E', invitation_id, code from public.invite_household_member((select v from ctx where k = 'hA'), 'elly@example.com', 'member');
select is((select count(*)::int from inv where k = 'E'), 1, 'admins can invite members');
insert into inv values ('E2', (select id from inv where k = 'E'), public.regenerate_invitation_code((select id from inv where k = 'E')));
select isnt((select code from inv where k = 'E2'), (select code from inv where k = 'E'), 'admins can make a new code');
select throws_ok(
  $$ select public.update_member_role((select id from public.household_members where user_id = '00000000-0000-0000-0000-00000000000a'), 'member') $$,
  '42501', null, 'admins cannot change roles');

-- Elly declines
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000e","role":"authenticated","email":"elly@example.com"}', true);
select is(public.accept_invitation((select id from inv where k = 'E'), (select code from inv where k = 'E')),
  '{"result":"invalid_code","attempts_left":4}'::jsonb, 'the old code stops working after a new one is made');
select lives_ok($$ select public.decline_invitation((select id from inv where k = 'E')) $$, 'Elly can decline without a code');
select throws_ok(
  $$ select public.accept_invitation((select id from inv where k = 'E'), (select code from inv where k = 'E2')) $$,
  '22023', null, 'a declined invitation cannot be accepted');
select is((select count(*)::int from public.households), 0, 'declining does not grant access');

-- Owner cannot leave; admin can leave
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","email":"aisyah@example.com"}', true);
select throws_ok(
  $$ select public.remove_household_member((select id from public.household_members where user_id = auth.uid() and household_id = (select v from ctx where k = 'hA'))) $$,
  '42501', null, 'the owner cannot leave');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","email":"chong@example.com"}', true);
select lives_ok(
  $$ select public.remove_household_member((select id from public.household_members where user_id = auth.uid())) $$,
  'a member can leave');
select is((select count(*)::int from public.grocery_items), 0, 'after leaving, groceries are no longer visible');

-- ---------------------------------------------------------------------------
-- Activity log & deletion
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","email":"aisyah@example.com"}', true);
select ok(
  (select array_agg(distinct action) from public.household_activity_logs where household_id = (select v from ctx where k = 'hA'))
    @> array['household.created','grocery_item.added','grocery_item.purchased','invitation.sent','invitation.locked','invitation.declined','member.joined','member.role_changed','member.left'],
  'activity log records household events');
select is(
  (select metadata ->> 'actor_name' from public.household_activity_logs where action = 'member.joined' limit 1),
  'Chong', 'activity entries keep the actor name');
delete from public.households where id = (select v from ctx where k = 'hA');
reset role;
select is((select count(*)::int from public.grocery_items where household_id = (select v from ctx where k = 'hA')), 0, 'owner can delete the household and data cascades');

select * from finish();
rollback;
