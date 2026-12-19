-- rebuild-fk-off
-- Forward migration 003: Live reservation service, demo flag removal, staff role,
-- controlled media library, service hours/exceptions, policies, allocations,
-- idempotency, guest capability tokens, and transactional notification outbox.

-- 1. Widen users.role CHECK constraint to include least-privilege 'staff' role
CREATE TABLE users_new (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  phone_e164 TEXT,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('customer', 'staff', 'admin')),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  session_version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

INSERT INTO users_new (
  id, email, name, phone_e164, password_hash, role, is_active,
  session_version, created_at, updated_at
)
SELECT
  id, email, name, phone_e164, password_hash, role, is_active,
  session_version, created_at, updated_at
FROM users;

DROP TABLE users;
ALTER TABLE users_new RENAME TO users;

-- 2. Controlled media library (private originals outside public/)
CREATE TABLE IF NOT EXISTS media_assets (
  id TEXT PRIMARY KEY,
  original_filename TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  byte_size INTEGER NOT NULL CHECK (byte_size > 0),
  width INTEGER NOT NULL CHECK (width > 0),
  height INTEGER NOT NULL CHECK (height > 0),
  sha256 TEXT NOT NULL,
  alt_text TEXT NOT NULL,
  source_credit TEXT NOT NULL,
  rights_note TEXT,
  approval_status TEXT NOT NULL DEFAULT 'draft' CHECK (approval_status IN ('draft', 'approved', 'archived')),
  storage_key TEXT,
  derivative_path TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  created_by TEXT,
  approved_by TEXT,
  approved_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL,
  FOREIGN KEY (approved_by) REFERENCES users (id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS media_placements (
  id TEXT PRIMARY KEY,
  asset_id TEXT NOT NULL,
  surface TEXT NOT NULL CHECK (surface IN ('menu', 'gallery', 'hero', 'about', 'celebrations', 'auth')),
  entity_id TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  FOREIGN KEY (asset_id) REFERENCES media_assets (id) ON DELETE RESTRICT
);

-- Seed media_assets rows for existing local /images/*.webp references as 'draft'
-- (editorial approval required before public publication; keeps references intact).
INSERT OR IGNORE INTO media_assets (
  id, original_filename, mime_type, byte_size, width, height, sha256,
  alt_text, source_credit, rights_note, approval_status, storage_key,
  derivative_path, version, created_at, updated_at
) VALUES
  ('asset-hero-spread', 'hero-cafe-spread.webp', 'image/webp', 1, 1376, 768, 'legacy-local', 'Cafe table spread with grilled wraps, fries, dip and iced coffee', 'Existing project asset', 'Confirm ownership/photography rights before launch', 'draft', NULL, '/images/hero-cafe-spread.webp', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('asset-menu-wrap', 'menu-wrap.webp', 'image/webp', 1, 1200, 900, 'legacy-local', 'Grilled vegetable wrap served with chilli dip', 'Existing project asset', 'Confirm ownership/photography rights before launch', 'draft', NULL, '/images/menu-wrap.webp', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('asset-menu-pasta', 'menu-pasta.webp', 'image/webp', 1, 1200, 900, 'legacy-local', 'Creamy spiced penne pasta garnished with herbs', 'Existing project asset', 'Confirm ownership/photography rights before launch', 'draft', NULL, '/images/menu-pasta.webp', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('asset-menu-fries', 'menu-fries.webp', 'image/webp', 1, 1200, 900, 'legacy-local', 'Loaded peri-style fries with creamy drizzle', 'Existing project asset', 'Confirm ownership/photography rights before launch', 'draft', NULL, '/images/menu-fries.webp', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('asset-menu-iced-coffee', 'menu-iced-coffee.webp', 'image/webp', 1, 1200, 900, 'legacy-local', 'Chilled iced coffee over milk and ice', 'Existing project asset', 'Confirm ownership/photography rights before launch', 'draft', NULL, '/images/menu-iced-coffee.webp', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('asset-menu-cappuccino', 'menu-cappuccino.webp', 'image/webp', 1, 1200, 900, 'legacy-local', 'Hot cappuccino with foam art on wooden table', 'Existing project asset', 'Confirm ownership/photography rights before launch', 'draft', NULL, '/images/menu-cappuccino.webp', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('asset-menu-paneer', 'menu-paneer.webp', 'image/webp', 1, 1200, 900, 'legacy-local', 'Char-grilled spiced paneer tikka platter', 'Existing project asset', 'Confirm ownership/photography rights before launch', 'draft', NULL, '/images/menu-paneer.webp', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('asset-menu-sandwich', 'menu-sandwich.webp', 'image/webp', 1, 1200, 900, 'legacy-local', 'Toasted cafe club sandwich served with fries', 'Existing project asset', 'Confirm ownership/photography rights before launch', 'draft', NULL, '/images/menu-sandwich.webp', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('asset-lifestyle-hangout', 'lifestyle-hangout.webp', 'image/webp', 1, 1264, 848, 'legacy-local', 'Friends talking over coffee at an outdoor wooden cafe table', 'Existing project asset', 'Confirm ownership/photography rights before launch', 'draft', NULL, '/images/lifestyle-hangout.webp', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('asset-celebration-table', 'celebration-table.webp', 'image/webp', 1, 1264, 848, 'legacy-local', 'Warm group celebration table set with cafe dishes', 'Existing project asset', 'Confirm ownership/photography rights before launch', 'draft', NULL, '/images/celebration-table.webp', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- 3. Update menu_items with allergen_notes, asset_id, and explicit availability
CREATE TABLE menu_items_new (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  price_inr INTEGER CHECK (price_inr IS NULL OR (price_inr >= 0 AND price_inr <= 100000)),
  diet TEXT NOT NULL CHECK (diet IN ('veg', 'non-veg', 'unconfirmed')),
  image TEXT NOT NULL,
  asset_id TEXT,
  alt TEXT NOT NULL,
  featured_on_home INTEGER NOT NULL DEFAULT 0 CHECK (featured_on_home IN (0, 1)),
  approved INTEGER NOT NULL DEFAULT 0 CHECK (approved IN (0, 1)),
  is_available INTEGER NOT NULL DEFAULT 1 CHECK (is_available IN (0, 1)),
  dietary_note TEXT,
  allergen_notes TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (asset_id) REFERENCES media_assets (id) ON DELETE RESTRICT
);

INSERT INTO menu_items_new (
  id, name, category, description, price_inr, diet, image, asset_id, alt,
  featured_on_home, approved, is_available, dietary_note, allergen_notes,
  sort_order, created_at, updated_at
)
SELECT
  id, name, category, description, price_inr, diet, image,
  (SELECT ma.id FROM media_assets ma WHERE ma.derivative_path = menu_items.image LIMIT 1),
  alt, featured_on_home, approved, 1, dietary_note, NULL,
  sort_order, created_at, updated_at
FROM menu_items;

DROP TABLE menu_items;
ALTER TABLE menu_items_new RENAME TO menu_items;

-- 4. Update gallery_photos: remove 'illustrative-demo', map legacy rows to 'draft', link media_assets
CREATE TABLE gallery_photos_new (
  id TEXT PRIMARY KEY,
  src TEXT NOT NULL,
  asset_id TEXT,
  alt TEXT NOT NULL,
  caption TEXT NOT NULL,
  category TEXT NOT NULL,
  width INTEGER NOT NULL CHECK (width > 0),
  height INTEGER NOT NULL CHECK (height > 0),
  aspect_class TEXT NOT NULL,
  source_status TEXT NOT NULL CHECK (source_status IN ('draft', 'owner-approved')),
  featured_on_home INTEGER NOT NULL DEFAULT 0 CHECK (featured_on_home IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (asset_id) REFERENCES media_assets (id) ON DELETE RESTRICT
);

INSERT INTO gallery_photos_new (
  id, src, asset_id, alt, caption, category, width, height, aspect_class,
  source_status, featured_on_home, sort_order, created_at, updated_at
)
SELECT
  id, src,
  (SELECT ma.id FROM media_assets ma WHERE ma.derivative_path = gallery_photos.src LIMIT 1),
  alt, caption, category, width, height, aspect_class,
  CASE WHEN source_status = 'owner-approved' THEN 'owner-approved' ELSE 'draft' END,
  featured_on_home, sort_order, created_at, updated_at
FROM gallery_photos;

DROP TABLE gallery_photos;
ALTER TABLE gallery_photos_new RENAME TO gallery_photos;

-- 5. Rebuild cafe_settings without demo_mode / allow_demo_whatsapp_preview
CREATE TABLE cafe_settings_new (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  hours_opens TEXT NOT NULL,
  hours_closes TEXT NOT NULL,
  hours_display TEXT NOT NULL,
  last_arrival TEXT NOT NULL,
  interval_minutes INTEGER NOT NULL CHECK (interval_minutes IN (15, 30, 60)),
  phone_display TEXT NOT NULL,
  phone_e164 TEXT NOT NULL,
  whatsapp_number TEXT,
  whatsapp_confirmed INTEGER NOT NULL DEFAULT 0 CHECK (whatsapp_confirmed IN (0, 1)),
  tagline TEXT NOT NULL,
  secondary_tagline TEXT NOT NULL,
  menu_approved INTEGER NOT NULL DEFAULT 0 CHECK (menu_approved IN (0, 1)),
  venue_photos_approved INTEGER NOT NULL DEFAULT 0 CHECK (venue_photos_approved IN (0, 1)),
  official_logo_approved INTEGER NOT NULL DEFAULT 0 CHECK (official_logo_approved IN (0, 1)),
  public_launch_approved INTEGER NOT NULL DEFAULT 0 CHECK (public_launch_approved IN (0, 1)),
  menu_pdf_url TEXT,
  inventory_enabled INTEGER NOT NULL DEFAULT 0 CHECK (inventory_enabled IN (0, 1)),
  updated_at TEXT NOT NULL
);

INSERT INTO cafe_settings_new (
  id, hours_opens, hours_closes, hours_display, last_arrival, interval_minutes,
  phone_display, phone_e164, whatsapp_number, whatsapp_confirmed,
  tagline, secondary_tagline,
  menu_approved, venue_photos_approved, official_logo_approved,
  public_launch_approved, menu_pdf_url, inventory_enabled, updated_at
)
SELECT
  id, hours_opens, hours_closes, hours_display, last_arrival, interval_minutes,
  phone_display, phone_e164,
  CASE WHEN whatsapp_number = '' THEN NULL ELSE whatsapp_number END,
  whatsapp_confirmed,
  tagline, secondary_tagline,
  menu_approved, venue_photos_approved, official_logo_approved,
  0, NULL, 0, updated_at
FROM cafe_settings;

DROP TABLE cafe_settings;
ALTER TABLE cafe_settings_new RENAME TO cafe_settings;

-- Ensure row 1 exists on fresh installs with conservative defaults (no demo flags, no unconfirmed launch)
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
  0, 0, 0, 0, NULL, 0, CURRENT_TIMESTAMP
);

-- 6. Editable key homepage / brand copy
CREATE TABLE IF NOT EXISTS site_content (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_by TEXT,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (updated_by) REFERENCES users (id) ON DELETE SET NULL
);

INSERT OR IGNORE INTO site_content (key, value, updated_at) VALUES
  ('hero_eyebrow', 'Ashiyana · Lucknow', CURRENT_TIMESTAMP),
  ('hero_headline', 'A little spice. A lot of vibe.', CURRENT_TIMESTAMP),
  ('hero_body', 'Coffee dates, delicious bites and conversations worth staying for. Discover your next favourite hangout in Ashiyana.', CURRENT_TIMESTAMP),
  ('vibe_heading', 'Come for the food. Stay for the vibe.', CURRENT_TIMESTAMP),
  ('vibe_body', 'Set in Food Park Ashiyana opposite NABARD, Perii Chillies brings together comforting cafe plates, fresh coffee and warm, relaxed hospitality.', CURRENT_TIMESTAMP),
  ('footer_note', 'Food Park Ashiyana, opposite NABARD, Sector H, LDA Colony, Lucknow, Uttar Pradesh 226012, India.', CURRENT_TIMESTAMP);

-- 7. Weekly service schedule (0 = Sunday .. 6 = Saturday)
CREATE TABLE IF NOT EXISTS service_hours (
  day_of_week INTEGER PRIMARY KEY CHECK (day_of_week >= 0 AND day_of_week <= 6),
  is_open INTEGER NOT NULL DEFAULT 1 CHECK (is_open IN (0, 1)),
  opens_local TEXT NOT NULL,
  closes_local TEXT NOT NULL,
  last_arrival_local TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

INSERT OR IGNORE INTO service_hours (day_of_week, is_open, opens_local, closes_local, last_arrival_local, updated_at) VALUES
  (0, 1, '09:00', '23:00', '21:30', CURRENT_TIMESTAMP),
  (1, 1, '09:00', '23:00', '21:30', CURRENT_TIMESTAMP),
  (2, 1, '09:00', '23:00', '21:30', CURRENT_TIMESTAMP),
  (3, 1, '09:00', '23:00', '21:30', CURRENT_TIMESTAMP),
  (4, 1, '09:00', '23:00', '21:30', CURRENT_TIMESTAMP),
  (5, 1, '09:00', '23:00', '21:30', CURRENT_TIMESTAMP),
  (6, 1, '09:00', '23:00', '21:30', CURRENT_TIMESTAMP);

-- 8. Holiday, private-event, date override, and time-block exceptions
CREATE TABLE IF NOT EXISTS service_exceptions (
  id TEXT PRIMARY KEY,
  exception_date TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('closed', 'holiday', 'private_event', 'override_hours', 'time_block')),
  start_local TEXT,
  end_local TEXT,
  table_id TEXT,
  opens_local TEXT,
  closes_local TEXT,
  last_arrival_local TEXT,
  reason TEXT NOT NULL,
  created_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
);

-- 9. Versioned operational booking policies (no speculative capacities seeded)
CREATE TABLE IF NOT EXISTS booking_policies (
  version INTEGER PRIMARY KEY,
  slot_interval_min INTEGER NOT NULL CHECK (slot_interval_min IN (15, 30, 60)),
  dining_duration_min INTEGER NOT NULL CHECK (dining_duration_min >= 30 AND dining_duration_min <= 360),
  turnover_buffer_min INTEGER NOT NULL CHECK (turnover_buffer_min >= 0 AND turnover_buffer_min <= 120),
  advance_horizon_days INTEGER NOT NULL CHECK (advance_horizon_days >= 1 AND advance_horizon_days <= 180),
  min_notice_min INTEGER NOT NULL CHECK (min_notice_min >= 0 AND min_notice_min <= 1440),
  min_party_size INTEGER NOT NULL CHECK (min_party_size >= 1 AND min_party_size <= 20),
  max_online_party_size INTEGER NOT NULL CHECK (max_online_party_size >= 1 AND max_online_party_size <= 100),
  cancellation_cutoff_min INTEGER NOT NULL CHECK (cancellation_cutoff_min >= 0 AND cancellation_cutoff_min <= 2880),
  allow_instant_confirmation INTEGER NOT NULL DEFAULT 0 CHECK (allow_instant_confirmation IN (0, 1)),
  allow_celebration_instant INTEGER NOT NULL DEFAULT 0 CHECK (allow_celebration_instant IN (0, 1)),
  enforce_buffer_in_closing INTEGER NOT NULL DEFAULT 1 CHECK (enforce_buffer_in_closing IN (0, 1)),
  pending_consumes_inventory INTEGER NOT NULL DEFAULT 0 CHECK (pending_consumes_inventory IN (0, 1)),
  created_by TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
);

INSERT OR IGNORE INTO booking_policies (
  version, slot_interval_min, dining_duration_min, turnover_buffer_min,
  advance_horizon_days, min_notice_min, min_party_size, max_online_party_size,
  cancellation_cutoff_min, allow_instant_confirmation, allow_celebration_instant,
  enforce_buffer_in_closing, pending_consumes_inventory, created_at
) VALUES (
  1, 30, 90, 15, 30, 30, 1, 8, 120, 0, 0, 1, 0, CURRENT_TIMESTAMP
);

-- 10. Physical tables & approved combinations (intentionally empty until owner configures real inventory)
CREATE TABLE IF NOT EXISTS dining_tables (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  min_capacity INTEGER NOT NULL CHECK (min_capacity >= 1),
  max_capacity INTEGER NOT NULL CHECK (max_capacity >= min_capacity),
  seating_area TEXT NOT NULL CHECK (seating_area IN ('indoor', 'open-air', 'any')),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  out_of_service_reason TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS table_combinations (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  min_capacity INTEGER NOT NULL CHECK (min_capacity >= 1),
  max_capacity INTEGER NOT NULL CHECK (max_capacity >= min_capacity),
  seating_area TEXT NOT NULL CHECK (seating_area IN ('indoor', 'open-air', 'any')),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS table_combination_members (
  combination_id TEXT NOT NULL,
  table_id TEXT NOT NULL,
  PRIMARY KEY (combination_id, table_id),
  FOREIGN KEY (combination_id) REFERENCES table_combinations (id) ON DELETE CASCADE,
  FOREIGN KEY (table_id) REFERENCES dining_tables (id) ON DELETE CASCADE
);

-- 11. Rebuild reservations preserving ALL historical rows and mapping legacy source_channel cleanly
CREATE TABLE reservations_new (
  id TEXT PRIMARY KEY,
  reference_code TEXT NOT NULL UNIQUE,
  user_id TEXT,
  kind TEXT NOT NULL CHECK (kind IN ('reservation', 'celebration')),
  source_channel TEXT NOT NULL DEFAULT 'legacy_unknown' CHECK (source_channel IN ('online', 'whatsapp', 'phone', 'walk_in', 'admin_manual', 'legacy_unknown')),
  name TEXT NOT NULL,
  phone_e164 TEXT NOT NULL,
  email TEXT,
  reservation_date TEXT NOT NULL,
  arrival_time TEXT NOT NULL,
  arrival_time_label TEXT NOT NULL,
  start_utc TEXT NOT NULL,
  end_utc TEXT NOT NULL,
  dining_duration_min INTEGER NOT NULL DEFAULT 90,
  buffer_min INTEGER NOT NULL DEFAULT 0,
  policy_version INTEGER,
  guests INTEGER NOT NULL CHECK (guests >= 1 AND guests <= 100),
  occasion TEXT NOT NULL,
  seating TEXT NOT NULL,
  arrangements TEXT,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'declined', 'cancelled', 'completed')),
  version INTEGER NOT NULL DEFAULT 1,
  admin_note TEXT,
  internal_note TEXT,
  assigned_table_ids_json TEXT,
  confirmed_at TEXT,
  declined_at TEXT,
  cancelled_at TEXT,
  completed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL,
  FOREIGN KEY (policy_version) REFERENCES booking_policies (version) ON DELETE SET NULL
);

INSERT INTO reservations_new (
  id, reference_code, user_id, kind, source_channel, name, phone_e164, email,
  reservation_date, arrival_time, arrival_time_label,
  start_utc, end_utc, dining_duration_min, buffer_min, policy_version,
  guests, occasion, seating, arrangements, notes, status, version,
  admin_note, internal_note, assigned_table_ids_json,
  confirmed_at, declined_at, cancelled_at, completed_at, created_at, updated_at
)
SELECT
  id, reference_code, user_id, kind, 'legacy_unknown', name, phone_e164, NULL,
  reservation_date, arrival_time, arrival_time_label,
  strftime('%Y-%m-%dT%H:%M:00.000Z', datetime(reservation_date || ' ' || arrival_time || ':00', '-5 hours', '-30 minutes')),
  strftime('%Y-%m-%dT%H:%M:00.000Z', datetime(reservation_date || ' ' || arrival_time || ':00', '-5 hours', '-30 minutes', '+90 minutes')),
  90, 0, 1,
  guests, occasion, seating, arrangements, notes, status, 1,
  admin_note, NULL, NULL,
  CASE WHEN status IN ('confirmed', 'completed') THEN updated_at ELSE NULL END,
  CASE WHEN status = 'declined' THEN updated_at ELSE NULL END,
  CASE WHEN status = 'cancelled' THEN updated_at ELSE NULL END,
  CASE WHEN status = 'completed' THEN updated_at ELSE NULL END,
  created_at, updated_at
FROM reservations;

DROP TABLE reservations;
ALTER TABLE reservations_new RENAME TO reservations;

-- 12. Physical table allocations (one row per physical table per active occupied interval)
CREATE TABLE IF NOT EXISTS reservation_allocations (
  id TEXT PRIMARY KEY,
  reservation_id TEXT NOT NULL,
  table_id TEXT NOT NULL,
  start_utc TEXT NOT NULL,
  end_utc TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'released')),
  created_at TEXT NOT NULL,
  released_at TEXT,
  FOREIGN KEY (reservation_id) REFERENCES reservations (id) ON DELETE CASCADE,
  FOREIGN KEY (table_id) REFERENCES dining_tables (id) ON DELETE RESTRICT
);

-- 13. Reservation status & audit history
CREATE TABLE IF NOT EXISTS reservation_events (
  id TEXT PRIMARY KEY,
  reservation_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  from_status TEXT,
  to_status TEXT,
  actor_user_id TEXT,
  actor_role TEXT NOT NULL,
  summary TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (reservation_id) REFERENCES reservations (id) ON DELETE CASCADE,
  FOREIGN KEY (actor_user_id) REFERENCES users (id) ON DELETE SET NULL
);

INSERT OR IGNORE INTO reservation_events (
  id, reservation_id, event_type, from_status, to_status, actor_user_id, actor_role, summary, created_at
)
SELECT
  'legacy-evt-' || id, id, 'legacy_migrated', NULL, status, NULL, 'system',
  'Preserved historical reservation from schema v2 (original channel unknown).',
  updated_at
FROM reservations;

-- 14. Scoped idempotency store for safe retries & double-tap protection
CREATE TABLE IF NOT EXISTS idempotency_keys (
  scope_key TEXT NOT NULL,
  idem_key TEXT NOT NULL,
  request_digest TEXT NOT NULL,
  reservation_id TEXT NOT NULL,
  response_status INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  PRIMARY KEY (scope_key, idem_key),
  FOREIGN KEY (reservation_id) REFERENCES reservations (id) ON DELETE CASCADE
);

-- 15. Revocable, expiring guest receipt capability digests (never stores raw tokens)
CREATE TABLE IF NOT EXISTS guest_access_tokens (
  id TEXT PRIMARY KEY,
  reservation_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  scope TEXT NOT NULL DEFAULT 'receipt' CHECK (scope IN ('receipt', 'manage')),
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL,
  last_used_at TEXT,
  FOREIGN KEY (reservation_id) REFERENCES reservations (id) ON DELETE CASCADE
);

-- 16. Durable transactional notification outbox
CREATE TABLE IF NOT EXISTS notification_outbox (
  id TEXT PRIMARY KEY,
  event_key TEXT NOT NULL UNIQUE,
  reservation_id TEXT,
  channel TEXT NOT NULL CHECK (channel IN ('email', 'internal_inbox')),
  recipient TEXT NOT NULL,
  template TEXT NOT NULL,
  subject TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed', 'cancelled')),
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 5,
  next_attempt_at TEXT NOT NULL,
  last_error TEXT,
  sent_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (reservation_id) REFERENCES reservations (id) ON DELETE SET NULL
);

-- 17. Indexes (recreate indexes dropped by table rebuilds + new operational indexes)
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions (expires_at);
CREATE INDEX IF NOT EXISTS idx_password_resets_user_id ON password_resets (user_id);
CREATE INDEX IF NOT EXISTS idx_reservations_user_created ON reservations (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reservations_status_date ON reservations (status, reservation_date);
CREATE INDEX IF NOT EXISTS idx_reservations_date_start ON reservations (reservation_date, start_utc);
CREATE INDEX IF NOT EXISTS idx_reservations_source_status ON reservations (source_channel, status);
CREATE INDEX IF NOT EXISTS idx_reservations_ref_lower ON reservations (LOWER(reference_code));
CREATE INDEX IF NOT EXISTS idx_allocations_table_active_interval ON reservation_allocations (table_id, status, start_utc, end_utc);
CREATE INDEX IF NOT EXISTS idx_allocations_reservation ON reservation_allocations (reservation_id);
CREATE INDEX IF NOT EXISTS idx_reservation_events_res_time ON reservation_events (reservation_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_exceptions_date ON service_exceptions (exception_date);
CREATE INDEX IF NOT EXISTS idx_guest_tokens_res ON guest_access_tokens (reservation_id);
CREATE INDEX IF NOT EXISTS idx_outbox_pending ON notification_outbox (status, next_attempt_at);
CREATE INDEX IF NOT EXISTS idx_menu_items_category_sort ON menu_items (category, sort_order);
CREATE INDEX IF NOT EXISTS idx_menu_items_pub_cat_sort ON menu_items (approved, is_available, category, sort_order);
CREATE INDEX IF NOT EXISTS idx_gallery_photos_category_sort ON gallery_photos (category, sort_order);
CREATE INDEX IF NOT EXISTS idx_gallery_pub_sort ON gallery_photos (source_status, sort_order);
CREATE INDEX IF NOT EXISTS idx_media_assets_status ON media_assets (approval_status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_media_placements_surface ON media_placements (surface, sort_order);
CREATE INDEX IF NOT EXISTS idx_faqs_published_sort ON faqs (is_published, sort_order);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs (created_at DESC);
