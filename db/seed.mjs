import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadLocalEnv, openDatabase, runMigrations } from './migrate.mjs';

const __filename = fileURLToPath(import.meta.url);

/**
 * Explicit, repeatable, non-destructive production bootstrap.
 * Inserts ONLY conservative operational defaults when missing.
 * Contains NO sample menu items, NO sample gallery photos, NO fake prices,
 * NO speculative table capacities, NO user accounts, and NO demo flags.
 */
export function bootstrapDatabase(db) {
  const now = new Date().toISOString();
  db.exec('BEGIN IMMEDIATE;');
  try {
    db.prepare(`
      INSERT OR IGNORE INTO cafe_settings (
        id, hours_opens, hours_closes, hours_display, last_arrival, interval_minutes,
        phone_display, phone_e164, whatsapp_number, whatsapp_confirmed,
        tagline, secondary_tagline,
        menu_approved, venue_photos_approved, official_logo_approved,
        public_launch_approved, menu_pdf_url, inventory_enabled, updated_at
      ) VALUES (
        1, '09:00', '23:00', 'Daily, 9:00 AM – 11:00 PM', '21:30', 30,
        '+91 89350 93569', '+918935093569', NULL, 0,
        'A little spice. A lot of vibe.',
        'Good Food. Fiery Flavours. Better Vibes.',
        0, 0, 0, 0, NULL, 0, ?
      )
    `).run(now);

    const insertHour = db.prepare(`
      INSERT OR IGNORE INTO service_hours (
        day_of_week, is_open, opens_local, closes_local, last_arrival_local, updated_at
      ) VALUES (?, 1, '09:00', '23:00', '21:30', ?)
    `);
    for (let dow = 0; dow <= 6; dow += 1) {
      insertHour.run(dow, now);
    }

    db.prepare(`
      INSERT OR IGNORE INTO booking_policies (
        version, slot_interval_min, dining_duration_min, turnover_buffer_min,
        advance_horizon_days, min_notice_min, min_party_size, max_online_party_size,
        cancellation_cutoff_min, allow_instant_confirmation, allow_celebration_instant,
        enforce_buffer_in_closing, pending_consumes_inventory, created_at
      ) VALUES (1, 30, 90, 15, 30, 30, 1, 8, 120, 0, 0, 1, 0, ?)
    `).run(now);

    const defaults = [
      ['hero_eyebrow', 'Ashiyana · Lucknow'],
      ['hero_headline', 'A little spice. A lot of vibe.'],
      [
        'hero_body',
        'Coffee dates, delicious bites and conversations worth staying for. Discover your next favourite hangout in Ashiyana.',
      ],
      ['vibe_heading', 'Come for the food. Stay for the vibe.'],
      [
        'vibe_body',
        'Set in Food Park Ashiyana opposite NABARD, Perii Chillies brings together comforting cafe plates, fresh coffee and warm, relaxed hospitality.',
      ],
      [
        'footer_note',
        'Food Park Ashiyana, opposite NABARD, Sector H, LDA Colony, Lucknow, Uttar Pradesh 226012, India.',
      ],
    ];
    const insertContent = db.prepare(`
      INSERT OR IGNORE INTO site_content (key, value, updated_at) VALUES (?, ?, ?)
    `);
    for (const [k, v] of defaults) {
      insertContent.run(k, v, now);
    }

    db.exec('COMMIT;');
  } catch (error) {
    db.exec('ROLLBACK;');
    throw error;
  }
}

export function seedDatabase(db) {
  return bootstrapDatabase(db);
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  loadLocalEnv();
  const { db, dbPath } = openDatabase();
  try {
    runMigrations(db);
    bootstrapDatabase(db);
    console.log(`Bootstrapped operational defaults idempotently at ${dbPath}`);
  } finally {
    db.close();
  }
}
