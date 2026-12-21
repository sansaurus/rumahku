# RumahKu

**Run your home together.** RumahKu is a household management app for families, couples and housemates: shared groceries, chores, calendar, bills, expenses, pantry, inventory and home maintenance — in one place, synced live between household members.

> **Status:** all modules are built — accounts, households and invite codes, dashboard, groceries, chores, calendar, pantry with expiry alerts, inventory with photos and receipts, maintenance schedules, bills, and expense splitting with balances. Everything syncs live between household members. Not built yet: push notifications, smart suggestions, monthly reports and analytics (see the roadmap).

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite, TypeScript, Tailwind CSS v4, Lucide icons, React Router |
| Backend | Supabase — Postgres, Auth, Realtime, Storage, Row Level Security |
| Hosting | Netlify (frontend), Supabase (backend), GitHub (source, auto-deploy) |

## Project structure

```
src/
  app/            router, route guards, splash / 404 / config-error pages
  components/
    ui/           design-system primitives (Button, Input, Modal, Toast, Badge, …)
    layout/       AppLayout, Sidebar, Topbar, MobileNav, NotificationCenter, …
    brand/        logo
  config/         navigation (sidebar sections)
  features/
    auth/         Supabase Auth: provider, pages, validation
    households/   household context, onboarding, members, permissions
    invitations/  invite / accept / decline / revoke
    groceries/    list, realtime hook, shopping mode, quick add
    chores/       chores, recurrence, completion history
    calendar/     month / week / day calendar
    pantry/       pantry stock and expiry
    inventory/    items, photos, receipts, warranty
    maintenance/  schedules and service history
    bills/        bills, payments, recurring bills
    expenses/     expense splitting, balances, settle up
    activity/     household activity feed
    dashboard/    dashboard, quick actions, reminders
    settings/     profile & household settings
  hooks/          useLiveQuery (load + realtime reload)
  lib/            supabase client, env, errors, formatting, dates, files
  types/          generated database types + app domain types
supabase/
  migrations/     SQL migrations (source of truth for the schema)
  tests/database/ pgTAP tests for RLS and permissions
tests/integration Node tests hitting Auth, RPCs, RLS, Storage and Realtime
docs/             database architecture and design system
```

## Run locally

Requirements: Node 20+ (22 recommended).

```bash
npm install
```

```bash
cp .env.example .env
```

Fill in `.env` with values from **Supabase Dashboard → Project Settings → API**:

```
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

Use the **base URL only** (no `/rest/v1/`). The app strips that suffix if present, but the clean value is preferred. Only ever use the *publishable* key here — never the secret / `service_role` key.

```bash
npm run dev
```

Open http://localhost:5173.

### Optional: fully local Supabase (Docker)

```bash
npx supabase start
```

```bash
npx supabase db reset
```

Then point `.env` at `http://127.0.0.1:54321` and the publishable key printed by `supabase start`.

## Set up the Supabase project (one time)

1. **Apply the migrations.** Either link and push with the CLI:

   ```bash
   npx supabase link --project-ref <project-ref>
   ```

   ```bash
   npx supabase db push
   ```

   …or open **SQL Editor** in the dashboard and run each file in `supabase/migrations/` **in filename order** (0001 → 0009). The migrations only create new objects; they do not drop or alter existing tables. Migration 0007 also creates the private Storage bucket `household-files` used for item photos and receipts.

2. **Auth → URL Configuration**
   - Site URL: your Netlify URL, e.g. `https://rumahku.netlify.app`
   - Redirect URLs: `https://rumahku.netlify.app/**` and `http://localhost:5173/**`

3. **Auth → Providers → Email:** **Confirm email** may be on or off. Joining a household needs the invited e-mail address *and* the one-time invite code, so invitations stay safe even when sign-ups are not e-mail-verified. (With it off, password-reset e-mails are the only e-mails the app relies on.)

4. **Realtime:** nothing to click — the migrations add the tables to the `supabase_realtime` publication. You can verify under **Database → Publications**.

5. **Password policy (recommended):** Auth → Policies → minimum length 8.

See [docs/DATABASE.md](docs/DATABASE.md) for tables, relationships and RLS policies.

## Deploy to Netlify

1. Netlify → **Add new site → Import an existing project → GitHub** → pick this repository.
2. Build settings come from `netlify.toml` (`npm run build`, publish `dist`, SPA redirect for React Router, security headers).
3. **Site configuration → Environment variables:** add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (same values as `.env`).
4. Deploy. Every push to `main` redeploys automatically.
5. Add the Netlify URL to Supabase Auth URL configuration (step 2 above).

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run build` | Type-check + production build |
| `npm run typecheck` | TypeScript only |
| `npm run lint` | oxlint |
| `npm run db:start` / `db:reset` | Local Supabase stack / re-apply migrations |
| `npm run db:test` | pgTAP RLS & permission tests (local stack) |
| `npm run db:types` | Regenerate `src/types/database.ts` from the local schema |
| `npm run test:integration` | Auth + RPC + RLS + Realtime test with three users (local stack; set `SUPABASE_KEY`) |
| `npm run test:modules` | Every module through the real API, incl. Storage and Realtime (local stack; set `SUPABASE_KEY`) |

## Security model (summary)

- Every table has RLS enabled; `anon` has no privileges at all.
- Household data is readable only by members of that household (`private.is_household_member`).
- Privileged writes (create household, invite, accept, change role, remove member) go through `SECURITY DEFINER` functions that re-check the caller's role.
- Column-level grants stop clients from forging `created_by`, `purchased_by`, roles, chore completions, bill payments, etc. Expenses and their shares can only be written through `save_expense`, which keeps splits exact to the sen.
- Files (item photos, receipts) live in a private Storage bucket, one folder per household, readable only by members through short-lived signed URLs.
- Joining a household needs two things: signing in with the invited e-mail address **and** entering the one-time invite code (8 characters, shared by the inviter, e.g. on WhatsApp). Only a bcrypt hash of the code is stored and it is not readable through the API; 5 wrong codes lock the invitation, and owners/admins can issue a new code.
- The frontend only ever holds the publishable key. `.env` files are git-ignored.

## Roadmap

| Phase | Scope |
| --- | --- |
| **1 · Foundation** ✅ | Auth, households, invitations with invite codes, members, dashboard, shared groceries (realtime), activity feed |
| **2 · Daily household** ✅ | Chores (assignments, daily/weekly/monthly repeats, priorities, completion history), family calendar (month/week/day, member colours, reminders) |
| **3 · Home management** ✅ | Inventory with photos & receipts (private Storage), warranties, maintenance schedules & service history |
| **4 · Finances** ✅ | Bills (recurring, paid/unpaid, payment history), expense splitting (equal/custom), balances, settle up (RM) |
| **5 · Smart features** | ✅ Pantry & expiry alerts, in-app reminders (notification bell + dashboard). Not built yet: push notifications, smart suggestions, monthly reports, analytics, recurring calendar events |
