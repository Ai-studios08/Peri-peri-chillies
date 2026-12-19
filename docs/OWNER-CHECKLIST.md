# Owner Confirmation & Pre-Launch Checklist

Verify and obtain explicit owner approval on every item below before flipping `demoMode: false` and `publicLaunchApproved: true` in `config/business.ts`:

- [ ] **Official Logo**: Confirm the vector logo recreated from the Ashiyana signage photo (`public/brand/perii-chillies-logo.svg`) or supply original master SVG/AI/PNG files (`officialLogoApproved: true`).
- [ ] **Phone & WhatsApp**: Confirm `+91 89350 93569` is active for calls and WhatsApp reservations (`phoneConfirmedByOwner: true`, `whatsappConfirmed: true`), or update `whatsappNumber`.
- [ ] **Opening Hours & Last Arrival**: Confirm daily `9:00 AM – 11:00 PM` hours and preferred last table request arrival slot (currently `22:30` demo default).
- [ ] **Official Menu & Dine-In Prices**: Fill `docs/menu-template.csv` with verified dishes, descriptions, INR prices, veg/non-veg status and optional menu PDF (`menuApproved: true`).
- [ ] **Authentic Cafe & Food Photos**: Supply real daylight/evening venue photos (exterior inside Food Park Ashiyana, seating, signage) and real dish/drink photos with permission (`venuePhotosApproved: true`). Replace all illustrative demo visuals tracked in `docs/ASSETS-MANIFEST.md`.
- [ ] **Instagram & Google Listing**: Confirm `@periichilliescafe` profile, bio, current Google rating/review count and whether any verbatim reviews have reviewer permission.
- [ ] **Celebrations & Seating Rules**: Confirm open-air seating wording, group sizes and any celebration booking policies.
- [ ] **Legal & Domain**: Approve `app/privacy/page.tsx`, `app/reservation-terms/page.tsx`, and provide the official public domain (`publicDomain`) before removing `noindex`.
