# Recovery Checkpoint — Perii Chillies (Ashiyana)

Sanitized maintenance checkpoint on branch `feat/live-reservation-service` (no secrets, credentials, or guest PII).

## Architecture Snapshot
- **Database & migrations:** `001_initial_schema.sql`, `002_add_rate_limits_and_indexes.sql`, `003_live_reservation_service.sql` (forward schema upgrade preserving users, reservations, menu, gallery, FAQs, settings, and audit logs; removes demo flags; adds tables, combinations, service hours, exceptions, versioned policies, allocations, events, idempotency keys, guest access tokens, notification outbox, media assets/placements, and `site_content`).
- **Bootstrap & backup:** Implicit sample seeding removed from `lib/db.ts`. Explicit commands: `npm run db:migrate`, `npm run db:bootstrap`, `npm run db:backup`, `npm run db:restore`, `npm run outbox:process`, `npm run admin:provision`.
- **Dual booking channels:** Explicit **Book online** and **Book via WhatsApp** flows on `/reservation` & `/celebrations`, sharing `lib/booking/service.ts` with atomic `BEGIN IMMEDIATE` allocation, optimistic `version` locking, scoped idempotency, revocable SHA-256 guest receipt cookie (`/reservations/receipt`), and reference codes (`PCT`/`PCC`) on both table and celebration WhatsApp messages.
- **Roles & console:** `guest`, `customer`, `staff` (least-privilege booking diary, tables, closures), and `admin` (full access including notifications outbox, menu CSV import, controlled media library, settings/policies, users, audit logs).
- **Repo hygiene:** `proposal/` files removed from the Git index (kept locally & archived privately outside repo) and added to `.gitignore`. Workstation paths removed from `docs/AUDIT.md`.

## Verification Status
- `npm run typecheck` — PASS (exit 0)
- `npm run lint` — PASS (exit 0)
- `npm test` — PASS (4 suites, 29/29 tests including `tests/reservation-engine.test.ts` and `v1 -> v3` migration)
- `npm run db:backup` / `npm run db:restore` — PASS (`integrity_check: ok`, `fkIssuesCount: 0`, SHA-256 manifest matched, row counts matched)
- Live `.data/perii-chillies.sqlite` migration `003` + repeated `db:migrate` / `db:bootstrap` — PASS (`fkIssues: 0`, all legacy rows preserved, launch flags kept conservative `0`)
- `npm run build` — PASS (29/29 routes generated cleanly)
- Live HTTP release-gate suite (isolated QA DB, `localhost:3135`) — PASS (8/8 groups: unpublished SEO/headers, identity setup, Gates 1–6 including concurrent `[201, 409]`, idempotency replay/conflict, failed reschedule preservation, cancel releasing inventory + blocking stale staff confirm, `outbox sent=4`, `staff` RBAC/RSC isolation, `sharp` WebP upload + draft `404` -> approved `200` + referenced delete `409`, CSV preview)
- Responsive Browser QA (`localhost:3135`) — PASS (12/12 viewport checks across `320`, `390`, `768`, `1024`, `1440`; `0` console errors, `0` hydration warnings, `0` broken images, guest receipt persisted across full reload; `prefers-reduced-motion` emulation unavailable in browser sandbox)
- Secret/path scan (173 tracked + new files) — PASS (`0` findings)
- `npm audit --omit=dev` — 3 pre-existing advisories (`next` moderate, `postcss` high, `sharp` high; breaking major upgrades deferred)
- Full `npm audit` — 8 advisories (same 3 prod + dev-only `vitest`/`tinypool`/`@vitest/mocker`/`cross-spawn`/`minimatch`)
