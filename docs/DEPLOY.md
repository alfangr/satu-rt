# Deployment, going live and backups

These steps have not been run against real Vercel or GitHub accounts yet. Check each one as you go.

## 1. Use a clean database for real data

A trial database holds sample accounts with a known PIN, and cash entries can never be deleted.
Do not turn it into the real one.

1. Create a new Supabase project and run every file in `supabase/migrations/` in order.
2. Put its URL and secret key in `apps/web/.env` for this one step.
3. Create the superadmin, the owner of the service. The command prints a random initial PIN once.
   The phone number must not be used by any RT account.

   ```sh
   NAME="Full name" PHONE=081234567890 npm run superadmin:create -w @satu-rt/web
   ```

4. Sign in at `/admin`, change the PIN, then choose "Tambah RT" to register an RT with its chair.
5. The chair signs in and fills in the settings, the houses, the residents, the opening cash balance
   and any old arrears.

Do not run the seed on this database.

## Upgrading a single RT installation to multi-RT

The existing data becomes the first RT. The previous application stops working once the migration
is applied, so do these in one sitting:

1. Back up the database (section 5).
2. Run `supabase/migrations/20261230000000_multi_rt.sql` in the SQL Editor.
3. Deploy the matching application.
4. Create the superadmin (command in section 1, step 3).
5. Sign in as the superadmin and give the chair of the first RT the position "Ketua RT". Until then
   nobody in that RT can add or remove admins.

Everyone stays signed in, and files uploaded earlier remain readable.

### Later database changes

Run a new migration in the SQL Editor first, then deploy. `20261231000000_admin_own_house.sql` adds the "Rumah saya" card on the settings page. `20270101000000_extra_dues.sql` adds extra dues and bills for many houses at once; deploy right after running it. `20270102000000_import_residents.sql` adds the Excel import of residents. `20270103000000_delete_rt.sql` lets the superadmin delete a switched off RT. `20270104000000_bills_many_months.sql` lets admins add bills for several months at once; the bill form cannot save until it has run. `20270105000000_cameras.sql` adds the CCTV pages.

### CCTV

Live video comes from the EZVIZ developer platform. Each RT connects its own developer account on `/admin/cctv`, so no EZVIZ environment variable is needed. `20270106000000_ezviz_accounts.sql` adds the table. The AppSecret is stored encrypted with a key derived from `SESSION_SECRET`: the local and live app must use the same value if they share a database, and after changing it every RT enters its keys again. The player's video decoder is copied from the `ezuikit-js` package into `public/ezuikit_static` before `dev` and `build`, because the default download from China can take many minutes.

## 2. Push to a private GitHub repository

The repository holds no secrets, but keep it private: the backups are stored with it.

## 3. Vercel, one project

| Setting | Value |
| --- | --- |
| Root Directory | `apps/web`, keep "include files outside the root directory" on |
| Framework | Next.js |
| Build Command | `cd ../.. && npx turbo run build --filter=@satu-rt/web` |
| Environment variables | `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SESSION_SECRET`, `CRON_SECRET` |

- Use new values for `SESSION_SECRET` and `CRON_SECRET`, not the ones from your computer.
- Never prefix these variables with `NEXT_PUBLIC_`: that would send them to the browser.
- Choose a function region close to the database.

### Check after the first deploy

1. `<address>/api/health` answers `{"status":"ok"}`.
2. Sign in at `/admin`, then as a resident at `/`; upload a proof from a phone and approve it.
   Signing in also proves that the password library (`argon2`) works on Vercel.
3. In the project, Settings, Cron Jobs: run `/api/cron/bills` once. It runs daily at 00:05 Jakarta time
   (on the free plan, sometime within that hour) and creates nothing twice.
4. Open a receipt and an expense attachment.

## 4. Install on phones

The app can be added to the home screen. Each sign-in screen shows how, under "Cara memasang di HP".
It is one installed app: admins open the dashboard from "Akun", then "Buka dashboard pengurus".
Check one Android phone (Chrome) and one iPhone (Safari).

## 5. Daily backup

1. Copy `docs/backup.workflow.yml` to `.github/workflows/backup.yml` and commit it.
2. In the GitHub repository, add two Actions secrets:
   - `SUPABASE_DB_URL`: in Supabase, "Connect", the **Session pooler** connection string with the database
     password filled in. The direct connection does not work from GitHub.
   - `BACKUP_PASSPHRASE`: a long random passphrase. Keep a copy outside GitHub: without it no backup can be opened.
3. Run the workflow once by hand and download the artifact to check it.

Backups are kept 30 days. They cover the database only, **not** the uploaded proofs, expense attachments
and QRIS image in Supabase Storage.

### Restore

Into a new, empty Supabase project, without running the migrations first:

```sh
gpg -d backup.sql.gz.gpg | gunzip | psql "<session pooler connection string of the new project>"
```

`ERROR: schema "public" already exists` is expected. Then create the private buckets `proofs`, `assets`
and `attachments` with the SQL at the top of the payments and cash migrations.
