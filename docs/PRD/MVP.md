# SatuRT MVP PRD

Dec 24, 2026 · @Alfan Ghinan R

## Summary

SatuRT is a web app (PWA) for managing the monthly dues and cash of one RT (neighborhood unit). The MVP is done when one RT can bill, receive, verify and report dues without a manual ledger book.

Problems to solve (assumptions, to be confirmed with the RT officers):

- Dues are still collected and recorded by hand.
- Residents have difficulty checking payment status and how the cash is used.
- Transfer proofs get lost in chat.

| Role | Device | Main needs |
| --- | --- | --- |
| Resident | Phone | See bills, pay, see the cash ledger |
| Admin (RT officer, also a resident) | Laptop and phone | Manage residents, verify payments, record cash |

## Scope

The MVP uses static QRIS and manual bank transfer, both verified by an admin. Residents can pay by QRIS without waiting for payment gateway registration.

| In the MVP | After the MVP |
| --- | --- |
| House and resident data | Dynamic QRIS with automatic verification (Phase 2) |
| Phone number and PIN login | Fingerprint or face login via passkey (Phase 2) |
| Monthly bills and arrears list, including old arrears | Reminder notifications (Phase 2) |
| Static QRIS or transfer, proof upload, verification | Shared CCTV (Phase 3) |
| Cash payments and paying several months at once | Multiple RTs in one system |
| Cash ledger, opening balance, income and expenses | Cover letters, complaints, announcements |
| Digital receipts (PDF) |  |

## Features

| Code | Feature | Role | Acceptance criteria |
| --- | --- | --- | --- |
| F1 | Login | All | Phone number and 6-digit PIN. The initial PIN must be changed at first login. The account locks for 15 minutes after 5 wrong attempts. |
| F2 | Houses and residents | Admin | Add, edit, deactivate residents. A house can have several residents. The dues fee is the same for all houses and can be changed by an admin. Admins can reset PINs. |
| F3 | Bills | All | Issued automatically on the 1st of each month, one per house per month, no duplicates. Old arrears can be entered. |
| F4 | Pay | Resident | Pick one or more months, the system calculates the total, upload a JPG or PNG proof of at most 5 MB. |
| F5 | Verification | Admin | Approve or reject. A rejection needs a reason and the resident can upload again. |
| F6 | Cash | Admin | Pick house and months, marked paid at once, the recorder is stored. |
| F7 | Cash ledger | All view, admin writes | Opening balance, income, expenses with category and attachment, filter by month. |
| F8 | Arrears | All | Residents see their own house. Admins see all houses. |
| F9 | Receipts | All | PDF with a unique number, issued after a valid payment. |

### Manual payment flow

1. The resident picks months; the oldest arrear is preselected.
2. The resident pays by QRIS or to the RT bank account, then uploads the proof.
3. The bill status becomes pending verification.
4. An admin approves or rejects.
5. On approval the bill is paid, cash increases and the receipt is issued in one database transaction.

### Business rules

- The default due date is the 10th and admins can change it. A bill unpaid after that date is overdue.
- A bill can have only one payment that is pending or approved.
- Cash entries cannot be deleted or edited. Corrections use a reversal entry with a reason.
- The dues fee is the same for every house.
- Every admin account can verify payments.
- Changing the fee does not change bills already issued.
- Residents can pay at most 12 months ahead; the amount is locked when paid.
- Residents cannot see another house's bills or arrears, nor other residents' transfer proofs or phone numbers.
- Exception: dues income in the cash ledger shows the house number and period, visible to all residents. Transfer proofs are not shown.

## UI and PWA

Residents always get a mobile layout; admins get a responsive dashboard. Both can be installed like apps. The interface language is Indonesian; menu names below are the UI labels.

| Aspect | Resident app | Admin dashboard |
| --- | --- | --- |
| Desktop screen | Stays mobile, max 430 px wide, centered | Dashboard with a fixed sidebar on the left |
| Phone screen | Full width | Sidebar hidden, opened from the left by a menu button |
| Navigation | Bottom menu: Beranda, Tagihan, Kas, Akun | Sidebar menu: Ringkasan, Warga, Tagihan, Verifikasi, Kas, Pengaturan |
| Data tables | Shown as lists | Become lists on phones, no horizontal scrolling |

### PWA criteria

- Manifest, icons, app name and standalone mode.
- Installable on Android (Chrome) and iPhone (Safari, Add to Home Screen).
- Install instructions for users who have not installed it.
- An offline notice page. Payment and verification require a connection.
- Personal and cash data are not stored in the service worker cache.
- Users are told when a new version is available.

## Data and technology

One Turborepo monorepo with one Next.js application and a PostgreSQL database. It is deployed as one Vercel project.

| Part | Contents |
| --- | --- |
| apps/web `/` | Resident pages, mobile-only (max 430 px wide, also in desktop browsers) |
| apps/web `/admin` | Responsive admin dashboard, sidebar on the left |
| apps/web `/api` | API route handlers, supabase-js, PostgreSQL (Supabase) |
| packages/shared | Types and validation schemas |
| File storage | S3-compatible object storage, accessed by temporary URL |

| Table | Main columns |
| --- | --- |
| houses | block, number, active flag |
| settings | dues fee, due day |
| users | house\_id, name, phone, PIN hash, role |
| bills | house\_id, period, amount, due date, status |
| payments | house\_id, method, total, proof, status, verifier |
| payment\_bills | payment\_id, bill\_id |
| ledger\_entries | type, category, amount, date, payment\_id, reversal\_of, creator |
| receipts | number, payment\_id |
| audit\_logs | actor, action, entity, time |

### Security and quality

- PINs are stored as Argon2 hashes; sessions use httpOnly cookies.
- Access rights are checked in the API, not only in the UI.
- Every admin action is written to the audit log.
- Amounts are stored as whole rupiah integers.
- The database is backed up daily.
- Text is easy to read and buttons are large enough for elderly residents.

## MVP is done when

- [ ] All F1 to F9 criteria pass testing.
- [ ] The balance in the app matches the real cash balance after a one-month trial.
- [ ] Residents can upload payment proof without help from an admin.
- [ ] No resident can open another resident's personal data.
- [ ] The app can be installed on Android and iPhone.
- [ ] The resident app stays mobile-shaped in a desktop browser.
- [ ] Every admin function works from a phone.

## Decisions

| Question | Decision |
| --- | --- |
| Same dues for all houses or different? | The same for all houses |
| Who can verify? | Every admin account |
| Which day is the due date? | The 10th, changeable |
| Can residents see other houses' bills? | No |
