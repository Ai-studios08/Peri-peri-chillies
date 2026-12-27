-- Private server-only schema. Never grant the Data API access to these tables.

CREATE SCHEMA cafe;

SET LOCAL search_path TO cafe, pg_catalog;

CREATE TABLE faqs (
  id TEXT PRIMARY KEY,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_published INTEGER NOT NULL DEFAULT 1 CHECK (is_published IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  reset_at BIGINT NOT NULL
);

CREATE TABLE "users" (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  phone_e164 TEXT,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('customer', 'staff', 'admin')),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  session_version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE media_assets (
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
  updated_at TEXT NOT NULL, source_kind TEXT NOT NULL DEFAULT 'unverified', provider_model TEXT, reference_permission TEXT, focal_x DOUBLE PRECISION NOT NULL DEFAULT 0.5 CHECK(focal_x BETWEEN 0 AND 1), focal_y DOUBLE PRECISION NOT NULL DEFAULT 0.5 CHECK(focal_y BETWEEN 0 AND 1),
  FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL,
  FOREIGN KEY (approved_by) REFERENCES users (id) ON DELETE SET NULL
);

CREATE TABLE media_placements (
  id TEXT PRIMARY KEY,
  asset_id TEXT NOT NULL,
  surface TEXT NOT NULL CHECK (surface IN ('menu', 'gallery', 'hero', 'about', 'celebrations', 'auth')),
  entity_id TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  FOREIGN KEY (asset_id) REFERENCES media_assets (id) ON DELETE RESTRICT
);

CREATE TABLE "menu_items" (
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

CREATE TABLE "gallery_photos" (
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

CREATE TABLE "cafe_settings" (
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

INSERT INTO cafe_settings (id, hours_opens, hours_closes, hours_display, last_arrival, interval_minutes, phone_display, phone_e164, whatsapp_number, whatsapp_confirmed, tagline, secondary_tagline, menu_approved, venue_photos_approved, official_logo_approved, public_launch_approved, menu_pdf_url, inventory_enabled, updated_at) VALUES (1, '09:00', '23:00', 'Daily, 9:00 AM – 11:00 PM', '21:30', 30, '+91 89350 93569', '+918935093569', NULL, 0, 'A little spice. A lot of vibe.', 'Good Food. Fiery Flavours. Better Vibes.', 0, 0, 0, 0, NULL, 0, to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));

CREATE TABLE site_content (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_by TEXT,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (updated_by) REFERENCES users (id) ON DELETE SET NULL
);

INSERT INTO site_content (key, value, updated_by, updated_at) VALUES ('hero_eyebrow', 'Ashiyana · Lucknow', NULL, to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));

INSERT INTO site_content (key, value, updated_by, updated_at) VALUES ('hero_headline', 'A little spice. A lot of vibe.', NULL, to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));

INSERT INTO site_content (key, value, updated_by, updated_at) VALUES ('hero_body', 'Coffee dates, delicious bites and conversations worth staying for. Discover your next favourite hangout in Ashiyana.', NULL, to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));

INSERT INTO site_content (key, value, updated_by, updated_at) VALUES ('vibe_heading', 'Come for the food. Stay for the vibe.', NULL, to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));

INSERT INTO site_content (key, value, updated_by, updated_at) VALUES ('vibe_body', 'Set in Food Park Ashiyana opposite NABARD, Perii Chillies brings together comforting cafe plates, fresh coffee and warm, relaxed hospitality.', NULL, to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));

INSERT INTO site_content (key, value, updated_by, updated_at) VALUES ('footer_note', 'Food Park Ashiyana, opposite NABARD, Sector H, LDA Colony, Lucknow, Uttar Pradesh 226012, India.', NULL, to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));

CREATE TABLE service_hours (
  day_of_week INTEGER PRIMARY KEY CHECK (day_of_week >= 0 AND day_of_week <= 6),
  is_open INTEGER NOT NULL DEFAULT 1 CHECK (is_open IN (0, 1)),
  opens_local TEXT NOT NULL,
  closes_local TEXT NOT NULL,
  last_arrival_local TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

INSERT INTO service_hours (day_of_week, is_open, opens_local, closes_local, last_arrival_local, updated_at) VALUES (0, 1, '09:00', '23:00', '21:30', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));

INSERT INTO service_hours (day_of_week, is_open, opens_local, closes_local, last_arrival_local, updated_at) VALUES (1, 1, '09:00', '23:00', '21:30', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));

INSERT INTO service_hours (day_of_week, is_open, opens_local, closes_local, last_arrival_local, updated_at) VALUES (2, 1, '09:00', '23:00', '21:30', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));

INSERT INTO service_hours (day_of_week, is_open, opens_local, closes_local, last_arrival_local, updated_at) VALUES (3, 1, '09:00', '23:00', '21:30', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));

