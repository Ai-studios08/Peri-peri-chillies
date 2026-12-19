import crypto from 'node:crypto';
import { getDb, runInTransaction } from '@/lib/db';
import {
  DietType,
  MenuCategory,
  MENU_CATEGORIES,
  MenuItem,
} from '@/data/menu';
import { GalleryCategory, GalleryPhoto } from '@/data/gallery';
import { FaqItem } from '@/data/faqs';
import { ALLOWED_LOCAL_IMAGES } from '@/lib/constants';

export { ALLOWED_LOCAL_IMAGES };

export interface AdminMenuItem extends MenuItem {
  sortOrder: number;
  updatedAt: string;
}

export interface AdminGalleryPhoto extends GalleryPhoto {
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
  whatsappNumber: string;
  whatsappConfirmed: boolean;
  allowDemoWhatsappPreview: boolean;
  tagline: string;
  secondaryTagline: string;
  menuApproved: boolean;
  venuePhotosApproved: boolean;
  officialLogoApproved: boolean;
  demoMode: boolean;
  updatedAt: string;
}

export function isValidLocalImagePath(src: string): boolean {
  if (ALLOWED_LOCAL_IMAGES.includes(src)) return true;
  return /^\/images\/[a-z0-9][a-z0-9._-]*\.(webp|avif|png|jpg|jpeg)$/i.test(src);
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
    alt: String(row.alt),
    featuredOnHome: Number(row.featured_on_home) === 1,
    approved: Number(row.approved) === 1,
    dietaryNote: row.dietary_note ? String(row.dietary_note) : undefined,
    sortOrder: Number(row.sort_order),
    updatedAt: String(row.updated_at),
  };
}

export function listAllMenuItems(): AdminMenuItem[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM menu_items ORDER BY sort_order ASC, name ASC')
    .all() as Array<Record<string, unknown>>;
  return rows.map(mapMenuRow);
}

export function listPublicMenuItems(): MenuItem[] {
  const settings = getCafeSettings();
  const all = listAllMenuItems();
  if (settings.menuApproved) {
    return all.filter((item) => item.approved);
  }
  if (settings.demoMode) {
    return all;
  }
  return [];
}

export function getMenuItemById(id: string): AdminMenuItem | null {
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM menu_items WHERE id = ?')
    .get(id) as Record<string, unknown> | undefined;
  return row ? mapMenuRow(row) : null;
}

export interface MenuItemInput {
  name: string;
  category: MenuCategory;
  description: string;
  priceINR: number | null;
  diet: DietType;
  image: string;
  alt: string;
  featuredOnHome: boolean;
  approved: boolean;
  dietaryNote?: string | null;
  sortOrder?: number;
}

export function validateMenuItemInput(raw: unknown):
  | { ok: true; data: MenuItemInput }
  | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Invalid menu item payload.' };
  }
  const obj = raw as Record<string, unknown>;
  const name = typeof obj.name === 'string' ? obj.name.trim() : '';
  const description = typeof obj.description === 'string' ? obj.description.trim() : '';
  const category = typeof obj.category === 'string' ? obj.category : '';
  const diet = typeof obj.diet === 'string' ? obj.diet : '';
  const image = typeof obj.image === 'string' ? obj.image.trim() : '';
  const alt = typeof obj.alt === 'string' ? obj.alt.trim() : '';
  const dietaryNote =
    typeof obj.dietaryNote === 'string' ? obj.dietaryNote.trim().slice(0, 200) : null;

  if (name.length < 2 || name.length > 80) {
    return { ok: false, error: 'Dish name must be between 2 and 80 characters.' };
  }
  if (!MENU_CATEGORIES.includes(category as MenuCategory)) {
    return { ok: false, error: 'Select a valid menu category.' };
  }
  if (description.length < 8 || description.length > 320) {
    return { ok: false, error: 'Description must be between 8 and 320 characters.' };
  }
  if (diet !== 'veg' && diet !== 'non-veg' && diet !== 'unconfirmed') {
    return { ok: false, error: 'Select a valid dietary label.' };
  }
  if (!isValidLocalImagePath(image)) {
    return { ok: false, error: 'Choose an approved local image path under /images/.' };
  }
  if (alt.length < 5 || alt.length > 200) {
    return { ok: false, error: 'Image alt text must be between 5 and 200 characters.' };
  }

  let priceINR: number | null = null;
  if (obj.priceINR !== null && obj.priceINR !== undefined && obj.priceINR !== '') {
    const num = Number(obj.priceINR);
    if (!Number.isSafeInteger(num) || num < 0 || num > 100000) {
      return { ok: false, error: 'Price must be a whole INR amount (0–100000) or blank.' };
    }
    priceINR = num;
  }

  let sortOrder = 100;
  if (obj.sortOrder !== undefined && obj.sortOrder !== null && obj.sortOrder !== '') {
    const parsed = Number(obj.sortOrder);
    if (!Number.isSafeInteger(parsed) || parsed < 0 || parsed > 9999) {
      return { ok: false, error: 'Sort order must be an integer between 0 and 9999.' };
    }
    sortOrder = parsed;
  }

  return {
    ok: true,
    data: {
      name,
      category: category as MenuCategory,
      description,
      priceINR,
      diet,
      image,
      alt,
      featuredOnHome: Boolean(obj.featuredOnHome),
      approved: Boolean(obj.approved),
      dietaryNote: dietaryNote || null,
      sortOrder,
    },
  };
}

