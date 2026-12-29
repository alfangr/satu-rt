# SatuRT

Dues and cash book for RTs (neighborhood units). Each RT sees only its own data. The interface is in Indonesian.

- **Residents** (`/`, phone first): see bills, pay by QRIS or transfer with a proof photo, read the cash book, open receipts.
- **Superadmin** (`/admin/rts`): register RTs and their admins. Sees no resident or money data.
- **Admins** (`/admin`): verify payments, record cash, keep the cash book, manage houses and residents.

It is one Next.js application in `apps/web`. Pages and API (`/api`) are deployed together.

Product rules are in [docs/PRD/MVP.md](docs/PRD/MVP.md), design and decisions in [docs/PLAN.md](docs/PLAN.md),
deployment and backups in [docs/DEPLOY.md](docs/DEPLOY.md).

## Run it locally

You need Node 22 or newer and a Supabase project.

1. `npm install`
2. In the Supabase SQL Editor, run every file in `supabase/migrations/` in file name order.
3. Create `apps/web/.env`:

   | Variable | Value |
   | --- | --- |
   | `SUPABASE_URL` | Project URL |
   | `SUPABASE_SECRET_KEY` | Secret key (`sb_secret_...`). Never put it in a frontend or in git. |
   | `SESSION_SECRET` | 32 or more random characters, for example from `openssl rand -base64 48` |
   | `CRON_SECRET` | 16 or more random characters, without spaces |

4. Trial data (made up, PIN `123456`): `ALLOW_REMOTE_SEED=true npm run db:seed -w @satu-rt/web`
5. `npm run dev`, then open http://localhost:3000 (residents) or http://localhost:3000/admin (admins).

Residents and admins share one sign-in per browser. Use a private window to try a second account.

## Commands

| Command | What it does |
| --- | --- |
| `npm run lint` / `typecheck` / `build` | Static checks and production build |
| `npm test` | Unit tests |
| `npm run test:db` | SQL money rules on a throwaway PostgreSQL. Needs Docker. |
| `npm run test:e2e` | Browser tests on a throwaway stack. Needs Docker and `npx playwright install chromium`. Run `npm run build` afterwards. |

## Rules that are easy to break

- Never edit a migration that has been applied. Add a new one.
- The cash book is append-only. Mistakes are corrected with a reversal entry.
- Multi-step writes are SQL functions, so they happen completely or not at all.
