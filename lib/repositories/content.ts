import { recipe } from '@/lib/media/sizes.mjs';
import crypto from 'node:crypto';
import type { Database } from '@/lib/db';
import { getDb, runInTransaction } from '@/lib/db';
import {
  type DietType,
  type MenuCategory,
  MENU_CATEGORIES,
  type MenuItem,
} from '@/data/menu';
import type { GalleryCategory, GalleryPhoto } from '@/data/gallery';
import type { FaqItem } from '@/data/faqs';
import type { GallerySourceStatus } from '@/lib/constants';
import { isValidTimeFormat } from '@/lib/date-time';

export interface AdminMenuItem extends MenuItem {
  assetId: string | null;
  allergenNotes: string | null;
  isAvailable: boolean;
  sortOrder: number;
  updatedAt: string;
}

export interface AdminGalleryPhoto extends Omit<GalleryPhoto, 'sourceStatus'> {
  assetId: string | null;
  sourceStatus: GallerySourceStatus;
  sortOrder: number;
  updatedAt: string;
}

export interface AdminFaqItem extends FaqItem {
  sortOrder: number;
  isPublished: boolean;
  updatedAt: string;
}

export interface CafeSettingsRecord {
  hoursOpens: string;
  hoursCloses: string;
  hoursDisplay: string;
  lastArrival: string;
  intervalMinutes: number;
  phoneDisplay: string;
  phoneE164: string;
  whatsappNumber: string | null;
  whatsappConfirmed: boolean;
  tagline: string;
  secondaryTagline: string;
  menuApproved: boolean;
  venuePhotosApproved: boolean;
  officialLogoApproved: boolean;
  publicLaunchApproved: boolean;
  menuPdfUrl: string | null;
  inventoryEnabled: boolean;
  updatedAt: string;
}

export interface SiteContentMap {
  hero_eyebrow: string;
  hero_headline: string;
  hero_body: string;
  vibe_heading: string;
  vibe_body: string;
  footer_note: string;
}

export function isSafeAssetPath(src: string): boolean {
  if (/^\/images\/[a-z0-9][a-z0-9._-]*\.(webp|avif|png|jpg|jpeg)$/i.test(src)) {
    return true;
  }
  return /^\/api\/media\/asset-[a-z0-9-]+$/i.test(src);
}

// Only select approved media into public views. Never forward a raw persisted URL.
const publicMedia = `m.id AS media_id, m.width AS media_width, m.height AS media_height,
  m.version AS media_version, m.sha256 AS media_hash, m.alt_text AS media_alt, m.source_kind AS media_kind`;

function publicPhoto(row: Record<string, unknown>) {
  const version = recipe + '-' + row.media_version + '-' + String(row.media_hash).slice(0, 12);
  return {
    src: '/api/media/' + row.media_id + '?v=' + version + '&max=' + row.media_width,
    width: Number(row.media_width), height: Number(row.media_height),
    alt: (row.media_kind === 'illustration' ? 'Illustration of ' : '') + String(row.media_alt),
  };
}

export async function getEditorialPhoto(surface: 'hero' | 'about' | 'celebrations' | 'auth') {
  const row = await getDb().prepare(`
    SELECT ${publicMedia} FROM media_placements p JOIN media_assets m ON m.id=p.asset_id
    WHERE p.surface=? AND m.approval_status='approved' ORDER BY p.sort_order, p.created_at DESC LIMIT 1
  `).get(surface);
  return row ? publicPhoto(row) : null;
}

// -------- MENU ITEMS --------

function mapMenuRow(row: Record<string, unknown>): AdminMenuItem {
  return {
    id: String(row.id),
    name: String(row.name),
    category: row.category as MenuCategory,
    description: String(row.description),
    priceINR: row.price_inr === null ? null : Number(row.price_inr),
    diet: row.diet as DietType,
    image: String(row.image),
    assetId: row.asset_id ? String(row.asset_id) : null,
    alt: String(row.alt),
    featuredOnHome: Number(row.featured_on_home) === 1,
    approved: Number(row.approved) === 1,
    isAvailable: Number(row.is_available) === 1,
    dietaryNote: row.dietary_note ? String(row.dietary_note) : undefined,
    allergenNotes: row.allergen_notes ? String(row.allergen_notes) : null,
    sortOrder: Number(row.sort_order),
    updatedAt: String(row.updated_at),
  };
}

