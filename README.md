# Perii Chillies – Ashiyana (Live Reservation Service & Web App)

Multi-page Next.js 15 (App Router, TypeScript, Tailwind CSS) web application for **Perii Chillies – Ashiyana**, Lucknow, featuring a public café site, a dual-channel **Book online** + **Book via WhatsApp** table and celebration reservation engine backed by PostgreSQL on Amplify or SQLite on a local host, durable guest receipts, customer accounts, least-privilege `staff` booking diary, and a full `admin` console.

> **Publication state:** Private pre-launch checkout (`publicLaunchApproved: false`, `noindex` until owner sign-off and validated `NEXT_PUBLIC_SITE_URL`). Demo mode flags and sample startup content have been completely removed.

## Hosting

For AWS use the [Amplify Gen 3 deployment guide](docs/AMPLIFY.md). SQLite commands below apply only to local development and single-host installations.

## Routes

### Public & Discovery
- `/` — Homepage (editorial hero, highlights, published menu preview, vibe, occasions, published gallery preview, conversion CTAs, JSON-LD when launch-approved)
- `/about` — About & Our Vibe
- `/menu` — Searchable & filterable dine-in digital menu (published rows; clear empty-state fallback with booking/call links until menu items are published)
- `/gallery` — Published gallery with native `<dialog>` lightbox & Instagram link
- `/celebrations` — Group celebration occasions, **Enquire online** / **Enquire via WhatsApp** choice & deep links into `/reservation?occasion=...`
- `/reservation` — IST-aware **Book online** (instant atomic confirmation when inventory is active, otherwise pending request) & **Book via WhatsApp** (chat-only or saved pending `PCT` request)
- `/contact` — Live IST `Open Now / Closed` status, lazy-loaded Google Maps embed, directions, weekly hours & FAQs
- `/privacy`, `/reservation-terms`, `404` (`app/not-found.tsx`)

### Guest Receipt, Auth & Customer Portal (`noindex, nofollow`, `no-store`)
- `/reservations/receipt` — Durable guest receipt backed by a revocable, expiring SHA-256 `HttpOnly` capability cookie (`pc_guest_receipt`; reference + phone alone never grants access)
- `/login`, `/register`, `/forgot-password`, `/reset-password`
- `/account` — Profile edit, password change, own booking history, reschedule & cancellation

### Staff & Admin Console (strict server-side RBAC in layouts, pages, and APIs)
- `/admin` — Overview & operational setup reminders (audit log & failed email metrics restricted to `admin`)
- `/admin/reservations` — IST service-day diary, pagination, filters, reference lookup, manual phone/WhatsApp/walk-in entry, table assignment, atomic reschedule, status transitions, separate customer-visible vs internal notes, and event history (`staff`, `admin`)
- `/admin/tables` — Physical tables, permitted combinations, date closures & time blocks with affected-guest warning (`staff`, `admin`)
- `/admin/notifications` — Durable email outbox status, failures & safe retry (`admin`)
- `/admin/menu` — Menu CRUD, RFC-4180 CSV preview/import (`docs/menu-template.csv`), media picker & explicit publish (`admin`)
- `/admin/gallery` — Controlled media upload (`sharp` EXIF stripping, private originals outside `public/`), approval & ref-count deletion protection (`admin`)
- `/admin/faqs`, `/admin/settings` (weekly hours, booking policy versions, contact flags, `site_content`), `/admin/users` (`customer | staff | admin`, last-admin guard, immediate session revocation), `/admin/audit-logs` (`admin`)

### Saving settings and editing tables

- **Save All Settings & Policies** sends a single `PUT /api/admin/settings` with `settings`, `policy`, `serviceHours` and `content`. The four sections and their audit entries commit together. If validation fails, correct the form and save again. The separate settings, policies and content `PATCH` endpoints remain available. Omitted policy flags keep their previous values. Only changed policy values create a new version.
- If a table or combination edit would leave a booked party without enough seats, the API returns `409 affected_bookings`. Review those reservations in the diary and reassign the guests before retrying. This also protects pending requests that hold seats.
- Publish menu items individually. The menu approval checkbox records the owner's sign-off. To offer a PDF, deploy an approved file such as `public/menus/dine-in.pdf`, enter `/menus/dine-in.pdf` under Settings and verify the link on `/menu`. Clearing the field removes the link. The settings form only saves the path.

