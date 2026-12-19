# Project Context

Read before every task and keep current as architecture changes.

## Overview
- **Purpose:** Full-stack neighborhood cafe web app for **Perii Chillies – Ashiyana** (Lucknow, India) with public discovery pages, WhatsApp-assisted table & celebration reservations, customer accounts, and a protected role-based admin panel.
- **Audience / users:** Guests (unauthenticated visitors), signed-in Customers (tracking/cancelling own requests), and Admins (managing reservations, menu, gallery, FAQs, cafe settings/approval flags, users/roles, and audit logs).
- **Deployment target:** Node.js 22+ server (local preview / self-hosted Node). Public launch remains gated behind `demo_mode`, `public_launch_approved`, and a validated `publicDomain`.

## Stack
- **Language / framework:** Next.js `15.5.29` (App Router), React `19.0.0`, TypeScript `5.8.3` (`strict: true`)
- **Styling / UI:** Tailwind CSS `4.1.6`, `lucide-react` `0.511.0`, `Bricolage Grotesque` / `DM Sans` / `Cormorant Garamond` via `next/font/google`
- **Data / backend / auth:** Built-in `node:sqlite` (`DatabaseSync`, WAL, foreign keys), versioned SQL migrations (`db/migrations/`), `node:crypto` `scrypt` password hashing, opaque `SHA-256`-hashed server sessions (`pc_session`), server-side RBAC + CSRF Origin validation + SQLite rate limits
- **Package manager / Node:** `npm 10.9.2`, `Node.js v22.15.1`

## Commands
| Task | Command |
| --- | --- |
| install | `npm install` |
| migrate DB | `npm run db:migrate` |
| seed initial content | `npm run db:seed` |
| provision admin | `npm run admin:provision` (reads `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` from env) |
| dev | `npm run dev` |
| lint | `npm run lint` |
| typecheck | `npm run typecheck` |
| test | `npm test` |
| build | `npm run build` |
| start | `npm run start` |
| verify (all gates) | `npm run typecheck && npm run lint && npm test && npm run build` (PowerShell: chain with `; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }`) |

## Structure
- `app/` — App Router public pages, auth pages (`/login`, `/register`, `/forgot-password`, `/reset-password`), customer portal (`/account`), protected admin panel (`/admin/**`), and API route handlers (`/api/**`)
- `components/` — Reusable UI (`brand/`, `layout/`, `booking/`, `menu/`, `gallery/`, `contact/`, `sections/`, `auth/`, `account/`, `admin/`)
- `config/business.ts` — Static immutable business identity, coordinates, maps URLs, and default seed values
- `db/` — Versioned SQL migrations (`db/migrations/`), `migrate.mjs` (+ `.d.mts`), `seed.mjs` (+ `.d.mts`)
- `scripts/` — `provision-admin.mjs` for explicit local admin creation/rotation
- `lib/` — DB singleton, client-safe `constants.ts`, auth/crypto/session/CSRF/RBAC/rate-limit/mailbox/page-guard utilities, repositories, validation, SEO, WhatsApp formatting, IST date/time helpers
- `tests/` — Vitest unit & integration tests (IST dates, validation, WhatsApp, SEO, auth/RBAC/ownership/migrations/admin CRUD)
- `docs/` — `AUDIT.md`, `PROJECT_CONTEXT.md`, `RECOVERY-CHECKPOINT.md`, `OWNER-CHECKLIST.md`, `ASSETS-MANIFEST.md`, `menu-template.csv`

## Environment Variables
| Name | Purpose | Public or secret | Required |
| --- | --- | --- | --- |
| `DATABASE_PATH` | SQLite database file path (default `.data/perii-chillies.sqlite`) | Server config | Optional |
| `SESSION_TTL_HOURS` | Absolute session lifetime in hours (default `24`) | Server config | Optional |
| `COOKIE_SECURE` | Set `false` only for plain-HTTP local testing; defaults to `true` in production | Server config | Optional |
| `ALLOWED_ORIGINS` | Comma-separated extra origins allowed by CSRF Origin check | Server config | Optional |
| `LOCAL_MAILBOX_ENABLED` | Set `true` in local dev/testing to capture password-reset emails into `.data/dev-mailbox.jsonl` | Server config | Optional |
| `LOCAL_MAILBOX_PATH` | Override path for local password-reset mailbox file | Server config | Optional |
| `NEXT_PUBLIC_SITE_URL` | Validated canonical production origin (must not be localhost/placeholder) | Public config | For public launch |
| `ADMIN_EMAIL` | Email used by `npm run admin:provision` | CLI secret/config | For provisioning |
| `ADMIN_PASSWORD` | Password used by `npm run admin:provision` (never commit) | CLI secret | For provisioning |
| `ADMIN_NAME` | Display name used by `npm run admin:provision` | CLI config | Optional |

## Conventions
- TypeScript strict mode; no `any`, no empty `catch`, no secrets/PII in logs or client bundles.
- All state-changing API handlers check Origin/CSRF, validate inputs on the server, derive identity/role from live SQLite sessions, default-deny unauthorized calls, and log sensitive admin actions to `audit_logs`.
- All customer-facing dates/times use `Asia/Kolkata` (`IST`).
- Local SQLite runtime files live under `.data/` (gitignored).

## Decisions and Known Issues
- `node:sqlite` emits an experimental warning on Node 22.x but runs natively without C++ build tools.
- `npm audit --omit=dev` flags `postcss` (nested under `next@15.5.29`) and `sharp`; major version upgrades (`next@16.5.3`, `sharp@0.35.6`) are deferred as a separate tracked prerequisite.
- Password recovery captures reset links in `.data/dev-mailbox.jsonl` when `LOCAL_MAILBOX_ENABLED=true`; no live SMTP/email provider is connected.
- Workspace is not initialized as a git repository.