export async function listAllMenuItems(): Promise<AdminMenuItem[]> {
  const db = getDb();
  const rows = await db
    .prepare('SELECT * FROM menu_items ORDER BY sort_order ASC, name ASC')
    .all() as Array<Record<string, unknown>>;
  return rows.map(mapMenuRow);
}

/**
 * Strict published-only query: filters approved=1, price_inr IS NOT NULL, and is_available=1
 * in SQL BEFORE sorting, counting, featuring, or limiting.
 */
export async function listPublicMenuItems(options?: {
  offset?: number;
  featuredOnly?: boolean;
  limit?: number;
}): Promise<AdminMenuItem[]> {
  const db = getDb();
  const conditions = ['i.approved = 1', 'price_inr IS NOT NULL', 'is_available = 1'];
  if (options?.featuredOnly) {
    conditions.push('featured_on_home = 1');
  }
  const limitSql =
    options?.limit && Number.isSafeInteger(options.limit) && options.limit > 0
      ? `LIMIT ${Math.min(options.limit, 501)} OFFSET ${Number.isSafeInteger(options.offset) ? Math.max(0, options.offset ?? 0) : 0}`
      : '';
  const rows = await db
    .prepare(
      `SELECT i.*, ${publicMedia} FROM menu_items i LEFT JOIN media_assets m
       ON m.id=i.asset_id AND m.approval_status='approved'
       WHERE ${conditions.join(' AND ')} ORDER BY i.sort_order, i.name ${limitSql}`,
    )
    .all() as Array<Record<string, unknown>>;
  return rows.map(row => {
    const photo = row.media_id ? publicPhoto(row) : null;
    return mapMenuRow({ ...row, asset_id: row.media_id, image: photo?.src ?? '', alt: photo?.alt ?? '' });
  });
}

export async function getMenuItemById(id: string): Promise<AdminMenuItem | null> {
  const db = getDb();
  const row = await db
    .prepare('SELECT * FROM menu_items WHERE id = ?')
    .get(id) as Record<string, unknown> | undefined;
  return row ? mapMenuRow(row) : null;
}

export interface MenuItemInput {
  id?: string;
  name: string;
  category: MenuCategory;
  description: string;
  priceINR: number | null;
  diet: DietType;
  image: string;
  assetId?: string | null;
  alt: string;
  featuredOnHome: boolean;
  approved: boolean;
  isAvailable: boolean;
  dietaryNote?: string;
  allergenNotes?: string | null;
  sortOrder: number;
}

