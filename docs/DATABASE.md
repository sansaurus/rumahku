# RumahKu database architecture

The schema lives in `supabase/migrations/` and is the single source of truth. This document explains it and how later phases plug in.

## Principles

- **Everything hangs off `households`.** Every household-scoped table has `household_id uuid not null references households on delete cascade`. Deleting a household removes all of its data.
- **One permission vocabulary.** RLS policies call three helpers in the non-exposed `private` schema:
  - `private.is_household_member(household_id)`
  - `private.has_household_role(household_id, roles[])`
  - `private.shares_household_with(user_id)` (profiles visibility)
- **Server-side authorship.** Triggers stamp `created_by`, `updated_by`, `purchased_by`, timestamps; column-level grants stop clients from setting them.
- **Privileged writes via RPC.** Multi-step or role-sensitive operations are `SECURITY DEFINER` functions with `search_path = ''`.
- **UUID PKs, `timestamptz` timestamps, CHECK constraints** for lengths/enums-that-may-grow (text + CHECK instead of Postgres enums where values will expand).
- **Activity is append-only** and written only by triggers/functions.

## Phase 1 tables

```
auth.users 1─1 profiles
profiles   1─* household_members *─1 households
households 1─* household_invitations
households 1─* grocery_lists 1─* grocery_items
households 1─* household_activity_logs
```

| Table | Purpose | Key columns / constraints |
| --- | --- | --- |
| `profiles` | Public profile per auth user (auto-created by trigger on sign-up) | `id` = `auth.users.id`; `email` synced from auth; `full_name` |
| `households` | A home | `name` (1–80), `description`, `currency` (default `MYR`), `timezone` (default `Asia/Kuala_Lumpur`), `created_by` |
| `household_members` | Membership + role | `role household_role` (`owner`/`admin`/`member`), `color` (member colour), unique `(household_id, user_id)`, **one owner per household** (partial unique index) |
| `household_invitations` | E-mail invitations | `email` (lower-cased), `role` (not owner), `status` (`pending`/`accepted`/`declined`/`revoked`), `expires_at` (14 days), one pending invite per e-mail per household, `code_hash` (bcrypt hash of the one-time invite code — **not readable through the API**), `failed_attempts` (locks at 5) |
| `grocery_lists` | Lists per household (default list auto-created) | `is_default` (one per household), unique `(id, household_id)` |
| `grocery_items` | Shared grocery items | `name`, `quantity numeric(10,2) > 0`, `unit`, `category` (CHECK list), `notes`, `is_purchased`, `purchased_by/at`, `created_by`, `updated_by`; composite FK `(list_id, household_id)` guarantees the list belongs to the same household |
| `household_activity_logs` | Activity feed | `actor_id`, `action` (`entity.verb`), `entity_type`, `entity_id`, `metadata jsonb` (includes `actor_name` snapshot) |

## RLS policies

| Table | SELECT | INSERT | UPDATE | DELETE |
| --- | --- | --- | --- | --- |
| profiles | self or co-member | — (trigger) | self: `full_name`, `avatar_url` | — |
| households | members | — (`create_household`) | owner/admin: `name`, `description` | owner |
| household_members | members of that household | — (RPC) | self: `color` only | — (RPC) |
| household_invitations | owner/admin of household | — (RPC) | — (RPC) | — |
| grocery_lists | members | owner/admin | owner/admin: `name` | owner/admin, non-default |
| grocery_items | members | members (whitelisted columns) | members (whitelisted columns) | members |
| household_activity_logs | members | — (triggers) | — | — |

`anon` has no table privileges. Every RPC has `EXECUTE` revoked from `public`/`anon`.

## RPC functions

