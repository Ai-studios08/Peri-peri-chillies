# Asset Sources & Approval Manifest

Migration 003 registered ten draft illustrations. Migration 004 corrects their metadata and maps placements to controlled URLs. Identical inputs now live under `media/legacy/` outside the static web root. These previously committed files have no verified generator or reference rights. Never store new private originals in Git. Run `npm run media:prepare` against the persistent media volume before serving. See [replacement briefs](photography.json).

| Repository file | Placement | Source / Provenance | Status | Replace Before Public Launch? |
|---|---|---|---|---|
| `public/brand/perii-chillies-logo.svg` | Header & cream surfaces | Vectorized from owner signage photo provided by user | Recreated from photo (awaiting master confirmation) | Confirm with owner |
| `public/brand/perii-chillies-logo-light.svg` | Charcoal footer & dark surfaces | Vectorized from owner signage photo provided by user | Recreated from photo (awaiting master confirmation) | Confirm with owner |
| `media/legacy/hero-cafe-spread.webp` | Draft hero | Generated visual per `IMAGE-GENERATION-BRIEFS.md` | Draft (unapproved) | Yes (replace with real cafe dish photo) |
| `media/legacy/menu-wrap.webp` | Draft menu asset | Generated visual per `IMAGE-GENERATION-BRIEFS.md` | Draft (unapproved) | Yes |
| `media/legacy/menu-pasta.webp` | Draft menu asset | Generated visual per `IMAGE-GENERATION-BRIEFS.md` | Draft (unapproved) | Yes |
| `media/legacy/menu-fries.webp` | Draft menu asset | Generated visual per `IMAGE-GENERATION-BRIEFS.md` | Draft (unapproved) | Yes |
| `media/legacy/menu-iced-coffee.webp` | Draft menu asset | Generated visual per `IMAGE-GENERATION-BRIEFS.md` | Draft (unapproved) | Yes |
| `media/legacy/menu-cappuccino.webp` | Draft menu asset | Generated visual per `IMAGE-GENERATION-BRIEFS.md` | Draft (unapproved) | Yes |
| `media/legacy/menu-paneer.webp` | Draft menu asset | Generated visual per `IMAGE-GENERATION-BRIEFS.md` | Draft (unapproved) | Yes |
| `media/legacy/menu-sandwich.webp` | Draft menu asset | Generated visual per `IMAGE-GENERATION-BRIEFS.md` | Draft (unapproved) | Yes |
| `media/legacy/lifestyle-hangout.webp` | Draft lifestyle asset | Generated visual per `IMAGE-GENERATION-BRIEFS.md` | Draft (unapproved) | Yes (replace with permitted venue/guest photos) |
| `media/legacy/celebration-table.webp` | Draft celebration asset | Generated visual per `IMAGE-GENERATION-BRIEFS.md` | Draft (unapproved) | Yes |
