# SatuRT MVP Plan (approved)

Source of truth: `docs/PRD/MVP.md`. Quoted Indonesian strings are UI copy.

## 1. Stages

| Stage | Result | Checks before reporting |
| --- | --- | --- |
| 2 | git, Turborepo + npm workspaces monorepo, TS strict, Supabase SQL migration, supabase-js, sample data | lint, typecheck, migration and seed run |
| 3 | Tokens and components in `packages/ui`: Button, Input, PinInput, Money, StatusBadge, List, Sheet, Drawer, Dialog, Toast, Skeleton, Empty, Error, Offline | screenshots at 360/430/1440 |
| 4 | F1: login, change initial PIN, account lock, role and house guards | access control tests |
| 5 | F2 | tests, screenshots |
| 6 | F3, F8, cron | billing tests (idempotent, Jakarta month boundary) |
| 7 | F4, F5, F6 | payment tests (double click, concurrent approval) |
| 8 | F7, F9 | cash ledger and receipt tests |
| 9 | PWA, e2e (Playwright), deploy, backup, README | e2e, install test on phones (manual, by the owner) |

### Technical decisions

- **One application** (changed 2026-12-29, before the first deploy): the resident app, the admin app and the NestJS API were merged into `apps/web`. One RT does not need three deployments. Pages and API share one origin, so the httpOnly session cookie is first-party. API routes are Next.js route handlers, private unless built with `publicRoute`; a test calls every route without a session and as a resident.
- **Rate limits** are stored in the database because Vercel functions do not share memory.
- **RLS** is enabled with no policies for `anon` and `authenticated`. The API uses the secret key, which bypasses RLS, so per-house restrictions are enforced and tested in the API.
- **Cron** `5 17 * * *` UTC (00:05 Jakarta) creates the current month's bill for active houses that do not have one.
- **Append-only ledger** is enforced by a database trigger that rejects UPDATE and DELETE.
- **Receipt PDFs** are generated on request from receipt data, not stored as files.
- Database access uses `supabase-js`, not Prisma (decided after stage 2). Multi-step operations (approval, cash, reversal, rate limit counting) are SQL functions called through `rpc`.
- Migrations are SQL files in `supabase/migrations/`.

## 2. Database schema

```
settings          id=1, rt_name, fee_amount int, due_day int(1..28), bank_name,
                  bank_account, bank_holder, qris_path, updated_at
houses            id, block, number, is_active            UNIQUE(block, number)
users             id, house_id?, name, phone UNIQUE, pin_hash, role(RESIDENT|ADMIN),
                  is_active, must_change_pin, failed_attempts, locked_until, session_version
bills             id, house_id, period date, amount int, due_date date,
                  status(UNPAID|PENDING|PAID)             UNIQUE(house_id, period)
payments          id, house_id, method(QRIS|TRANSFER|CASH), total int, proof_path?,
                  status(PENDING|APPROVED|REJECTED|VOIDED), reject_reason?,
                  created_by, verified_by?, verified_at?, idempotency_key UNIQUE
payment_bills     id, payment_id, bill_id?, period, amount, active bool
                  UNIQUE(bill_id) WHERE active
ledger_entries    id, type(OPENING|INCOME|EXPENSE), category, description, amount int,
                  date, payment_id? UNIQUE, house_id?, attachment_path?,
                  reversal_of? UNIQUE, reason?, idempotency_key? UNIQUE, created_by
receipts          id, number UNIQUE, payment_id UNIQUE, issued_at, voided_at?
receipt_counters  period, last_number
audit_logs        id, actor_id, action, entity, entity_id, data jsonb, created_at
rate_limits       key, window_start, count
```

- Overdue is not a stored status. It is derived: `UNPAID` and today (Jakarta) is past `due_date`.
- Approval: one transaction, starting with `UPDATE ... WHERE status='PENDING'`. A second click changes nothing.
- Paying in advance creates the future bill when the proof is submitted, locking the amount. If rejected, that future bill is deleted and the history stays in `payment_bills`.

## 3. Design tokens