export async function validateMenuItemInput(
  raw: unknown,
): Promise<{ ok: true; data: MenuItemInput } | { ok: false; error: string }> {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Invalid menu item payload.' };
  }
  const obj = raw as Record<string, unknown>;
  const name = typeof obj.name === 'string' ? obj.name.trim() : '';
  const category = typeof obj.category === 'string' ? obj.category : '';
  const description = typeof obj.description === 'string' ? obj.description.trim() : '';
  const diet = typeof obj.diet === 'string' ? obj.diet : '';
  const image = typeof obj.image === 'string' ? obj.image.trim() : '';
  const assetId =
    typeof obj.assetId === 'string' && obj.assetId.trim() ? obj.assetId.trim() : null;
  const alt = typeof obj.alt === 'string' ? obj.alt.trim() : '';
  const dietaryNote =
    typeof obj.dietaryNote === 'string' ? obj.dietaryNote.trim() : undefined;
  const allergenNotes =
    typeof obj.allergenNotes === 'string' && obj.allergenNotes.trim()
      ? obj.allergenNotes.trim().slice(0, 200)
      : null;

  let priceINR: number | null = null;
  if (obj.priceINR !== null && obj.priceINR !== undefined && obj.priceINR !== '') {
    const parsedPrice = Number(obj.priceINR);
    if (!Number.isSafeInteger(parsedPrice) || parsedPrice < 0 || parsedPrice > 100000) {
      return { ok: false, error: 'Price must be a whole INR amount between 0 and 100000.' };
    }
    priceINR = parsedPrice;
  }

  const sortOrder = Number(obj.sortOrder ?? 100);
  if (!Number.isSafeInteger(sortOrder) || sortOrder < 0 || sortOrder > 9999) {
    return { ok: false, error: 'Sort order must be between 0 and 9999.' };
  }

  if (name.length < 2 || name.length > 80) {
    return { ok: false, error: 'Item name must be 2–80 characters.' };
  }
  if (!MENU_CATEGORIES.includes(category as MenuCategory)) {
    return { ok: false, error: 'Choose a supported menu category.' };
  }
  if (description.length < 8 || description.length > 320) {
    return { ok: false, error: 'Description must be 8–320 characters.' };
  }
  if (diet !== 'veg' && diet !== 'non-veg' && diet !== 'unconfirmed') {
    return { ok: false, error: 'Invalid dietary label.' };
  }
  const media = assetId && await getDb().prepare('SELECT derivative_path FROM media_assets WHERE id=?').get(assetId);
  if ((image || assetId) && (!media || !isSafeAssetPath(image) || media.derivative_path !== image)) {
    return { ok: false, error: 'Select a valid local or approved media library image.' };
  }
  if (image && (alt.length < 5 || alt.length > 200)) {
    return { ok: false, error: 'Alt text must be 5–200 characters.' };
  }
  const approved = Boolean(obj.approved);
  if (approved && priceINR === null) {
    return { ok: false, error: 'Published menu items require a confirmed dine-in price.' };
  }

  return {
    ok: true,
    data: {
      id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : undefined,
      name,
      category: category as MenuCategory,
      description,
      priceINR,
      diet,
      image,
      assetId,
      alt,
      featuredOnHome: Boolean(obj.featuredOnHome),
      approved,
      isAvailable: obj.isAvailable !== false,
      dietaryNote,
      allergenNotes,
      sortOrder,
    },
  };
}

export async function createMenuItem(input: MenuItemInput): Promise<AdminMenuItem> {
  const db = getDb();
  const id = input.id || `item-${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();
  await db.prepare(`
    INSERT INTO menu_items (
      id, name, category, description, price_inr, diet, image, asset_id, alt,
      featured_on_home, approved, is_available, dietary_note, allergen_notes,
      sort_order, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    input.name,
    input.category,
    input.description,
    input.priceINR,
    input.diet,
    input.image,
    input.assetId ?? null,
    input.alt,
    input.featuredOnHome ? 1 : 0,
    input.approved ? 1 : 0,
    input.isAvailable ? 1 : 0,
    input.dietaryNote ?? null,
    input.allergenNotes ?? null,
    input.sortOrder,
    now,
    now,
  );
  return (await getMenuItemById(id))!;
}

export async function upsertMenuItem(input: MenuItemInput & { id: string }): Promise<AdminMenuItem> {
  const existing = await getMenuItemById(input.id);
  if (existing) {
    return (await updateMenuItem(input.id, input))!;
  }
  return await createMenuItem(input);
}

export async function updateMenuItem(id: string, input: MenuItemInput): Promise<AdminMenuItem | null> {
  const db = getDb();
  if (!await getMenuItemById(id)) return null;
  const now = new Date().toISOString();
  await db.prepare(`
    UPDATE menu_items
    SET name = ?, category = ?, description = ?, price_inr = ?, diet = ?,
        image = ?, asset_id = ?, alt = ?, featured_on_home = ?, approved = ?,
        is_available = ?, dietary_note = ?, allergen_notes = ?, sort_order = ?, updated_at = ?
    WHERE id = ?
  `).run(
    input.name,
    input.category,
    input.description,
    input.priceINR,
    input.diet,
    input.image,
    input.assetId ?? null,
    input.alt,
    input.featuredOnHome ? 1 : 0,
    input.approved ? 1 : 0,
    input.isAvailable ? 1 : 0,
    input.dietaryNote ?? null,
    input.allergenNotes ?? null,
    input.sortOrder,
    now,
    id,
  );
  return await getMenuItemById(id);
}

export async function deleteMenuItem(id: string): Promise<boolean> {
  const db = getDb();
  const res = await db.prepare('DELETE FROM menu_items WHERE id = ?').run(id);
  return Number(res.changes) > 0;
}

// -------- GALLERY PHOTOS --------