| Function | Who | What |
| --- | --- | --- |
| `create_household(name, description)` | any signed-in user | creates household, owner membership, default list, activity |
| `invite_household_member(household, email, role, message)` | owner (any role) / admin (member only) | validates e-mail, rejects existing members and duplicates; returns `(invitation_id, code)` — the only time the plain code is available |
| `regenerate_invitation_code(id)` | owner/admin | pending only; new code, old code stops working, attempts reset, expiry extended to ≥14 days |
| `revoke_invitation(id)` | owner/admin | pending → revoked |
| `get_my_invitations()` | signed-in user | pending, unexpired invitations for the user's **confirmed** e-mail, with household & inviter names |
| `accept_invitation(id, code)` | the invitee | e-mail must match **and** the code must be right. Returns `{result:'joined',household_id}`, `{result:'invalid_code',attempts_left}` or `{result:'locked'}`; the 5th wrong code revokes the invitation (logged as `invitation.locked`) |
| `decline_invitation(id)` | the invitee | e-mail must match; no code needed |
| `update_member_role(member, role)` | owner | admin ↔ member |
| `transfer_household_ownership(member)` | owner | target becomes owner, caller becomes admin |
| `remove_household_member(member)` | owner (anyone but self) / admin (members) / self (leave, not owner) | |
| `clear_purchased_grocery_items(household)` | members (security invoker → RLS applies) | bulk delete purchased |

## Realtime

Published tables: `households`, `grocery_items`, `household_members`, `household_activity_logs`. Postgres Changes applies SELECT policies per subscriber, so users only receive their households' rows. DELETE events cannot be filtered and carry only the primary key; clients drop the id locally if present.

## Tests

- `supabase/tests/database/phase1_rls.test.sql` — 75 pgTAP assertions: isolation between households, anon denial, forged columns, invitation theft, unconfirmed e-mail, invite codes (wrong code, lock after 5, new code, hidden hash), role rules, cascade delete.
- `tests/integration/phase1.mjs` — 38 checks through the real API with three users, including Realtime delivery and Realtime isolation.

## Planned tables (later phases)

All follow the same pattern: `household_id` FK + cascade, RLS via `private.is_household_member`, activity triggers calling `private.log_activity`, and Realtime publication where live updates matter.

**Phase 2**
- `chores` — title, description, priority, due_at, recurrence (`rrule`-like: `none/daily/weekly/monthly` + interval + weekdays), status, created_by
- `chore_assignments` — chore_id, member user_id (supports rotation)
- `chore_completions` — chore_id, completed_by, completed_at, occurrence_date (history + streaks)
- `calendar_events` — title, description, starts_at, ends_at, all_day, location, reminder_minutes[], created_by
- `calendar_event_attendees` — event_id, user_id (member colours come from `household_members.color`)

**Phase 3**
- `inventory_items` — name, brand, model, location (room tag), purchase_date, purchase_price numeric(12,2), warranty_expires_on, photo_path, receipt_path, notes
- `inventory_documents` — item_id, kind (receipt/warranty/manual), storage path
- `maintenance_schedules` — inventory_item_id (nullable for whole-home tasks), title, interval_months, next_due_on
- `maintenance_records` — schedule_id/item_id, serviced_on, cost, technician_name, technician_phone, description
- Storage: private bucket `household-files`, object path `<household_id>/<entity>/<uuid>`; storage RLS: `private.is_household_member((storage.foldername(name))[1]::uuid)`

**Phase 4**
- `bills` — name, category (electricity/water/internet/rent/other), amount, due_on, recurrence, paid_at, paid_by
- `expenses` — description, amount, paid_by, spent_on, split_method (`equal`/`custom`)
- `expense_participants` — expense_id, user_id, share_amount (CHECK sum = amount via trigger)
- `settlements` — from_user, to_user, amount, settled_on
- Balances computed by a view/RPC over expenses − settlements. Amounts in `households.currency` (MYR).

**Phase 5**
- `pantry_items` — name, quantity, unit, category, expires_on, location
- `notifications` — user_id, household_id, kind, payload, read_at (+ push subscription table)
- Monthly report views/materialised views over the tables above.
