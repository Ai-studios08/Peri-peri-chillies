# Recovery Checkpoint — Perii Chillies (Ashiyana)

Updated after completing recovery, implementation, security fixes, and full local verification. Contains no secrets or credentials.

## Status Summary
- **Database & migrations:** VERIFIED — `001_initial_schema.sql`, `002_add_rate_limits_and_indexes.sql`, `db/migrate.mjs` (+ `.d.mts`), `db/seed.mjs` (+ `.d.mts`), `scripts/provision-admin.mjs`, `lib/db.ts`. Clean migrations, idempotent seed, `v1 -> v2` upgrade test, and idempotent admin provisioning verified.
- **Auth & RBAC core:** VERIFIED — `lib/auth/{crypto,permissions,redirect,csrf,rate-limit,mailbox,session,api-guard,page-guard}.ts`, `/api/auth/*`, `/api/account/{profile,password}`, `/api/reservations/*`, `/api/admin/*`. Critical Next.js App Router parallel-render RSC leak discovered and fixed by enforcing `requireAdminPageSession()` before DB reads in all 8 `/admin/**/page.tsx` routes. Added `X-Robots-Tag: noindex, nofollow` to `/api/:path*`.
- **Client/Server boundary:** VERIFIED — Extracted `RESERVATION_STATUSES` and `ALLOWED_LOCAL_IMAGES` into `lib/constants.ts` and converted repository imports in client components to `import type`.
- **Customer auth, portal & live settings UI:** VERIFIED — `/login`, `/register`, `/forgot-password`, `/reset-password`, `/account` (profile edit, change password, booking list & cancel), live `cafe_settings` propagated to customer pages (`app/page.tsx`, `/menu`, `MenuExplorer`, booking forms, footer, banners).
- **Admin UI (all 8 routes):** VERIFIED — `/admin`, `/admin/reservations`, `/admin/menu`, `/admin/gallery`, `/admin/faqs`, `/admin/settings`, `/admin/users`, `/admin/audit-logs`, native `<dialog>` `AdminModal` with inline `modalError` feedback, `ConfirmDialog`, responsive `.admin-table` cards.
- **Automated tests & build:** VERIFIED — `npm run typecheck` (exit 0), `npm run lint` (exit 0), `npm test` (3 files, 23/23 passed), `npm run build` (exit 0, 28/28 pages generated).
- **Live HTTP RBAC & SSR matrix:** VERIFIED — 14/14 checks passed against `http://localhost:3134` (including all 8 admin routes checked for zero RSC leak as customer and all 8 admin SSR pages returning HTTP 200 as admin). Synthetic test records and dev mailbox cleaned up.
- **Responsive Browser QA:** VERIFIED — `320px–1920px` checked; fixed `1024x768` sticky header wrapping (`headerHeight: 74.59px`, `scrolledX: 0`) and `320x640` `/account` email overflow (`scrolledX: 0`), 0 JS console errors, 0 React hydration warnings. Note: `prefers-reduced-motion` emulation is unsupported in the built-in browser sandbox.

## Remaining Prerequisites (External / Pre-Production)
- Connect real SMTP/transactional email provider for password resets (`LOCAL_MAILBOX_ENABLED=false` in prod).
- Resolve `npm audit --omit=dev` advisories (`next@15.5.29`/`postcss`, `sharp`) as an explicit breaking-upgrade pass.
- Complete owner sign-off checklist (`docs/OWNER-CHECKLIST.md`) and initialize Git version control.