function mapGalleryRow(row: Record<string, unknown>): AdminGalleryPhoto {
  return {
    id: String(row.id),
    src: String(row.src),
    assetId: row.asset_id ? String(row.asset_id) : null,
    alt: String(row.alt),
    caption: String(row.caption),
    category: row.category as Exclude<GalleryCategory, 'All'>,
    width: Number(row.width),
    height: Number(row.height),
    aspectClass: String(row.aspect_class),
    sourceStatus:
      String(row.source_status) === 'owner-approved' ? 'owner-approved' : 'draft',
    featuredOnHome: Number(row.featured_on_home) === 1,
    sortOrder: Number(row.sort_order),
    updatedAt: String(row.updated_at),
  };
}

export async function listAllGalleryPhotos(): Promise<AdminGalleryPhoto[]> {
  const db = getDb();
  const rows = await db
    .prepare('SELECT * FROM gallery_photos ORDER BY sort_order ASC, id ASC')
    .all() as Array<Record<string, unknown>>;
  return rows.map(mapGalleryRow);
}

/**
 * Strict published-only gallery query: filters owner-approved rows BEFORE sorting/limiting.
 */
export async function listPublicGalleryPhotos(options?: {
  featuredOnly?: boolean;
  limit?: number;
}): Promise<AdminGalleryPhoto[]> {
  const db = getDb();
  const conditions = ["source_status = 'owner-approved'"];
  if (options?.featuredOnly) {
    conditions.push('featured_on_home = 1');
  }
  const limitSql =
    options?.limit && Number.isSafeInteger(options.limit) && options.limit > 0
      ? `LIMIT ${options.limit}`
      : '';
  const rows = await db
    .prepare(
      `SELECT g.*, ${publicMedia} FROM gallery_photos g JOIN media_assets m
       ON m.id=g.asset_id AND m.approval_status='approved'
       WHERE ${conditions.join(' AND ')} ORDER BY g.sort_order, g.id ${limitSql}`,
    )
    .all() as Array<Record<string, unknown>>;
  return rows.map(row => mapGalleryRow({ ...row, ...publicPhoto(row) }));
}

export async function getGalleryPhotoById(id: string): Promise<AdminGalleryPhoto | null> {
  const db = getDb();
  const row = await db
    .prepare('SELECT * FROM gallery_photos WHERE id = ?')
    .get(id) as Record<string, unknown> | undefined;
  return row ? mapGalleryRow(row) : null;
}

export interface GalleryPhotoInput {
  src: string;
  assetId?: string | null;
  alt: string;
  caption: string;
  category: Exclude<GalleryCategory, 'All'>;
  width: number;
  height: number;
  aspectClass: string;
  sourceStatus: GallerySourceStatus;
  featuredOnHome: boolean;
  sortOrder: number;
}

export async function validateGalleryInput(
  raw: unknown,
): Promise<{ ok: true; data: GalleryPhotoInput } | { ok: false; error: string }> {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Invalid gallery payload.' };
  }
  const obj = raw as Record<string, unknown>;
  const src = typeof obj.src === 'string' ? obj.src.trim() : '';
  const assetId =
    typeof obj.assetId === 'string' && obj.assetId.trim() ? obj.assetId.trim() : null;
  const alt = typeof obj.alt === 'string' ? obj.alt.trim() : '';
  const caption = typeof obj.caption === 'string' ? obj.caption.trim() : '';
  const category = typeof obj.category === 'string' ? obj.category : '';
  const sourceStatus = obj.sourceStatus === 'owner-approved' ? 'owner-approved' : 'draft';
  const aspectClass =
    obj.aspectClass === 'aspect-[16/10]' || obj.aspectClass === 'aspect-[3/2]'
      ? obj.aspectClass
      : 'aspect-[4/3]';
  const width = Number(obj.width ?? 1200);
  const height = Number(obj.height ?? 900);
  const sortOrder = Number(obj.sortOrder ?? 100);

  const media = assetId && await getDb().prepare('SELECT * FROM media_assets WHERE id=?').get(assetId);
  if (!media || media.derivative_path !== src || !isSafeAssetPath(src) ||
      (sourceStatus === 'owner-approved' && media.approval_status !== 'approved')) {
    return { ok: false, error: 'Select a valid media asset path.' };
  }
  if (alt.length < 5 || alt.length > 200) {
    return { ok: false, error: 'Alt text must be 5–200 characters.' };
  }
  if (caption.length < 3 || caption.length > 160) {
    return { ok: false, error: 'Caption must be 3–160 characters.' };
  }
  if (category !== 'Food' && category !== 'Coffee & Drinks' && category !== 'Social Moments') {
    return { ok: false, error: 'Choose a valid gallery category.' };
  }
  if (!Number.isSafeInteger(width) || width < 1 || !Number.isSafeInteger(height) || height < 1) {
    return { ok: false, error: 'Width and height must be positive integers.' };
  }
  if (!Number.isSafeInteger(sortOrder) || sortOrder < 0 || sortOrder > 9999) {
    return { ok: false, error: 'Sort order must be 0–9999.' };
  }

  return {
    ok: true,
    data: {
      src,
      assetId,
      alt,
      caption,
      category,
      width: Number(media.width),
      height: Number(media.height),
      aspectClass,
      sourceStatus,
      featuredOnHome: Boolean(obj.featuredOnHome),
      sortOrder,
    },
  };
}

