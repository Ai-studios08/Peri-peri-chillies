# Repository Audit — Perii Chillies (Ashiyana, Lucknow)

**Audit date:** 2026-12-19  
**Mode:** Baseline audit prior to Auth, RBAC, Admin & UI upgrade  
**Workspace:** `c:\Users\anujs\OneDrive\Desktop\all-sellings\cafe` (not a git repository)

## 1. Stack Summary

| Layer | Detected |
| --- | --- |
| Framework | Next.js `15.5.29` (App Router), React `19.0.0`, TypeScript `5.8.3` (`strict: true`) |
| Styling | Tailwind CSS `4.1.6` (`@tailwindcss/postcss`), `lucide-react` `0.511.0` |
| Runtime | Node.js `v22.15.1` (`node:sqlite` `DatabaseSync` built-in), npm `10.9.2` |
| Testing | Vitest `3.2.7` (`tests/booking.test.ts`, `tests/seo.test.ts`) |
| Data / Auth | None previously (static TS modules in `config/` & `data/`; client-only WhatsApp forms) |
| Env files | None present (no `.env*`, no `.gitignore`) |
| Deploy target | Self-hosted Node / Vercel compatible (`outputFileTracingRoot` set) |

## 2. Baseline Quality Gate Results

| Gate | Command | Result |
| --- | --- | --- |
| `node:sqlite` availability | `require('node:sqlite')` | PASS (`DatabaseSync`, `StatementSync`, `constants`; emits `ExperimentalWarning`) |
| Type check | `npm run typecheck` (`tsc --noEmit`) | PASS (exit `0`) |
| Lint | `npm run lint` (`eslint .`) | PASS (exit `0`) |
| Unit tests | `npm test` (`vitest run`) | PASS (`2` files, `13/13` tests) |
| Dependency audit | `npm audit --omit=dev` | FAIL — `3` advisories (`next` -> `postcss <=8.5.22`, `sharp <=0.35.5-rc.1`; fixes require breaking major upgrades `next@16.5.3` / `sharp@0.35.6`) |

## 3. Route & Data Inventory (Pre-Upgrade)

- **Public static routes:** `/`, `/about`, `/menu`, `/gallery`, `/celebrations`, `/contact`, `/privacy`, `/reservation-terms`
- **Public dynamic route:** `/reservation` (reads `?occasion=` via `searchParams`)
- **Metadata/error routes:** `/icon.svg`, `/robots.txt`, `/sitemap.xml`, `not-found.tsx`
- **Server mutations / API routes / DB / Auth:** None existed. All reservation and celebration requests stayed strictly in browser state.
- **Third-party integrations:** WhatsApp (`wa.me` handoff links, client-constructed only), Google Maps iframe embed & directions link, Instagram profile link.

## 4. Prioritized Findings

### P0 — Blocks production launch
1. **No authentication, session management, or RBAC** (`app/`, `lib/` — Effort: L): No server-side identity, customer account tracking, or admin protection exists.
2. **No persistent database or migrations** (`data/`, `config/business.ts` — Effort: L): Menu items, gallery photos, FAQs, cafe settings, and reservation/celebration requests cannot be stored, reviewed, or edited at runtime.

### P1 — Correctness & security
3. **Dependency advisories (`npm audit --omit=dev`)** (`package.json`, `package-lock.json` — Effort: L): `postcss` (nested under `next@15.5.29`) and `sharp` report high/moderate advisories; moving to `next@16.5.3` / `sharp@0.35.6` is a breaking major upgrade and should be scheduled as an explicit upgrade task rather than forced blindly inside this change.
4. **Missing `.gitignore` & `.env.example`** (root — Effort: S): Once local SQLite database files, `.env.local`, and local dev mailbox logs exist, missing ignore rules risk committing secrets or local PII.
5. **No server-side reservation persistence or ownership boundary** (`components/booking/ReservationForm.tsx`, `CelebrationForm.tsx` — Effort: M): Submitting a booking creates no server record, reference code, or status lifecycle (`pending`/`confirmed`/`declined`/`cancelled`/`completed`).

### P2 — Quality, maintainability & UX
6. **Admin operational workflows absent** (`app/admin/` — Effort: L): Cafe owner has no interface to approve menu items/prices, manage gallery photos, edit FAQs, update WhatsApp/hours flags, process reservations, manage users/roles, or review audit logs.
7. **No account lifecycle or customer booking history** (`app/login`, `app/register`, `app/account` — Effort: M): Returning customers cannot track or cancel their submitted requests.
8. **Missing admin & auth UI motion polish / table responsiveness** (`app/globals.css`, `components/` — Effort: S): Dense admin workflows need mobile card views + accessible desktop tables with restrained reduced-motion-safe transitions.
9. **Missing `docs/PROJECT_CONTEXT.md`** (`docs/` — Effort: S): Added alongside this audit.
10. **Non-git workspace** (root — Effort: S): `git status` fails (`not a git repository`); diffs and history are not tracked in git.

## 5. Planned Upgrade Decisions

- **Persistence:** Built-in Node.js `node:sqlite` (`DatabaseSync`) with WAL mode, `PRAGMA foreign_keys = ON`, versioned SQL migrations (`db/migrations/`), and transactional idempotent seeding (`db/seed.mjs`). Zero external DB daemon required locally.
- **Auth & Sessions:** Custom framework-native server auth using `node:crypto` `scrypt` password hashing (per-user 16-byte random salt, `timingSafeEqual`), opaque 256-bit `HttpOnly` session tokens stored hashed (`SHA-256`) in SQLite, **immediate (0 ms)** revocation on role change / disable / password reset / logout, Origin/CSRF checks on all mutations, SQLite-backed rate limiting, and local file mailbox capture for password resets (zero token leaks in HTTP responses).
- **Roles:** `guest`, `customer`, `admin` (minimal set matching actual cafe workflows; no speculative staff roles).
- **Sign-up policy:** Self-service registration creates `customer` accounts only. Guest reservations stay supported without mandatory login. Admin accounts are provisioned explicitly via `npm run admin:provision` using environment variables only.
