# RumahKu

**Run your home together.** RumahKu is a household management app for families, couples and housemates: shared groceries, chores, calendar, bills, expenses, pantry, inventory and home maintenance — in one place, synced live between household members.

> **Status: Phase 1 (Foundation).** Accounts, households, invitations, member management, the dashboard, the real-time shared grocery list and the activity feed are live. Other modules show "Coming in Phase N" placeholders and contain no fake data.

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite, TypeScript, Tailwind CSS v4, Lucide icons, React Router |
| Backend | Supabase — Postgres, Auth, Realtime, Row Level Security (Storage planned for Phase 3) |
| Hosting | Netlify (frontend), Supabase (backend), GitHub (source, auto-deploy) |

## Project structure

```
src/
  app/            router, route guards, splash / 404 / config-error pages
  components/
    ui/           design-system primitives (Button, Input, Modal, Toast, Badge, …)
    layout/       AppLayout, Sidebar, Topbar, MobileNav, NotificationCenter, …
    brand/        logo
  config/         navigation + module/phase registry
  features/
    auth/         Supabase Auth: provider, pages, validation
    households/   household context, onboarding, members, permissions
    invitations/  invite / accept / decline / revoke
    groceries/    list, realtime hook, shopping mode, quick add
    activity/     household activity feed
    dashboard/    dashboard and quick actions
    settings/     profile & household settings
    modules/      placeholder page for modules in later phases
  lib/            supabase client, env, errors, formatting, storage
  types/          generated database types + app domain types
supabase/
  migrations/     SQL migrations (source of truth for the schema)
  tests/database/ pgTAP tests for RLS and permissions
tests/integration Node test hitting Auth, RPCs, RLS and Realtime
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

   …or open **SQL Editor** in the dashboard and run each file in `supabase/migrations/` **in filename order** (0001 → 0005). The migrations only create new objects; they do not drop or alter existing tables.

2. **Auth → URL Configuration**
   - Site URL: your Netlify URL, e.g. `https://rumahku.netlify.app`
   - Redirect URLs: `https://rumahku.netlify.app/**` and `http://localhost:5173/**`

3. **Auth → Providers → Email:** **Confirm email** may be on or off. Joining a household needs the invited e-mail address *and* the one-time invite code, so invitations stay safe even when sign-ups are not e-mail-verified. (With it off, password-reset e-mails are the only e-mails the app relies on.)

4. **Realtime:** nothing to click — migration 0004 adds the tables to the `supabase_realtime` publication. You can verify under **Database → Publications**.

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

## Security model (summary)

- Every table has RLS enabled; `anon` has no privileges at all.
- Household data is readable only by members of that household (`private.is_household_member`).
- Privileged writes (create household, invite, accept, change role, remove member) go through `SECURITY DEFINER` functions that re-check the caller's role.
- Column-level grants stop clients from forging `created_by`, `purchased_by`, roles, etc.
- Joining a household needs two things: signing in with the invited e-mail address **and** entering the one-time invite code (8 characters, shared by the inviter, e.g. on WhatsApp). Only a bcrypt hash of the code is stored and it is not readable through the API; 5 wrong codes lock the invitation, and owners/admins can issue a new code.
- The frontend only ever holds the publishable key. `.env` files are git-ignored.

## Roadmap

| Phase | Scope |
| --- | --- |
| **1 · Foundation** ✅ | Auth, households, invitations, members, dashboard, shared groceries (realtime), activity feed |
| 2 · Daily household | Chores (assignments, recurrence, completion history), family calendar, reminders |
| 3 · Home management | Inventory with photos & receipts (private Storage), warranties, maintenance schedules & service history |
| 4 · Finances | Bills, recurring bills, expense splitting (equal/custom), balances, settlements (RM) |
| 5 · Smart features | Pantry & expiry alerts, push notifications, suggestions, monthly reports, analytics |