INSERT INTO service_hours (day_of_week, is_open, opens_local, closes_local, last_arrival_local, updated_at) VALUES (4, 1, '09:00', '23:00', '21:30', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));

INSERT INTO service_hours (day_of_week, is_open, opens_local, closes_local, last_arrival_local, updated_at) VALUES (5, 1, '09:00', '23:00', '21:30', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));

INSERT INTO service_hours (day_of_week, is_open, opens_local, closes_local, last_arrival_local, updated_at) VALUES (6, 1, '09:00', '23:00', '21:30', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));

CREATE TABLE service_exceptions (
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

CREATE TABLE booking_policies (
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

INSERT INTO booking_policies (version, slot_interval_min, dining_duration_min, turnover_buffer_min, advance_horizon_days, min_notice_min, min_party_size, max_online_party_size, cancellation_cutoff_min, allow_instant_confirmation, allow_celebration_instant, enforce_buffer_in_closing, pending_consumes_inventory, created_by, created_at) VALUES (1, 30, 90, 15, 30, 30, 1, 8, 120, 0, 0, 1, 0, NULL, to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));

CREATE TABLE dining_tables (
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

CREATE TABLE table_combinations (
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

CREATE TABLE table_combination_members (
  combination_id TEXT NOT NULL,
  table_id TEXT NOT NULL,
  PRIMARY KEY (combination_id, table_id),
  FOREIGN KEY (combination_id) REFERENCES table_combinations (id) ON DELETE CASCADE,
  FOREIGN KEY (table_id) REFERENCES dining_tables (id) ON DELETE CASCADE
);

CREATE TABLE "reservations" (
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

CREATE TABLE reservation_allocations (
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

CREATE TABLE reservation_events (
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

CREATE TABLE idempotency_keys (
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

CREATE TABLE guest_access_tokens (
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

CREATE TABLE notification_outbox (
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

CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  user_id TEXT NOT NULL,
  session_version INTEGER NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE password_resets (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  user_id TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE audit_logs (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT,
  actor_email TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  summary TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (actor_user_id) REFERENCES users (id) ON DELETE SET NULL
);

CREATE UNIQUE INDEX users_email_lower ON users (lower(email));

CREATE INDEX idx_sessions_user_id ON sessions (user_id);

CREATE INDEX idx_sessions_expires_at ON sessions (expires_at);

CREATE INDEX idx_password_resets_user_id ON password_resets (user_id);

CREATE INDEX idx_faqs_published_sort ON faqs (is_published, sort_order);

CREATE INDEX idx_audit_logs_created ON audit_logs (created_at DESC);

CREATE INDEX idx_reservations_user_created ON reservations (user_id, created_at DESC);

CREATE INDEX idx_reservations_status_date ON reservations (status, reservation_date);

CREATE INDEX idx_reservations_date_start ON reservations (reservation_date, start_utc);

CREATE INDEX idx_reservations_source_status ON reservations (source_channel, status);

CREATE INDEX idx_reservations_ref_lower ON reservations (LOWER(reference_code));

CREATE INDEX idx_allocations_table_active_interval ON reservation_allocations (table_id, status, start_utc, end_utc);

CREATE INDEX idx_allocations_reservation ON reservation_allocations (reservation_id);

CREATE INDEX idx_reservation_events_res_time ON reservation_events (reservation_id, created_at DESC);

CREATE INDEX idx_exceptions_date ON service_exceptions (exception_date);

CREATE INDEX idx_guest_tokens_res ON guest_access_tokens (reservation_id);

CREATE INDEX idx_outbox_pending ON notification_outbox (status, next_attempt_at);

CREATE INDEX idx_menu_items_category_sort ON menu_items (category, sort_order);

CREATE INDEX idx_menu_items_pub_cat_sort ON menu_items (approved, is_available, category, sort_order);

CREATE INDEX idx_gallery_photos_category_sort ON gallery_photos (category, sort_order);

CREATE INDEX idx_gallery_pub_sort ON gallery_photos (source_status, sort_order);

CREATE INDEX idx_media_assets_status ON media_assets (approval_status, created_at DESC);

CREATE INDEX idx_media_placements_surface ON media_placements (surface, sort_order);

CREATE INDEX idx_diary_day_time ON reservations(reservation_date, start_utc, created_at DESC);

CREATE INDEX idx_active_intervals ON reservation_allocations(end_utc, start_utc, table_id) WHERE status='active';

CREATE INDEX idx_media_menu ON menu_items(asset_id);

CREATE INDEX idx_media_gallery ON gallery_photos(asset_id);

CREATE INDEX idx_media_surface_asset ON media_placements(asset_id);
