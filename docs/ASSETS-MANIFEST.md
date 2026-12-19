# Asset Sources & Approval Manifest

Legacy assets under `public/images/*.webp` are seeded into `media_assets` as `draft` by migration `003_live_reservation_service.sql` and are NOT published on public menu or gallery routes until explicitly approved by the owner or replaced with authentic uploaded photographs. New uploads store EXIF-stripped private originals outside `public/` (`.data/media-originals/`) and serve versioned derivatives via `/api/media/[id]`.

| File (`public/...`) | Placement | Source / Provenance | Status | Replace Before Public Launch? |
|---|---|---|---|---|
| `brand/perii-chillies-logo.svg` | Header & cream surfaces | Vectorized from owner signage photo provided by user | Recreated from photo (awaiting master confirmation) | Confirm with owner |
| `brand/perii-chillies-logo-light.svg` | Charcoal footer & dark surfaces | Vectorized from owner signage photo provided by user | Recreated from photo (awaiting master confirmation) | Confirm with owner |
| `images/hero-cafe-spread.webp` | Editorial fallback / draft asset | Generated visual per `IMAGE-GENERATION-BRIEFS.md` | Draft (unapproved) | Yes (replace with real cafe dish photo) |
| `images/menu-wrap.webp` | Draft menu asset | Generated visual per `IMAGE-GENERATION-BRIEFS.md` | Draft (unapproved) | Yes |
| `images/menu-pasta.webp` | Draft menu asset | Generated visual per `IMAGE-GENERATION-BRIEFS.md` | Draft (unapproved) | Yes |
| `images/menu-fries.webp` | Draft menu asset | Generated visual per `IMAGE-GENERATION-BRIEFS.md` | Draft (unapproved) | Yes |
| `images/menu-iced-coffee.webp` | Draft menu asset | Generated visual per `IMAGE-GENERATION-BRIEFS.md` | Draft (unapproved) | Yes |
| `images/menu-cappuccino.webp` | Draft menu asset | Generated visual per `IMAGE-GENERATION-BRIEFS.md` | Draft (unapproved) | Yes |
| `images/menu-paneer.webp` | Draft menu asset | Generated visual per `IMAGE-GENERATION-BRIEFS.md` | Draft (unapproved) | Yes |
| `images/menu-sandwich.webp` | Draft menu asset | Generated visual per `IMAGE-GENERATION-BRIEFS.md` | Draft (unapproved) | Yes |
| `images/lifestyle-hangout.webp` | Draft lifestyle asset | Generated visual per `IMAGE-GENERATION-BRIEFS.md` | Draft (unapproved) | Yes (replace with permitted venue/guest photos) |
| `images/celebration-table.webp` | Draft celebration asset | Generated visual per `IMAGE-GENERATION-BRIEFS.md` | Draft (unapproved) | Yes |
