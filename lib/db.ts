import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { galleryPhotos as fallbackGallery } from '@/data/gallery';
import { contactFaqs as fallbackFaqs } from '@/data/faqs';
import { menuItems as fallbackMenu } from '@/data/menu';
import { businessConfig } from '@/config/business';

interface GlobalWithDb {
  __periiDb?: DatabaseSync;
  __periiDbPath?: string;
}

const g = globalThis as unknown as GlobalWithDb;

const ROOT_DIR = process.cwd();
const MIGRATIONS_DIR = path.join(ROOT_DIR, 'db', 'migrations');

export function resolveDbPath(explicitPath?: string): string {
  const configured =
    explicitPath || process.env.DATABASE_PATH || '.data/perii-chillies.sqlite';
  return path.isAbsolute(configured)
    ? configured
    : path.resolve(ROOT_DIR, configured);
}

function applyMigrations(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const appliedRows = db
    .prepare('SELECT version FROM schema_migrations')
    .all() as Array<{ version: number }>;
  const applied = new Set(appliedRows.map((row) => Number(row.version)));

  if (!fs.existsSync(MIGRATIONS_DIR)) {
    throw new Error(`Migrations directory missing: ${MIGRATIONS_DIR}`);
  }

  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((file) => /^\d+_.+\.sql$/.test(file))
    .sort((a, b) => Number.parseInt(a, 10) - Number.parseInt(b, 10));

  for (const file of files) {
    const version = Number.parseInt(file.split('_')[0], 10);
    if (applied.has(version)) continue;

    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    db.exec('BEGIN IMMEDIATE;');
    try {
      db.exec(sql);
      db.prepare(
        'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)',
      ).run(version, file, new Date().toISOString());
      db.exec('COMMIT;');
    } catch (error) {
      db.exec('ROLLBACK;');
      throw error;
    }
  }
}

function seedBaselineIfEmpty(db: DatabaseSync): void {
  const settingsRow = db
    .prepare('SELECT id FROM cafe_settings WHERE id = 1')
    .get() as { id: number } | undefined;

  if (settingsRow) {
    return;
  }

  const now = new Date().toISOString();
  db.exec('BEGIN IMMEDIATE;');
  try {
    const insertMenu = db.prepare(`
      INSERT OR IGNORE INTO menu_items (
        id, name, category, description, price_inr, diet, image, alt,
        featured_on_home, approved, dietary_note, sort_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    fallbackMenu.forEach((item, index) => {
      insertMenu.run(
        item.id,
        item.name,
        item.category,
        item.description,
        item.priceINR,
        item.diet,
        item.image,
        item.alt,
        item.featuredOnHome ? 1 : 0,
        item.approved ? 1 : 0,
        item.dietaryNote ?? null,
        (index + 1) * 10,
        now,
        now,
      );
    });

    const insertGallery = db.prepare(`
      INSERT OR IGNORE INTO gallery_photos (
        id, src, alt, caption, category, width, height, aspect_class,
        source_status, featured_on_home, sort_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    fallbackGallery.forEach((photo, index) => {
      insertGallery.run(
        photo.id,
        photo.src,
        photo.alt,
        photo.caption,
        photo.category,
        photo.width,
        photo.height,
        photo.aspectClass,
        photo.sourceStatus,
        photo.featuredOnHome ? 1 : 0,
        (index + 1) * 10,
        now,
        now,
      );
    });

    const insertFaq = db.prepare(`
      INSERT OR IGNORE INTO faqs (
        id, question, answer, sort_order, is_published, created_at, updated_at
      ) VALUES (?, ?, ?, ?, 1, ?, ?)
    `);
    fallbackFaqs.forEach((faq, index) => {
      insertFaq.run(faq.id, faq.question, faq.answer, (index + 1) * 10, now, now);
    });

    db.prepare(`
      INSERT OR IGNORE INTO cafe_settings (
        id, hours_opens, hours_closes, hours_display, last_arrival, interval_minutes,
        phone_display, phone_e164, whatsapp_number, whatsapp_confirmed,
        allow_demo_whatsapp_preview, tagline, secondary_tagline,
        menu_approved, venue_photos_approved, official_logo_approved, demo_mode, updated_at
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      businessConfig.hours.opens,
      businessConfig.hours.closes,
      businessConfig.hours.display,
      businessConfig.booking.demoLastArrival,
      businessConfig.booking.intervalMinutes,
      businessConfig.phoneDisplay,
      businessConfig.phoneE164,
      businessConfig.whatsappNumber,
      businessConfig.whatsappConfirmed ? 1 : 0,
      businessConfig.allowDemoWhatsappPreview ? 1 : 0,
      businessConfig.tagline,
      businessConfig.secondaryTagline,
      businessConfig.menuApproved ? 1 : 0,
      businessConfig.venuePhotosApproved ? 1 : 0,
      businessConfig.officialLogoApproved ? 1 : 0,
      businessConfig.demoMode ? 1 : 0,
      now,
    );

    db.exec('COMMIT;');
  } catch (error) {
    db.exec('ROLLBACK;');
    throw error;
  }
}

export function getDb(): DatabaseSync {
  const targetPath = resolveDbPath();
  if (g.__periiDb && g.__periiDbPath === targetPath) {
    return g.__periiDb;
  }

  if (g.__periiDb) {
    try {
      g.__periiDb.close();
    } catch {
      // Ignore close errors when switching test databases
    }
  }

  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  const db = new DatabaseSync(targetPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');

  applyMigrations(db);
  seedBaselineIfEmpty(db);

  g.__periiDb = db;
  g.__periiDbPath = targetPath;
  return db;
}

export function closeDbForTests(): void {
  if (g.__periiDb) {
    g.__periiDb.close();
    g.__periiDb = undefined;
    g.__periiDbPath = undefined;
  }
}

export function runInTransaction<T>(fn: (db: DatabaseSync) => T): T {
  const db = getDb();
  db.exec('BEGIN IMMEDIATE;');
  try {
    const result = fn(db);
    db.exec('COMMIT;');
    return result;
  } catch (error) {
    db.exec('ROLLBACK;');
    throw error;
  }
}
