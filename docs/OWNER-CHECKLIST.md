# Owner Confirmation & Pre-Launch Checklist

Verify and obtain explicit owner approval on every item below before setting `publicLaunchApproved: true` and configuring `NEXT_PUBLIC_SITE_URL` in production:

- [ ] **Hosting & Storage Confirmation**: Confirm production runs on a single Node.js 22+ host with persistent local disk (and off-host SQLite backups). If deploying to serverless, ephemeral disk, or multi-instance infrastructure, migrate storage to managed PostgreSQL first.
- [ ] **Official Logo**: Confirm the vector logo recreated from the Ashiyana signage photo (`public/brand/perii-chillies-logo.svg`) or supply original master SVG/AI/PNG files (`officialLogoApproved: true`).
- [ ] **Phone & WhatsApp**: Confirm `+91 89350 93569` is active for calls and WhatsApp reservations (`phoneConfirmedByOwner: true`, `whatsappConfirmed: true`), or update `whatsappNumber` in Admin Settings.
- [ ] **Physical Table Inventory & Combinations**: Enter verified dining tables, seat counts, areas (indoor / open-air), and permitted table combinations in `/admin/tables`, reconcile any future legacy `confirmed` reservations with actual tables, then enable `inventoryEnabled` in Admin Settings.
- [ ] **Weekly Hours, Closures & Booking Policy**: Confirm daily hours, holiday/private-event closures, last arrival slot, dining duration, turnover buffer, min notice, horizon, online party cap, and cancellation cutoff in `/admin/settings` and `/admin/tables`.
- [ ] **Official Menu & Dine-In Prices**: Fill `docs/menu-template.csv` with verified dishes, descriptions, whole-INR dine-in prices, veg/non-veg status, and allergen notes; preview and import via `/admin/menu`, link approved photos, and publish explicitly (`menuApproved: true`).
- [ ] **Authentic Cafe & Food Photos**: Upload real daylight/evening venue photos (exterior inside Food Park Ashiyana, seating, signage) and real dish/drink photos via the Media Library (`/admin/gallery` / `/admin/menu`), verify rights/alt text, and approve them (`venuePhotosApproved: true`). Draft generated visuals stay unpublished on public routes.
- [ ] **Transactional Email (SMTP)**: Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `EMAIL_FROM`, disable `LOCAL_MAILBOX_ENABLED`, and schedule `npm run outbox:process` for password resets and booking notifications.
- [ ] **Instagram & Google Listing**: Confirm `@periichilliescafe` profile, bio, current Google rating/review count, and whether any verbatim reviews have reviewer permission (no unverified ratings/reviews are shown by default).
- [ ] **Celebrations & Seating Rules**: Confirm open-air seating wording, maximum online party size, celebration instant-confirmation policy (off by default), and special-arrangement guidance.
- [ ] **Legal & Domain**: Approve `app/privacy/page.tsx`, `app/reservation-terms/page.tsx`, and supply the official public domain (`publicDomain` / `NEXT_PUBLIC_SITE_URL`) before allowing search indexing.
- [ ] **Operating coverage** Assign named staff for review hours, handover, late arrivals, cancellations and no-shows. Record the fallback contact privately. Use the [shift runbook](RECOVERY-CHECKPOINT.md).
- [ ] **Retention and backup** Approve a retention period, deletion contact, protected off-host backup location, schedule, restore owner and last successful drill. Keep permissions and signed content outside Git.
- [ ] **Dependency review** Run both npm audits against the release lockfile and verify on the target runtime.