| Token | Value | Contrast |
| --- | --- | --- |
| bg / surface | `#F1F6F4` / `#FFFFFF` | |
| text / muted | `#17231F` / `#4B5B57` | dark on light |
| line / control | `#D9E6E2` / `#718680` | control is the input border |
| field / sky | `#EEF3F2` / `#D3E7E3` | input fill, illustration sky |
| primary / pressed | `#1F5E55` / `#164740` | white text |
| paid ("Lunas") | `#1B6B3A` on `#E6F2EA` | 5.7 |
| pending ("Menunggu") | `#7F4C00` on `#FBF0D9` | 6.3 |
| overdue ("Menunggak") | `#A8261B` on `#FBE9E7` | 6.1 |

- Font: Plus Jakarta Sans. Sizes 16 / 18 / 20 / 24 / 32. Weights 400, 600, 700. Rupiah uses `tabular-nums`.
- Spacing: 4, 8, 12, 16, 24, 32, 48.
- Radius: 14 (inputs), 20 (sheet, dialog, panel), 28 (cards over the illustration), full for buttons and badges.
- Illustration: one original neighbourhood scene (`packages/ui/src/scenery.tsx`) on the sign-in screens, the
  resident home and the admin overview. Working pages stay plain. Changed on 2026-12-29 on the owner's request.
- Shadow: only for layers above the page (sheet, drawer, dialog, toast).
- Duration: press 100ms, page 200ms, sheet and drawer 250ms, total amount 250ms, ease-out.
- Touch targets: at least 44px, primary button 52px.
- A bill not yet due shows neutral text "Belum dibayar", with no status color.

## 4. Wireframes

Labels inside the wireframes are UI copy.

### Resident: home

```
RT 05 · Blok A No. 12
------------------------------
Harus dibayar
Rp150.000                      (sample)
2 bulan · 1 menunggak
[          Bayar iuran          ]
------------------------------
November 2026        Menunggak
Desember 2026    Belum dibayar
------------------------------
Saldo kas RT         Rp...   >
------------------------------
Beranda   Tagihan   Kas   Akun
```

### Resident: pay

```
< Bayar iuran
[x] November 2026     Rp...
[x] Desember 2026     Rp...
[ ] Januari 2027      Rp...
------------------------------
Total                 Rp...
( QRIS )  ( Transfer )
[QRIS image / account number, Salin]
[ Pilih foto bukti ]  preview, progress
[          Kirim bukti          ]
```

The oldest month is preselected. Months are chosen in order, with no gaps.

### Resident: bills, cash, account

```
Tagihan: list by year, status with text, "Lihat kuitansi", rejection reason + "Unggah ulang"
Kas:     balance | month picker | in, out | entries (A-12, Iuran Nov 2026)
Akun:    name, house, change PIN, install app, log out
```

### Admin: overview (desktop)

```
+------------+-----------------------------------------------+
| Ringkasan  | Menunggu verifikasi (3)                       |
| Warga      | A-12  2 bulan  Rp...   [Periksa]              |
| Tagihan    | B-03  1 bulan  Rp...   [Periksa]              |
| Verifikasi |-----------------------------------------------|
| Kas        | Saldo kas  Rp...        [Catat pengeluaran]   |
| Pengaturan |-----------------------------------------------|
| Keluar     | Menunggak: 7 rumah, Rp...              [Lihat]|
+------------+-----------------------------------------------+
```

The admin screens were redesigned on 2026-12-29: a dark green menu on the left; an overview with the verification
queue, this month's collection and a house map by block; a dues book (houses by months) under Tagihan; and a
queue beside the proof photo under Verifikasi. The cash balance joins the overview with the cash ledger.

### Admin: other pages

```
Verifikasi: queue | detail: proof photo, months, total, [Tolak] [Setujui]
Warga:      search, houses, occupants, add/edit, reset PIN
Tagihan:    month/status filter, [Catat tunai], [Tambah tagihan]
Kas:        balance, month filter, list, [Catat pemasukan] [Catat pengeluaran], reverse entry
```

On phones the menu button at the top left opens a drawer from the left, and tables become lists.

## 5. Decisions from review

1. A "Pengaturan" menu is added to the admin app for fee, due day, bank account and QRIS.
2. Reversing a dues income entry voids the payment, returns the bills to unpaid and marks the receipt void.
3. For old arrears the admin enters the amount, prefilled with the current fee. One entry can cover several houses.
   An extra charge (the fee went up after billing) is a separate bill of kind `EXTRA` for the same month.