export async function createGalleryPhoto(input: GalleryPhotoInput): Promise<AdminGalleryPhoto> {
  const db = getDb();
  const id = `gal-${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();
  await db.prepare(`
    INSERT INTO gallery_photos (
      id, src, asset_id, alt, caption, category, width, height, aspect_class,
      source_status, featured_on_home, sort_order, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    input.src,
    input.assetId ?? null,
    input.alt,
    input.caption,
    input.category,
    input.width,
    input.height,
    input.aspectClass,
    input.sourceStatus,
    input.featuredOnHome ? 1 : 0,
    input.sortOrder,
    now,
    now,
  );
  return (await getGalleryPhotoById(id))!;
}

export async function updateGalleryPhoto(
  id: string,
  input: GalleryPhotoInput,
): Promise<AdminGalleryPhoto | null> {
  const db = getDb();
  if (!await getGalleryPhotoById(id)) return null;
  const now = new Date().toISOString();
  await db.prepare(`
    UPDATE gallery_photos
    SET src = ?, asset_id = ?, alt = ?, caption = ?, category = ?, width = ?, height = ?,
        aspect_class = ?, source_status = ?, featured_on_home = ?, sort_order = ?, updated_at = ?
    WHERE id = ?
  `).run(
    input.src,
    input.assetId ?? null,
    input.alt,
    input.caption,
    input.category,
    input.width,
    input.height,
    input.aspectClass,
    input.sourceStatus,
    input.featuredOnHome ? 1 : 0,
    input.sortOrder,
    now,
    id,
  );
  return await getGalleryPhotoById(id);
}

export async function deleteGalleryPhoto(id: string): Promise<boolean> {
  const db = getDb();
  const res = await db.prepare('DELETE FROM gallery_photos WHERE id = ?').run(id);
  return Number(res.changes) > 0;
}

// -------- FAQS --------

function mapFaqRow(row: Record<string, unknown>): AdminFaqItem {
  return {
    id: String(row.id),
    question: String(row.question),
    answer: String(row.answer),
    sortOrder: Number(row.sort_order),
    isPublished: Number(row.is_published) === 1,
    updatedAt: String(row.updated_at),
  };
}

export async function listFaqs(publishedOnly = false): Promise<AdminFaqItem[]> {
  const db = getDb();
  const rows = (
    publishedOnly
      ? await db
          .prepare('SELECT * FROM faqs WHERE is_published = 1 ORDER BY sort_order ASC, id ASC')
          .all()
      : await db.prepare('SELECT * FROM faqs ORDER BY sort_order ASC, id ASC').all()
  ) as Array<Record<string, unknown>>;
  return rows.map(mapFaqRow);
}

export async function getFaqById(id: string): Promise<AdminFaqItem | null> {
  const db = getDb();
  const row = await db
    .prepare('SELECT * FROM faqs WHERE id = ?')
    .get(id) as Record<string, unknown> | undefined;
  return row ? mapFaqRow(row) : null;
}

export interface FaqInput {
  question: string;
  answer: string;
  sortOrder: number;
  isPublished: boolean;
}

