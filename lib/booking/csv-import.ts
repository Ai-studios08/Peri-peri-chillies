import { MENU_CATEGORIES, type DietType, type MenuCategory } from '@/data/menu';

export interface CsvMenuPreviewRow {
  lineNumber: number;
  id: string;
  name: string;
  category: MenuCategory;
  description: string;
  priceINR: number | null;
  diet: DietType;
  allergenNotes: string | null;
  photoFilename: string;
  ownerApproved: boolean;
  error: string | null;
}

const REQUIRED_HEADERS = [
  'id',
  'item_name',
  'category',
  'description',
  'dine_in_price_inr',
  'veg_nonveg',
  'allergen_notes',
  'photo_filename',
  'owner_approved',
] as const;

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

/**
 * Validates rows matching docs/menu-template.csv without auto-publishing or inventing prices.
 */
export function parseMenuCsv(csvText: string): {
  ok: true;
  rows: CsvMenuPreviewRow[];
} | {
  ok: false;
  error: string;
} {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return { ok: false, error: 'CSV must contain a header row and at least one menu row.' };
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const missing = REQUIRED_HEADERS.filter((h) => !headers.includes(h));
  if (missing.length > 0) {
    return { ok: false, error: `Missing required CSV column(s): ${missing.join(', ')}` };
  }

  const idx = (key: string) => headers.indexOf(key);
  const seenIds = new Set<string>();
  const rows: CsvMenuPreviewRow[] = [];

  for (let i = 1; i < lines.length; i += 1) {
    const cols = parseCsvLine(lines[i]);
    const id = (cols[idx('id')] || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-');
    const name = (cols[idx('item_name')] || '').trim();
    const rawCat = (cols[idx('category')] || '').trim();
    const description = (cols[idx('description')] || '').trim();
    const rawPrice = (cols[idx('dine_in_price_inr')] || '').trim();
    const rawDiet = (cols[idx('veg_nonveg')] || '').trim().toLowerCase();
    const allergenNotes = (cols[idx('allergen_notes')] || '').trim() || null;
    const photoFilename = (cols[idx('photo_filename')] || '').trim();
    const rawApproved = (cols[idx('owner_approved')] || '').trim().toLowerCase();

    const errors: string[] = [];
    if (!id || id.length < 2) errors.push('Invalid id');
    if (seenIds.has(id)) errors.push('Duplicate id in CSV');
    seenIds.add(id);

    if (name.length < 2 || name.length > 80) errors.push('item_name must be 2–80 chars');
    const matchedCategory = MENU_CATEGORIES.find(
      (cat) => cat.toLowerCase() === rawCat.toLowerCase(),
    );
    if (!matchedCategory) errors.push(`Unsupported category "${rawCat}"`);
    if (description.length < 8 || description.length > 320) {
      errors.push('description must be 8–320 chars');
    }

    let priceINR: number | null = null;
    if (rawPrice !== '') {
      const parsed = Number(rawPrice);
      if (!Number.isSafeInteger(parsed) || parsed < 0 || parsed > 100000) {
        errors.push('dine_in_price_inr must be a whole INR amount (0–100000) or blank');
      } else {
        priceINR = parsed;
      }
    }

    let diet: DietType = 'unconfirmed';
    if (rawDiet === 'veg' || rawDiet === 'vegetarian') diet = 'veg';
    else if (rawDiet === 'non-veg' || rawDiet === 'nonveg') diet = 'non-veg';
    else if (rawDiet !== '' && rawDiet !== 'unconfirmed') {
      errors.push('veg_nonveg must be veg, non-veg, or unconfirmed');
    }

    const ownerApproved = rawApproved === 'true' || rawApproved === 'yes' || rawApproved === '1';
    if (ownerApproved && priceINR === null) {
      errors.push('Approved items require an explicit dine_in_price_inr');
    }

    rows.push({
      lineNumber: i + 1,
      id,
      name,
      category: matchedCategory ?? 'Cafe Bites',
      description,
      priceINR,
      diet,
      allergenNotes,
      photoFilename,
      ownerApproved,
      error: errors.length > 0 ? errors.join('; ') : null,
    });
  }

  return { ok: true, rows };
}