4. The owner creates `.env*` files; session permissions block the agent from doing so.
5. The owner adds the GitHub Actions workflow files from content the agent provides.
6. The owner has a Supabase project. No local Docker database is needed for their setup.

### Assumptions (apply unless corrected)

- A house added mid-month is billed for the current month. Inactive houses are not billed.
- Changing the due day does not change bills already issued.
- All residents can open expense attachments (JPG, PNG or PDF, max 5 MB).
- There is a single opening balance entry, corrected with a reversal entry.
- A reversal entry has the same type as the original and a negative amount, dated the day it is made.
- Receipt numbers look like `RCP-202612-0001` and restart each month. A voided receipt stays readable, marked as cancelled. Every receipt prints a QR code to the public page `/verify/{payment id}`, which shows the stored number, date, house, months, total and whether it is cancelled, without names.
- Admins may delete an unpaid bill of a past month (approved 2026-12-29). The deletion is kept in the audit log. Admins read the audit log of their own RT on the Aktivitas page (`/admin/activity`); it is read only.

## 6. Multi-RT (approved 2026-12-29)

The owner chose to serve many RTs from one deployment. Nothing below is built yet. `docs/PRD/MVP.md` is updated
as the stages land.

### Model

- New table `rts` (id, name, active flag). Each RT has its own settings, bank account and QRIS.
- `rt_id` on settings, houses, users, ledger entries, payments, receipt counters and audit logs.
  House numbers and receipt numbers are unique per RT. A phone number stays unique across the service.
- Roles: `SUPERADMIN` (the service owner, belongs to no RT), `ADMIN`, `RESIDENT`.
- An admin has a position: `CHAIR` ("Ketua RT"), `SECRETARY` ("Sekretaris"), `TREASURER` ("Bendahara"),
  `OFFICER` ("Pengurus").

### Access

- The RT always comes from the session, never from the request. SQL functions also reject a target of another RT.
- Upload paths are prefixed with the RT, and a path of another RT is refused.
- The superadmin registers an RT together with its first admin, can switch an RT off and can reset an admin PIN.
  The superadmin sees no bills, payments or cash of an RT.
- The RT name leaves the public sign-in screen: before sign-in the RT is unknown.

### Decisions (approved by the owner)

- Only the `CHAIR` of an RT appoints or removes its admins. Every admin can still verify payments.
  Positions of the first RT's existing admins are set by the superadmin.
- Only the superadmin registers an RT. There is no self sign-up.
- One phone number belongs to one RT.

Rules added in stage 10, enforced in the database:

- An RT has at most one `CHAIR`. Naming another one hands the office over; the former chair becomes `OFFICER`.
- Resetting another admin's PIN also needs the chair, because it hands over the account.
- Admin writes take the RT from the acting admin. `payable_months` and `cash_month` require it as an argument.

The superadmin can delete a switched off RT after typing its name. This removes all of its data and cannot be undone.

### Stages

| Stage | Result | Checks before reporting |
| --- | --- | --- |
| 10 (done) | Migration: RTs, `rt_id`, rewritten SQL functions; existing data becomes the first RT | SQL tests with two RTs |
| 11 (done) | API scoped by RT | a test tries every route against another RT's data |
| 12 (done) | Superadmin screens, positions, first superadmin script | e2e, screenshots |

The live app and database are changed together at the end, after a backup. Applying the migration alone would
break the running app.
The superadmin has routes under `/api/superadmin` only; every RT data route refuses that role.
The upgrade steps for the live installation are in `docs/DEPLOY.md`.

## 7. CCTV of public areas (requested 2026-12-31)

Admins list cameras (name, serial number, optional verification code) on `/admin/cctv`; residents of that RT watch them on `/cctv`. Video goes from EZVIZ to the browser through their web player, so nothing is stored here. Playback stops after three minutes, and pauses while the page is hidden, to spare the shared bandwidth. Each RT connects its own EZVIZ developer account on the same page; the secret is stored encrypted and never sent back. The access token that viewers receive opens every camera of that account, so it should hold public area cameras only.

Proof of concept (2026-12-31): instead of an EZVIZ serial number a camera may be an https `.m3u8` or YouTube link, stored in the same `serial` column. Anyone holding such a link can watch it outside the app. If this is kept, give the source its own column.