export function validateFaqInput(
  raw: unknown,
): { ok: true; data: FaqInput } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Invalid FAQ payload.' };
  }
  const obj = raw as Record<string, unknown>;
  const question = typeof obj.question === 'string' ? obj.question.trim() : '';
  const answer = typeof obj.answer === 'string' ? obj.answer.trim() : '';
  const sortOrder = Number(obj.sortOrder ?? 100);

  if (question.length < 5 || question.length > 200) {
    return { ok: false, error: 'Question must be between 5 and 200 characters.' };
  }
  if (answer.length < 5 || answer.length > 800) {
    return { ok: false, error: 'Answer must be between 5 and 800 characters.' };
  }
  if (!Number.isSafeInteger(sortOrder) || sortOrder < 0 || sortOrder > 9999) {
    return { ok: false, error: 'Sort order must be between 0 and 9999.' };
  }

  return {
    ok: true,
    data: {
      question,
      answer,
      sortOrder,
      isPublished: obj.isPublished !== false,
    },
  };
}

export async function createFaq(input: FaqInput): Promise<AdminFaqItem> {
  const db = getDb();
  const id = `faq-${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();
  await db.prepare(`
    INSERT INTO faqs (id, question, answer, sort_order, is_published, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, input.question, input.answer, input.sortOrder, input.isPublished ? 1 : 0, now, now);
  return (await getFaqById(id))!;
}

export async function updateFaq(id: string, input: FaqInput): Promise<AdminFaqItem | null> {
  const db = getDb();
  if (!await getFaqById(id)) return null;
  const now = new Date().toISOString();
  await db.prepare(`
    UPDATE faqs
    SET question = ?, answer = ?, sort_order = ?, is_published = ?, updated_at = ?
    WHERE id = ?
  `).run(input.question, input.answer, input.sortOrder, input.isPublished ? 1 : 0, now, id);
  return await getFaqById(id);
}

export async function deleteFaq(id: string): Promise<boolean> {
  const db = getDb();
  const res = await db.prepare('DELETE FROM faqs WHERE id = ?').run(id);
  return Number(res.changes) > 0;
}

// -------- CAFE SETTINGS --------

function isLocalMenuPdfPath(value: unknown): value is string {
  return typeof value === 'string' && /^\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.pdf$/i.test(value);
}

function mapSettingsRow(row: Record<string, unknown>): CafeSettingsRecord {
  return {
    hoursOpens: String(row.hours_opens),
    hoursCloses: String(row.hours_closes),
    hoursDisplay: String(row.hours_display),
    lastArrival: String(row.last_arrival),
    intervalMinutes: Number(row.interval_minutes),
    phoneDisplay: String(row.phone_display),
    phoneE164: String(row.phone_e164),
    whatsappNumber: row.whatsapp_number ? String(row.whatsapp_number) : null,
    whatsappConfirmed: Number(row.whatsapp_confirmed) === 1,
    tagline: String(row.tagline),
    secondaryTagline: String(row.secondary_tagline),
    menuApproved: Number(row.menu_approved) === 1,
    venuePhotosApproved: Number(row.venue_photos_approved) === 1,
    officialLogoApproved: Number(row.official_logo_approved) === 1,
    publicLaunchApproved: Number(row.public_launch_approved) === 1,
    menuPdfUrl: isLocalMenuPdfPath(row.menu_pdf_url) ? row.menu_pdf_url : null,
    inventoryEnabled: Number(row.inventory_enabled) === 1,
    updatedAt: String(row.updated_at),
  };
}

export async function getCafeSettings(): Promise<CafeSettingsRecord> {
  const db = getDb();
  const row = await db
    .prepare('SELECT * FROM cafe_settings WHERE id = 1')
    .get() as Record<string, unknown> | undefined;
  if (!row) {
    throw new Error('cafe_settings row (id=1) missing — run npm run db:migrate && npm run db:bootstrap.');
  }
  return mapSettingsRow(row);
}

