# Project Context

Read before every task and keep current as architecture changes.

## Overview
- **Purpose:** Full-stack neighborhood cafe web app and live dual-channel reservation service for **Perii Chillies – Ashiyana** (Lucknow, India). Supports direct **Book online** (instant atomic confirmation when table inventory is configured, or pending review otherwise) and optional **Book via WhatsApp** (`PCT`/`PCC` reference codes), unified in one staff/admin booking diary with customer accounts, durable guest receipts, notifications outbox, menu CSV import, and a controlled media library.
- **Audience / users:** Guests (unauthenticated visitors + revocable expiring receipt capability cookie), signed-in Customers (tracking/rescheduling/cancelling own bookings), Staff operators (least-privilege diary, tables, and schedule management), and Admins (full settings, policies, menu, gallery, media, FAQs, site content, notifications outbox, users/roles, and audit logs).
- **Deployment target:** Single-host Node.js 22+ server with persistent local disk (`node:sqlite` WAL + `BEGIN IMMEDIATE`) and off-host SQLite backups. **Release prerequisite:** confirm hosting model; serverless/ephemeral/multi-instance hosting requires migrating to managed PostgreSQL. Public launch remains gated behind `publicLaunchApproved: true` and a validated `NEXT_PUBLIC_SITE_URL`.

## Stack
- **Language / framework:** Next.js `15.5.31` (App Router), React `19.3.1`, TypeScript `5.9.3` (`strict: true`)
- **Styling / UI:** Tailwind CSS `4.3.5`, `lucide-react` `0.511.0`, `Bricolage Grotesque` / `DM Sans` / `Cormorant Garamond` via `next/font/google`
- **Data / backend / media:** Built-in `node:sqlite` (`DatabaseSync`, WAL, `foreign_keys = ON`, `busy_timeout = 5000`, `BEGIN IMMEDIATE`), forward SQL migrations `001`–`004`, `sharp` `0.35.6` (runtime EXIF stripping, resize, AVIF and WebP derivatives into private `.data/media-originals/`), dependency-free SMTP mailer + gated local mailbox
- **Auth & security:** `node:crypto` `scrypt` password hashing, opaque SHA-256 server sessions (`pc_session`), SHA-256 revocable expiring guest receipt capability cookie (`pc_guest_receipt`), strict RBAC (`guest`, `customer`, `staff`, `admin`), CSRF Origin validation, SQLite rate limiting, optimistic `version` locking, scoped idempotency keys
- **Package manager / Node:** `npm 10.9.2`, `Node.js v22.15.1`

## Commands
| Task | Command |
| --- | --- |
| install | `npm ci` |
| migrate DB | `npm run db:migrate` |
| bootstrap baseline config | `npm run db:bootstrap` (no sample menu/gallery/table rows) |
| prepare private derivatives after migrating | `npm run media:prepare` |
| backup DB | `npm run db:backup` |
| restore DB (verify/copy) | `npm run db:restore` |
| process email outbox | `npm run outbox:process` |
| provision admin or staff | `npm run admin:provision` (reads `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`, `ADMIN_ROLE=admin\|staff`) |
| dev | `npm run dev` |
| lint | `npm run lint` |
| typecheck | `npm run typecheck` |
| test | `npm test` |
| build | `npm run build` |
| start | `npm run start` |

## Structure
- `app/` — Public routes (`/`, `/about`, `/menu`, `/gallery`, `/celebrations`, `/reservation`, `/contact`, `/privacy`, `/reservation-terms`), guest receipt (`/reservations/receipt`), auth/account (`/login`, `/register`, `/forgot-password`, `/reset-password`, `/account`), staff/admin console (`/admin`, `/admin/reservations`, `/admin/tables`, `/admin/notifications`, `/admin/menu`, `/admin/gallery`, `/admin/faqs`, `/admin/settings`, `/admin/users`, `/admin/audit-logs`), and API route handlers (`/api/**`)
- `lib/booking/` — Shared availability & reservation engine (`service.ts`), table/schedule/policy repository (`inventory.ts`), RFC-4180 menu CSV importer (`csv-import.ts`)
- `lib/auth/` — Crypto, RBAC matrix (`permissions.ts`), sessions, guest receipt capability cookies (`guest-access.ts`), CSRF, rate limiting, page/API guards, redirects
- `lib/notifications/` — SMTP + gated local-mailbox transport (`mailer.ts`), durable `notification_outbox` processor (`outbox.ts`)
- `lib/media/storage.ts` — Controlled media uploads, EXIF stripping, derivatives, reference-count deletion guard
- `db/` — Migrations `001_initial_schema.sql`, `002_add_rate_limits_and_indexes.sql`, `003_live_reservation_service.sql`, `004_media_and_diary.sql`, `migrate.mjs`, `seed.mjs` (`bootstrapDatabase`)
- `scripts/` — `provision-admin.mjs`, `backup-db.mjs`, `restore-db.mjs`, `process-outbox.mjs`

## Environment Variables
| Name | Purpose | Scope | Required |
| --- | --- | --- | --- |
| `DATABASE_PATH` | SQLite file path (default `.data/perii-chillies.sqlite`) | Server | Optional |
| `SESSION_TTL_HOURS` | Absolute session lifetime in hours (default `24`) | Server | Optional |
| `COOKIE_SECURE` | Set `false` only for plain-HTTP local QA | Server | Optional |
| `ALLOWED_ORIGINS` | Extra CSRF-allowed origins | Server | Optional |
| `NEXT_PUBLIC_SITE_URL` | Validated canonical production origin | Public | Public launch |
| `MEDIA_ORIGINALS_DIR` | Private originals directory outside `public/` | Server | Optional |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `SMTP_SECURE` / `SMTP_STARTTLS` / `EMAIL_FROM` | Outbound transactional email | Server secret/config | Production email |
| `LOCAL_MAILBOX_ENABLED` / `LOCAL_MAILBOX_PATH` / `LOCAL_MAILBOX_ALLOW_LOCAL_BUILD` | Dev/local-build email capture | Server | Local QA only |
| `OUTBOX_WORKER_URL` / `OUTBOX_WORKER_SECRET` | Optional scheduled worker settings | Server secret | Optional |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME` / `ADMIN_ROLE` | CLI provisioning inputs | CLI secret/config | Provisioning |

## Conventions & Known Issues
- Demo mode flags (`demoMode`, `demo_mode`, `allowDemoWhatsappPreview`, `illustrative-demo`, `DemoBanner`, unverified ratings/reviews) are completely removed.
- All public menu/gallery queries filter published/owner-approved rows in SQL before sorting/limiting.
- `node:sqlite` emits an `ExperimentalWarning` on Node 22.x.
- Repeat both npm audits after each lockfile change. Use the [release runbook](RECOVERY-CHECKPOINT.md) and keep rehearsal evidence private.
- `proposal/` is gitignored and archived privately outside the public repository.