export function createMenuItem(input: MenuItemInput): AdminMenuItem {
  const db = getDb();
  const id = `menu-${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO menu_items (
      id, name, category, description, price_inr, diet, image, alt,
      featured_on_home, approved, dietary_note, sort_order, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    input.name,
    input.category,
    input.description,
    input.priceINR,
    input.diet,
    input.image,
    input.alt,
    input.featuredOnHome ? 1 : 0,
    input.approved ? 1 : 0,
    input.dietaryNote ?? null,
    input.sortOrder ?? 100,
    now,
    now,
  );
  return getMenuItemById(id)!;
}

export function updateMenuItem(id: string, input: MenuItemInput): AdminMenuItem | null {
  const db = getDb();
  const existing = getMenuItemById(id);
  if (!existing) return null;
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE menu_items
    SET name = ?, category = ?, description = ?, price_inr = ?, diet = ?,
        image = ?, alt = ?, featured_on_home = ?, approved = ?,
        dietary_note = ?, sort_order = ?, updated_at = ?
    WHERE id = ?
  `).run(
    input.name,
    input.category,
    input.description,
    input.priceINR,
    input.diet,
    input.image,
    input.alt,
    input.featuredOnHome ? 1 : 0,
    input.approved ? 1 : 0,
    input.dietaryNote ?? null,
    input.sortOrder ?? existing.sortOrder,
    now,
    id,
  );
  return getMenuItemById(id);
}

export function deleteMenuItem(id: string): boolean {
  const db = getDb();
  const res = db.prepare('DELETE FROM menu_items WHERE id = ?').run(id);
  return Number(res.changes) > 0;
}

// -------- GALLERY PHOTOS --------

function mapGalleryRow(row: Record<string, unknown>): AdminGalleryPhoto {
  return {
    id: String(row.id),
    src: String(row.src),
    alt: String(row.alt),
    caption: String(row.caption),
    category: row.category as Exclude<GalleryCategory, 'All'>,
    width: Number(row.width),
    height: Number(row.height),
    aspectClass: String(row.aspect_class),
    sourceStatus: row.source_status as 'illustrative-demo' | 'owner-approved',
    featuredOnHome: Number(row.featured_on_home) === 1,
    sortOrder: Number(row.sort_order),
    updatedAt: String(row.updated_at),
  };
}

export function listGalleryPhotos(): AdminGalleryPhoto[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM gallery_photos ORDER BY sort_order ASC, caption ASC')
    .all() as Array<Record<string, unknown>>;
  return rows.map(mapGalleryRow);
}

export function getGalleryPhotoById(id: string): AdminGalleryPhoto | null {
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM gallery_photos WHERE id = ?')
    .get(id) as Record<string, unknown> | undefined;
  return row ? mapGalleryRow(row) : null;
}

export interface GalleryPhotoInput {
  src: string;
  alt: string;
  caption: string;
  category: Exclude<GalleryCategory, 'All'>;
  width: number;
  height: number;
  aspectClass: string;
  sourceStatus: 'illustrative-demo' | 'owner-approved';
  featuredOnHome: boolean;
  sortOrder?: number;
}

const VALID_GALLERY_CATS: readonly Exclude<GalleryCategory, 'All'>[] = [
  'Food',
  'Coffee & Drinks',
  'Social Moments',
];