export function validateCafeSettingsInput(
  raw: unknown,
): { ok: true; data: Omit<CafeSettingsRecord, 'updatedAt'> } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Invalid settings payload.' };
  }
  const obj = raw as Record<string, unknown>;
  for (const key of ['whatsappConfirmed', 'menuApproved', 'venuePhotosApproved',
    'officialLogoApproved', 'publicLaunchApproved', 'inventoryEnabled']) {
    if (key in obj && typeof obj[key] !== 'boolean') {
      return { ok: false, error: 'Approval and inventory flags must be true or false.' };
    }
  }

  const hoursOpens = typeof obj.hoursOpens === 'string' ? obj.hoursOpens.trim() : '';
  const hoursCloses = typeof obj.hoursCloses === 'string' ? obj.hoursCloses.trim() : '';
  const hoursDisplay = typeof obj.hoursDisplay === 'string' ? obj.hoursDisplay.trim() : '';
  const lastArrival = typeof obj.lastArrival === 'string' ? obj.lastArrival.trim() : '';
  const intervalMinutes = Number(obj.intervalMinutes);
  const phoneDisplay = typeof obj.phoneDisplay === 'string' ? obj.phoneDisplay.trim() : '';
  const phoneE164 = typeof obj.phoneE164 === 'string' ? obj.phoneE164.trim() : '';
  const rawWa = typeof obj.whatsappNumber === 'string' ? obj.whatsappNumber.replace(/\D/g, '') : '';
  const whatsappNumber = rawWa ? rawWa : null;
  const tagline = typeof obj.tagline === 'string' ? obj.tagline.trim() : '';
  const secondaryTagline =
    typeof obj.secondaryTagline === 'string' ? obj.secondaryTagline.trim() : '';
  const rawPdf = typeof obj.menuPdfUrl === 'string'
    ? obj.menuPdfUrl.trim() || null
    : obj.menuPdfUrl ?? null;

  if (!isValidTimeFormat(hoursOpens) || !isValidTimeFormat(hoursCloses) || !isValidTimeFormat(lastArrival)) {
    return { ok: false, error: 'Hours and last arrival must use 24-hour HH:mm format.' };
  }
  if (hoursOpens >= hoursCloses || lastArrival > hoursCloses || lastArrival < hoursOpens) {
    return { ok: false, error: 'Last arrival must fall within opening and closing hours.' };
  }
  if (![15, 30, 60].includes(intervalMinutes)) {
    return { ok: false, error: 'Slot interval must be 15, 30, or 60 minutes.' };
  }
  if (hoursDisplay.length < 3 || hoursDisplay.length > 80) {
    return { ok: false, error: 'Hours display label must be 3–80 characters.' };
  }
  if (!/^\+91[6-9]\d{9}$/.test(phoneE164)) {
    return { ok: false, error: 'Phone E.164 must match +91 followed by a 10-digit Indian mobile number.' };
  }
  if (whatsappNumber !== null && !/^91[6-9]\d{9}$/.test(whatsappNumber)) {
    return { ok: false, error: 'WhatsApp number must match 91 followed by a 10-digit Indian mobile number.' };
  }
  if (Boolean(obj.whatsappConfirmed) && whatsappNumber === null) {
    return { ok: false, error: 'Enter a valid WhatsApp number before marking it confirmed.' };
  }
  if (rawPdf !== null && !isLocalMenuPdfPath(rawPdf)) {
    return { ok: false, error: 'Menu PDF path must be a local path ending in .pdf.' };
  }
  if (phoneDisplay.length < 8 || phoneDisplay.length > 24) {
    return { ok: false, error: 'Display phone number must be 8–24 characters.' };
  }
  if (tagline.length < 3 || tagline.length > 100) {
    return { ok: false, error: 'Tagline must be 3–100 characters.' };
  }
  if (secondaryTagline.length < 3 || secondaryTagline.length > 120) {
    return { ok: false, error: 'Secondary tagline must be 3–120 characters.' };
  }

  return {
    ok: true,
    data: {
      hoursOpens,
      hoursCloses,
      hoursDisplay,
      lastArrival,
      intervalMinutes,
      phoneDisplay,
      phoneE164,
      whatsappNumber,
      whatsappConfirmed: Boolean(obj.whatsappConfirmed),
      tagline,
      secondaryTagline,
      menuApproved: Boolean(obj.menuApproved),
      venuePhotosApproved: Boolean(obj.venuePhotosApproved),
      officialLogoApproved: Boolean(obj.officialLogoApproved),
      publicLaunchApproved: Boolean(obj.publicLaunchApproved),
      menuPdfUrl: rawPdf,
      inventoryEnabled: Boolean(obj.inventoryEnabled),
    },
  };
}