## Local Setup, Backup & Daily Operations

Requires **Node.js 22+** (tested on `v22.15.1` with built-in `node:sqlite`).

1. **Install dependencies:** `npm ci`
2. **Environment:** Copy `.env.example` to `.env.local` (gitignored). Both Next.js and CLI scripts load `.env.local` and resolve `DATABASE_PATH`. Variable names:
   - `DATABASE_PATH`, `SESSION_TTL_HOURS`, `COOKIE_SECURE`, `ALLOWED_ORIGINS`, `NEXT_PUBLIC_SITE_URL`, `MEDIA_ORIGINALS_DIR`
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_SECURE`, `SMTP_STARTTLS`, `EMAIL_FROM`
   - `LOCAL_MAILBOX_ENABLED`, `LOCAL_MAILBOX_PATH`, `LOCAL_MAILBOX_ALLOW_LOCAL_BUILD` (local QA only)
   - `OUTBOX_WORKER_URL`, `OUTBOX_WORKER_SECRET`
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`, `ADMIN_ROLE` (`admin` or `staff`, CLI-only)
3. **Migrate & bootstrap database:**
   ```bash
   npm run db:migrate
   npm run db:bootstrap
   npm run media:prepare
   ```
   (`db:bootstrap` creates default hours, policy v1, settings, and `site_content` defaults only — zero sample menu items, gallery photos, FAQs, or tables.)
4. **Provision local `admin` or `staff` account:**
   ```powershell
   $env:ADMIN_EMAIL = 'admin@example.local'
   $env:ADMIN_PASSWORD = '<strong-10+-char-password>'
   $env:ADMIN_NAME = 'Cafe Owner'
   $env:ADMIN_ROLE = 'admin'   # or 'staff'
   npm run admin:provision
   ```
5. **Backup & restore verification:**
   ```bash
   npm run db:backup   # writes timestamped snapshot under .data/backups/ via VACUUM INTO
   npm run db:restore  # verifies integrity_check & foreign_key_check into a target path
   ```
6. **Notification outbox worker:**
   ```bash
   npm run outbox:process
   ```
7. **Verify & run:**
   ```bash
   npm run typecheck
   npm run lint
   npm test
   npm run build
   npm run start
   ```

## Daily Staff Procedure
1. Open `/admin/reservations` and review **Today (IST)** plus **Pending Requests**.
2. Before creating a phone or walk-in entry, search by reference (`PCT-...` / `PCC-...`), name, or phone so existing WhatsApp/online enquiries are never duplicated.
3. Confirm or decline pending requests (`pending` enquiries hold no table inventory by default). When confirming with inventory enabled, the engine verifies physical table availability inside the same transaction.
4. Keep operator-only notes in **Internal note**; only **Customer-visible note** appears in `/account`, `/reservations/receipt`, and guest emails.
5. Check `/admin/tables` before closing a date or disabling a table so affected confirmed guests are contacted and resolved explicitly.

## Release Prerequisites
- Confirm hosting architecture: single Node host with persistent local disk keeps SQLite + off-host backups; Amplify uses managed PostgreSQL and private S3.
- Complete every item in `docs/OWNER-CHECKLIST.md` before enabling `inventoryEnabled`, `whatsappConfirmed`, or `publicLaunchApproved`.
- Configure live SMTP credentials (`LOCAL_MAILBOX_ENABLED=false`) and schedule `npm run outbox:process`.
- Run both npm audits. Read [shift procedures and rollout](docs/RECOVERY-CHECKPOINT.md), the [owner checklist](docs/OWNER-CHECKLIST.md) and the [shot list](docs/photography.json). Back up private media separately from SQLite. Ship the non-public legacy inputs with the preparation job.