export function validateGalleryInput(raw: unknown):
  | { ok: true; data: GalleryPhotoInput }
  | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Invalid gallery payload.' };
  }
  const obj = raw as Record<string, unknown>;
  const src = typeof obj.src === 'string' ? obj.src.trim() : '';
  const alt = typeof obj.alt === 'string' ? obj.alt.trim() : '';
  const caption = typeof obj.caption === 'string' ? obj.caption.trim() : '';
  const category = typeof obj.category === 'string' ? obj.category : '';
  const sourceStatus =
    obj.sourceStatus === 'owner-approved' ? 'owner-approved' : 'illustrative-demo';
  const width = Number(obj.width ?? 1200);
  const height = Number(obj.height ?? 900);
  const aspectClass =
    obj.aspectClass === 'aspect-[16/10]' ||
    obj.aspectClass === 'aspect-[3/2]' ||
    obj.aspectClass === 'aspect-[4/3]'
      ? obj.aspectClass
      : 'aspect-[4/3]';

  if (!isValidLocalImagePath(src)) {
    return { ok: false, error: 'Choose a valid local image under /images/.' };
  }
  if (alt.length < 5 || alt.length > 200) {
    return { ok: false, error: 'Alt text must be between 5 and 200 characters.' };
  }
  if (caption.length < 3 || caption.length > 160) {
    return { ok: false, error: 'Caption must be between 3 and 160 characters.' };
  }
  if (!VALID_GALLERY_CATS.includes(category as Exclude<GalleryCategory, 'All'>)) {
    return { ok: false, error: 'Select a valid gallery category.' };
  }
  if (!Number.isSafeInteger(width) || width < 100 || width > 6000) {
    return { ok: false, error: 'Width must be between 100 and 6000.' };
  }
  if (!Number.isSafeInteger(height) || height < 100 || height > 6000) {
    return { ok: false, error: 'Height must be between 100 and 6000.' };
  }

  return {
    ok: true,
    data: {
      src,
      alt,
      caption,
      category: category as Exclude<GalleryCategory, 'All'>,
      width,
      height,
      aspectClass,
      sourceStatus,
      featuredOnHome: Boolean(obj.featuredOnHome),
      sortOrder:
        Number.isSafeInteger(Number(obj.sortOrder)) && Number(obj.sortOrder) >= 0
          ? Number(obj.sortOrder)
          : 100,
    },
  };
}

export function createGalleryPhoto(input: GalleryPhotoInput): AdminGalleryPhoto {
  const db = getDb();
  const id = `gal-${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO gallery_photos (
      id, src, alt, caption, category, width, height, aspect_class,
      source_status, featured_on_home, sort_order, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    input.src,
    input.alt,
    input.caption,
    input.category,
    input.width,
    input.height,
    input.aspectClass,
    input.sourceStatus,
    input.featuredOnHome ? 1 : 0,
    input.sortOrder ?? 100,
    now,
    now,
  );
  return getGalleryPhotoById(id)!;
}

export function updateGalleryPhoto(
  id: string,
  input: GalleryPhotoInput,
): AdminGalleryPhoto | null {
  const db = getDb();
  const existing = getGalleryPhotoById(id);
  if (!existing) return null;
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE gallery_photos
    SET src = ?, alt = ?, caption = ?, category = ?, width = ?, height = ?,
        aspect_class = ?, source_status = ?, featured_on_home = ?, sort_order = ?, updated_at = ?
    WHERE id = ?
  `).run(
    input.src,
    input.alt,
    input.caption,
    input.category,
    input.width,
    input.height,
    input.aspectClass,
    input.sourceStatus,
    input.featuredOnHome ? 1 : 0,
    input.sortOrder ?? existing.sortOrder,
    now,
    id,
  );
  return getGalleryPhotoById(id);
}

