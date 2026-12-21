# RumahKu database architecture

The schema lives in `supabase/migrations/` and is the single source of truth. This document explains it.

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

## Module tables (migrations 0006–0009)

Every module table follows the same pattern: `household_id` FK with cascade, RLS through `private.is_household_member`, authorship stamped by the shared trigger `private.stamp_household_row()` (sets `created_by/updated_by/created_at/updated_at`, and keeps `household_id`/`created_by` from changing on update), and activity written by `private.log_row_activity(entity, name_column)` (`<entity>.added/updated/deleted`; edits that only touch stamps are not logged). Members referenced by a row are checked with `private.assert_member()`.

```
households 1─* chores 1─* chore_completions
households 1─* calendar_events            (member_ids uuid[])
households 1─* inventory_items 1─* inventory_documents
inventory_items 1─* maintenance_schedules 1─* maintenance_records   (item link is "set null" on delete)
households 1─* bills 1─* bill_payments ─0..1→ expenses
households 1─* expenses 1─* expense_shares
households 1─* settlements
households 1─* pantry_items
```

| Table | Purpose | Key columns / constraints |
| --- | --- | --- |
| `chores` | Household chores | `title`, `assigned_to` (member or null = anyone), `priority` low/medium/high, `recurrence` none/daily/weekly/monthly + `recurrence_interval` 1–30, `due_date`; recurring chores need a due date and are never "completed" (they roll forward); `completed_at/by` only change through the RPCs |
| `chore_completions` | Completion history | `chore_id` (composite FK, cascade), `chore_title` snapshot, `due_date` (the occurrence), `completed_by`, `completed_at` |
| `calendar_events` | Family calendar | `title`, `description`, `location`, `starts_at`, `ends_at` (≥ start, ≤ 366 days), `all_day`, `member_ids uuid[]` (de-duplicated, must be members), `reminder_minutes` 0–40320 |
| `inventory_items` | Things in the home | `name`, `category`, `brand`, `model`, `serial_number`, `location` (room tag), `purchase_date`, `purchase_price`, `warranty_expires_on`, `notes`, `photo_path` (must be inside the household's storage folder) |
| `inventory_documents` | Receipts, warranty cards, manuals | `item_id` (composite FK, cascade), `kind` receipt/warranty/manual/other, `file_path`, `file_name`, `mime_type`, `size_bytes`, `uploaded_by`; insert/delete only |
| `maintenance_schedules` | Recurring servicing | `inventory_item_id` (nullable, set null when the item is deleted), `title`, `interval_months` 1–120, `next_due_date`, `remind_days_before` 0–90 (default 14), `last_service_date`, `is_active` |
| `maintenance_records` | Service history | `schedule_id`, `inventory_item_id` (inherited from the schedule), `title`, `service_date`, `cost`, `technician_name`, `technician_contact`, `description`. A new newest record moves the schedule's `last_service_date` and `next_due_date` (= service date + interval) |
| `bills` | Recurring and one-off bills | `name`, `category` (electricity, water, internet, rent, …), `amount`, `due_date`, `recurrence` none/monthly/quarterly/yearly, `reference`, `notes`, `paid_at` (one-off bills only; set by `pay_bill`) |
| `bill_payments` | Payment history | `bill_id`, `bill_name` snapshot, `due_date` (period paid), `amount`, `paid_on`, `paid_by`, `expense_id` (when the bill was split), `recorded_by` |
| `expenses` | Shared spending | `description`, `amount`, `paid_by`, `spent_on`, `category`, `split_method` equal/custom, `notes`; written only through `save_expense` |
| `expense_shares` | Who owes what for an expense | PK `(expense_id, user_id)`, `amount`; shares always add up to the expense amount exactly |
| `settlements` | Repayments between members | `from_user` ≠ `to_user` (both members), `amount`, `settled_on`, `note` |
| `pantry_items` | Kitchen stock and expiry | `name`, `quantity ≥ 0`, `unit`, `category` (same list as groceries), `storage` pantry/fridge/freezer/cabinet/other, `expires_on`, `notes`; quantity-only changes are not logged |

### Module RLS

| Table | SELECT | INSERT | UPDATE | DELETE |
| --- | --- | --- | --- | --- |
| chores, calendar_events, inventory_items, maintenance_schedules, maintenance_records, bills, pantry_items | members | members (whitelisted columns) | members (whitelisted columns) | members |
| chore_completions, bill_payments | members | — (RPC) | — | — (RPC) |
| inventory_documents | members | members | — | members |
| expenses / expense_shares | members | — (`save_expense`) | — (`save_expense`) | expense: creator, payer, owner or admin |
| settlements | members | members | — | creator, owner or admin |

### Module RPCs

| Function | What |
| --- | --- |
| `complete_chore(id)` → date | One-off: marks done. Recurring: records the completion and moves `due_date` forward by the interval until it is after today. Returns the next due date |
| `undo_chore_completion(id)` | Removes the latest completion and restores the previous due date / reopens |
| `save_expense(household, description, amount, paid_by, spent_on, participants[], split_method, custom_amounts[], category, notes, expense_id)` → uuid | Creates or edits an expense with its shares. Equal splits are exact to the sen (extra sen go to the first participants); custom amounts must add up exactly. Editing: creator, payer, owner or admin |
| `get_household_balances(household)` | Per member: paid, share, repayments out/in and `net` (positive = is owed). Security invoker, so RLS applies |
| `pay_bill(bill, amount, paid_on, paid_by, split_with[])` | Records the payment; optionally creates a split expense; recurring bills move to the next period, one-off bills are marked paid |
| `undo_bill_payment(bill)` | Removes the latest payment (and its split expense) and restores the bill |

## Storage

Private bucket `household-files` (10 MB limit; JPEG, PNG, WebP, HEIC/HEIF, PDF). Every object lives under `<household_id>/…`; the storage policies use `private.storage_household_id(name)` + `private.is_household_member` so only members can read, upload or delete their household's files. Files are opened with short-lived signed URLs. Deleting goes through the Storage API (deleting an inventory item also removes its photo and documents).

## Realtime

Published tables: `households`, `grocery_items`, `household_members`, `household_activity_logs`, plus every module table (`chores`, `chore_completions`, `calendar_events`, `inventory_items`, `inventory_documents`, `maintenance_schedules`, `maintenance_records`, `bills`, `bill_payments`, `expenses`, `expense_shares`, `settlements`, `pantry_items`). Postgres Changes applies SELECT policies per subscriber, so users only receive their households' rows. DELETE events cannot be filtered and carry only the primary key; clients reload only if the id is on screen.

## Tests

- `supabase/tests/database/phase1_rls.test.sql` — 75 pgTAP assertions: isolation between households, anon denial, forged columns, invitation theft, unconfirmed e-mail, invite codes (wrong code, lock after 5, new code, hidden hash), role rules, cascade delete.
- `supabase/tests/database/phase2_5_modules.test.sql` — 80 pgTAP assertions for the module tables: isolation, forged completions, recurring chores, event members, storage paths and policies, maintenance roll-forward, exact expense splits, balances and settlements, bill payments and undo, pantry, activity logging, anon denial.
- `tests/integration/phase1.mjs` — 38 checks through the real API with three users, including Realtime delivery and Realtime isolation.
- `tests/integration/modules.mjs` — 56 checks through the real API for every module, including Storage uploads/signed URLs/deletes and Realtime.

## Not built yet

Push notifications (reminders are in-app only, in the notification bell and on the dashboard), smart suggestions, monthly reports and analytics, recurring calendar events, and chore rotation between members.
