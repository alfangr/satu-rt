# SatuRT agent guide

Dues and cash ledger app for one RT (neighborhood unit).

Read `docs/PRD/MVP.md` (source of truth) and `docs/PLAN.md` before changing anything.

## Language rule

- **English:** all code (identifiers, file and folder names, routes, comments, test names, developer-facing errors and logs), database schema and stored values (enums, categories, seed data, system-generated text), commit messages, and every Markdown file, including everything in `docs/`.
- **Indonesian:** only UI text shown to end users (labels, buttons, validation messages, empty and error states, receipt PDF content). Keep it short and plain. No em dashes.
- Store codes in the database and translate to Indonesian in the UI. For example, store category `DUES` and display "Iuran".
- Text typed by users (names, expense descriptions, rejection reasons) is stored as entered.

## Layout

- `apps/web`: the only application (Next.js, one Vercel project)
  - `src/app/(resident)`: resident pages at `/`, mobile-only (max 430px)
  - `src/app/admin`: admin dashboard at `/admin`, sidebar on the left
  - `src/app/api`: API route handlers
  - `src/server`: business logic, the only code that uses the Supabase secret key
- `packages/shared`: types and Zod schemas
- `packages/ui`: design tokens and shared components
- `supabase/migrations`: SQL migrations, applied through the Supabase SQL Editor

## Commands

Use npm only (npm workspaces). `npm run build`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:db` (SQL rules, needs Docker), `npm run test:e2e` (browser tests, needs Docker)

## Rules

- Amounts are integer rupiah. Billing periods and due dates use Asia/Jakarta.
- The cash ledger is append-only; correct with reversal entries. The only exception is the superadmin deleting a whole RT.
- Build API routes with `userRoute` or `adminRoute` from `src/server/route.ts`; `publicRoute` only with a reason.
- Check access in the API. Residents read private data of their own house only.
- The RT comes from the session (`user.rtId`), never from the request. Filter every query on RT data by it, and add a case to `e2e/isolation.spec.ts` for each new route.
- Multi-step writes are SQL functions called through `rpc`.
- Never commit secrets. Do not edit an already applied migration; add a new one.
- Work one stage at a time: lint, typecheck, test, report, then wait for approval.