export function deleteGalleryPhoto(id: string): boolean {
  const db = getDb();
  const res = db.prepare('DELETE FROM gallery_photos WHERE id = ?').run(id);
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

export function listFaqs(options?: { publishedOnly?: boolean }): AdminFaqItem[] {
  const db = getDb();
  const sql = options?.publishedOnly
    ? 'SELECT * FROM faqs WHERE is_published = 1 ORDER BY sort_order ASC, question ASC'
    : 'SELECT * FROM faqs ORDER BY sort_order ASC, question ASC';
  const rows = db.prepare(sql).all() as Array<Record<string, unknown>>;
  return rows.map(mapFaqRow);
}

export function getFaqById(id: string): AdminFaqItem | null {
  const db = getDb();
  const row = db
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

export function validateFaqInput(raw: unknown):
  | { ok: true; data: FaqInput }
  | { ok: false; error: string } {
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

export function createFaq(input: FaqInput): AdminFaqItem {
  const db = getDb();
  const id = `faq-${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO faqs (id, question, answer, sort_order, is_published, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, input.question, input.answer, input.sortOrder, input.isPublished ? 1 : 0, now, now);
  return getFaqById(id)!;
}

export function updateFaq(id: string, input: FaqInput): AdminFaqItem | null {
  const db = getDb();
  if (!getFaqById(id)) return null;
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE faqs
    SET question = ?, answer = ?, sort_order = ?, is_published = ?, updated_at = ?
    WHERE id = ?
  `).run(input.question, input.answer, input.sortOrder, input.isPublished ? 1 : 0, now, id);
  return getFaqById(id);
}

export function deleteFaq(id: string): boolean {
  const db = getDb();
  const res = db.prepare('DELETE FROM faqs WHERE id = ?').run(id);
  return Number(res.changes) > 0;
}

// -------- CAFE SETTINGS --------

function mapSettingsRow(row: Record<string, unknown>): CafeSettingsRecord {
  return {
    hoursOpens: String(row.hours_opens),
    hoursCloses: String(row.hours_closes),
    hoursDisplay: String(row.hours_display),
    lastArrival: String(row.last_arrival),
    intervalMinutes: Number(row.interval_minutes),
    phoneDisplay: String(row.phone_display),
    phoneE164: String(row.phone_e164),
    whatsappNumber: String(row.whatsapp_number),
    whatsappConfirmed: Number(row.whatsapp_confirmed) === 1,
    allowDemoWhatsappPreview: Number(row.allow_demo_whatsapp_preview) === 1,
    tagline: String(row.tagline),
    secondaryTagline: String(row.secondary_tagline),
    menuApproved: Number(row.menu_approved) === 1,
    venuePhotosApproved: Number(row.venue_photos_approved) === 1,
    officialLogoApproved: Number(row.official_logo_approved) === 1,
    demoMode: Number(row.demo_mode) === 1,
    updatedAt: String(row.updated_at),
  };
}

export function getCafeSettings(): CafeSettingsRecord {
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM cafe_settings WHERE id = 1')
    .get() as Record<string, unknown> | undefined;
  if (!row) {
    throw new Error('cafe_settings row (id=1) missing after migration.');
  }
  return mapSettingsRow(row);
}

export function validateCafeSettingsInput(raw: unknown):
  | { ok: true; data: Omit<CafeSettingsRecord, 'updatedAt'> }
  | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Invalid settings payload.' };
  }
  const obj = raw as Record<string, unknown>;
  const hhmm = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

  const hoursOpens = typeof obj.hoursOpens === 'string' ? obj.hoursOpens.trim() : '';
  const hoursCloses = typeof obj.hoursCloses === 'string' ? obj.hoursCloses.trim() : '';
  const hoursDisplay = typeof obj.hoursDisplay === 'string' ? obj.hoursDisplay.trim() : '';
  const lastArrival = typeof obj.lastArrival === 'string' ? obj.lastArrival.trim() : '';
  const intervalMinutes = Number(obj.intervalMinutes);
  const phoneDisplay = typeof obj.phoneDisplay === 'string' ? obj.phoneDisplay.trim() : '';
  const phoneE164 = typeof obj.phoneE164 === 'string' ? obj.phoneE164.trim() : '';
  const whatsappNumber = typeof obj.whatsappNumber === 'string' ? obj.whatsappNumber.replace(/\D/g, '') : '';
  const tagline = typeof obj.tagline === 'string' ? obj.tagline.trim() : '';
  const secondaryTagline =
    typeof obj.secondaryTagline === 'string' ? obj.secondaryTagline.trim() : '';

  if (!hhmm.test(hoursOpens) || !hhmm.test(hoursCloses) || !hhmm.test(lastArrival)) {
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
  if (!/^91[6-9]\d{9}$/.test(whatsappNumber)) {
    return { ok: false, error: 'WhatsApp number must match 91 followed by a 10-digit Indian mobile number.' };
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
      allowDemoWhatsappPreview: Boolean(obj.allowDemoWhatsappPreview),
      tagline,
      secondaryTagline,
      menuApproved: Boolean(obj.menuApproved),
      venuePhotosApproved: Boolean(obj.venuePhotosApproved),
      officialLogoApproved: Boolean(obj.officialLogoApproved),
      demoMode: Boolean(obj.demoMode),
    },
  };
}

export function updateCafeSettings(
  input: Omit<CafeSettingsRecord, 'updatedAt'>,
): CafeSettingsRecord {
  return runInTransaction((db) => {
    const now = new Date().toISOString();
    db.prepare(`
      UPDATE cafe_settings
      SET hours_opens = ?, hours_closes = ?, hours_display = ?, last_arrival = ?,
          interval_minutes = ?, phone_display = ?, phone_e164 = ?, whatsapp_number = ?,
          whatsapp_confirmed = ?, allow_demo_whatsapp_preview = ?,
          tagline = ?, secondary_tagline = ?,
          menu_approved = ?, venue_photos_approved = ?, official_logo_approved = ?,
          demo_mode = ?, updated_at = ?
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
      input.allowDemoWhatsappPreview ? 1 : 0,
      input.tagline,
      input.secondaryTagline,
      input.menuApproved ? 1 : 0,
      input.venuePhotosApproved ? 1 : 0,
      input.officialLogoApproved ? 1 : 0,
      input.demoMode ? 1 : 0,
      now,
    );
    const row = db
      .prepare('SELECT * FROM cafe_settings WHERE id = 1')
      .get() as Record<string, unknown>;
    return mapSettingsRow(row);
  });
}