export async function updateCafeSettings(
  input: Omit<CafeSettingsRecord, 'updatedAt'>,
  transaction?: Database,
): Promise<CafeSettingsRecord> {
  return await runInTransaction(async (db) => {
    const now = new Date().toISOString();
    await db.prepare(`
      UPDATE cafe_settings
      SET hours_opens = ?, hours_closes = ?, hours_display = ?, last_arrival = ?,
          interval_minutes = ?, phone_display = ?, phone_e164 = ?, whatsapp_number = ?,
          whatsapp_confirmed = ?, tagline = ?, secondary_tagline = ?,
          menu_approved = ?, venue_photos_approved = ?, official_logo_approved = ?,
          public_launch_approved = ?, menu_pdf_url = ?, inventory_enabled = ?, updated_at = ?
      WHERE id = 1
    `).run(
      input.hoursOpens,
      input.hoursCloses,
      input.hoursDisplay,
      input.lastArrival,
      input.intervalMinutes,
      input.phoneDisplay,
      input.phoneE164,
      input.whatsappNumber,
      input.whatsappConfirmed ? 1 : 0,
      input.tagline,
      input.secondaryTagline,
      input.menuApproved ? 1 : 0,
      input.venuePhotosApproved ? 1 : 0,
      input.officialLogoApproved ? 1 : 0,
      input.publicLaunchApproved ? 1 : 0,
      input.menuPdfUrl,
      input.inventoryEnabled ? 1 : 0,
      now,
    );
    const row = await db
      .prepare('SELECT * FROM cafe_settings WHERE id = 1')
      .get() as Record<string, unknown>;
    return mapSettingsRow(row);
  }, transaction);
}

// -------- SITE CONTENT --------

const CONTENT_DEFAULTS: SiteContentMap = {
  hero_eyebrow: 'Ashiyana · Lucknow',
  hero_headline: 'A little spice. A lot of vibe.',
  hero_body:
    'Coffee dates, delicious bites and conversations worth staying for. Discover your next favourite hangout in Ashiyana.',
  vibe_heading: 'Come for the food. Stay for the vibe.',
  vibe_body:
    'Set in Food Park Ashiyana opposite NABARD, Perii Chillies brings together comforting cafe plates, fresh coffee and warm, relaxed hospitality.',
  footer_note:
    'Food Park Ashiyana, opposite NABARD, Sector H, LDA Colony, Lucknow, Uttar Pradesh 226012, India.',
};

export async function getSiteContent(): Promise<SiteContentMap> {
  const db = getDb();
  const rows = await db
    .prepare('SELECT key, value FROM site_content')
    .all() as Array<{ key: string; value: string }>;
  const map: SiteContentMap = { ...CONTENT_DEFAULTS };
  for (const row of rows) {
    if (row.key in map) {
      map[row.key as keyof SiteContentMap] = row.value;
    }
  }
  return map;
}

export function isSiteContentUpdate(value: unknown): value is Partial<SiteContentMap> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const fields = Object.entries(value);
  return fields.length > 0 && fields.every(([key, text]) =>
    Object.hasOwn(CONTENT_DEFAULTS, key) && typeof text === 'string' &&
    text.trim().length > 0 && text.trim().length <= 400,
  );
}

export async function updateSiteContent(
  updates: Partial<SiteContentMap>,
  actorUserId: string,
  transaction?: Database,
): Promise<SiteContentMap> {
  if (!isSiteContentUpdate(updates)) throw new Error('Invalid homepage copy.');
  return await runInTransaction(async (db) => {
    const now = new Date().toISOString();
    const stmt = db.prepare(`
      INSERT INTO site_content (key, value, updated_by, updated_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at
    `);
    for (const key of Object.keys(CONTENT_DEFAULTS) as Array<keyof SiteContentMap>) {
      const val = updates[key];
      if (val !== undefined) await stmt.run(key, val.trim(), actorUserId, now);
    }
    return await getSiteContent();
  }, transaction);
}
