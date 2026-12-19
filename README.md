# Perii Chillies – Ashiyana (Full-Stack Website & Admin Console)

Multi-page Next.js 15 (App Router, TypeScript, Tailwind CSS) web app for **Perii Chillies – Ashiyana**, Lucknow, featuring a public marketing & menu site, IST-aware WhatsApp reservation requests backed by SQLite, customer authentication & booking tracking, and a role-protected Admin Console (`demoMode: true`, `noindex` until owner launch approval).

## Routes Included

### Public & Discovery
- `/` — Homepage (editorial split hero, highlights, live DB menu preview, vibe preview, occasions, review themes, gallery preview, final conversion CTA, `CafeOrCoffeeShop` JSON-LD)
- `/about` — About & Our Vibe
- `/menu` — Searchable & filterable dine-in digital menu (live SQLite data)
- `/gallery` — Categorized photo gallery with native `<dialog>` lightbox & Instagram feature
- `/celebrations` — Group celebration occasions, enquiry steps, DB-persisted WhatsApp celebration form & deep links into `/reservation?occasion=...`
- `/reservation` — IST-aware DB-persisted WhatsApp table reservation request system with `+91` validation, reference codes, copy fallback & call fallback
- `/contact` — Live IST `Open Now / Closed` badge, lazy-loaded Google Maps embed, directions, hours table & DB-managed FAQs
- `/privacy` — Draft privacy notice
- `/reservation-terms` — Draft reservation terms
- `404` (`app/not-found.tsx`) — Branded error page

### Authentication & Customer Portal (`noindex, nofollow`, `no-store`)
- `/login` — Sign in with safe `next` redirect validation
- `/register` — Self-service customer registration (always assigns `customer` role)
- `/forgot-password` — Enumeration-safe password reset request (local mailbox capture in dev; zero token leaks in HTTP responses)
- `/reset-password` — Single-use 30-minute reset flow (revokes prior sessions)
- `/account` — Profile editing, password change (revokes other active sessions), own booking history & cancellation confirmation dialog

### Admin Console (`role === 'admin'`, enforced in `layout.tsx`, every `page.tsx`, and every `/api/admin/**` route)
- `/admin` — Live SQLite KPI overview, pending requests & recent audit activity
- `/admin/reservations` — Search/filter reservations & update statuses/customer-visible notes
- `/admin/menu` — Full CRUD for menu items, ₹ pricing, owner-approval flags & homepage featuring
- `/admin/gallery` — Full CRUD for gallery items, captions, approval badges & homepage featuring
- `/admin/faqs` — Full CRUD & publish toggles for `/contact` FAQs
- `/admin/settings` — Opening hours, slot rules, phone/WhatsApp flags, taglines & demo mode controls
- `/admin/users` — Role & active/disabled management with immediate session revocation and self-lockout / last-admin protection
- `/admin/audit-logs` — Read-only chronological security & administrative audit log

## Local Setup & Commands

Requires **Node.js 22+** (tested on Node `v22.15.1` with built-in `node:sqlite`).

1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Configure environment variables**
   Copy `.env.example` to `.env.local` (gitignored) and adjust values as needed. Variable names used:
   - `DATABASE_PATH` (default `.data/perii-chillies.sqlite`)
   - `SESSION_TTL_HOURS` (default `24`)
   - `COOKIE_SECURE` (`false` only for plain `http://localhost`; keep `true`/unset on HTTPS)
   - `ALLOWED_ORIGINS` (comma-separated allowed mutation origins for CSRF Origin guard)
   - `LOCAL_MAILBOX_ENABLED` (`true` for local password-reset capture; `false`/unset otherwise)
   - `LOCAL_MAILBOX_PATH` (default `.data/dev-mailbox.jsonl`)
   - `NEXT_PUBLIC_SITE_URL` (leave unset in private demo mode)
3. **Run migrations and idempotent baseline seed**
   ```bash
   npm run db:migrate
   npm run db:seed
   ```
4. **Provision a local admin account** (credentials via shell env only; never commit)
   ```powershell
   # PowerShell
   $env:ADMIN_EMAIL = 'admin@example.local'
   $env:ADMIN_PASSWORD = '<strong-10+-char-password>'
   $env:ADMIN_NAME = 'Cafe Admin'
   npm run admin:provision
   ```
5. **Run verification checks & server**
   ```bash
   npm run typecheck   # tsc --noEmit
   npm run lint        # ESLint
   npm test            # Vitest unit & integration tests (3 suites, 23 tests)
   npm run build       # Production build
   npm run start       # Serve production build (or npx next start -p 3134)
   npm run dev         # Development server (http://localhost:3000)
   ```

## Launch Prerequisites

- Keep `demoMode: true`, `menuApproved: false`, `venuePhotosApproved: false`, and `whatsappConfirmed: false` until the owner completes `docs/OWNER-CHECKLIST.md`.
- Connect a live transactional email provider before turning off `LOCAL_MAILBOX_ENABLED` in production.
- Schedule the breaking major upgrades reported by `npm audit --omit=dev` (`next` / nested `postcss`, and `sharp`) before public deployment.
- Note that `node:sqlite` emits an `ExperimentalWarning` on Node 22.x.
