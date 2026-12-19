CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  phone_e164 TEXT,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('customer', 'admin')),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  session_version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  user_id TEXT NOT NULL,
  session_version INTEGER NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS password_resets (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  user_id TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS menu_items (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  price_inr INTEGER CHECK (price_inr IS NULL OR (price_inr >= 0 AND price_inr <= 100000)),
  diet TEXT NOT NULL CHECK (diet IN ('veg', 'non-veg', 'unconfirmed')),
  image TEXT NOT NULL,
  alt TEXT NOT NULL,
  featured_on_home INTEGER NOT NULL DEFAULT 0 CHECK (featured_on_home IN (0, 1)),
  approved INTEGER NOT NULL DEFAULT 0 CHECK (approved IN (0, 1)),
  dietary_note TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS gallery_photos (
  id TEXT PRIMARY KEY,
  src TEXT NOT NULL,
  alt TEXT NOT NULL,
  caption TEXT NOT NULL,
  category TEXT NOT NULL,
  width INTEGER NOT NULL CHECK (width > 0),
  height INTEGER NOT NULL CHECK (height > 0),
  aspect_class TEXT NOT NULL,
  source_status TEXT NOT NULL CHECK (source_status IN ('illustrative-demo', 'owner-approved')),
  featured_on_home INTEGER NOT NULL DEFAULT 0 CHECK (featured_on_home IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS faqs (
  id TEXT PRIMARY KEY,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_published INTEGER NOT NULL DEFAULT 1 CHECK (is_published IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cafe_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  hours_opens TEXT NOT NULL,
  hours_closes TEXT NOT NULL,
  hours_display TEXT NOT NULL,
  last_arrival TEXT NOT NULL,
  interval_minutes INTEGER NOT NULL CHECK (interval_minutes IN (15, 30, 60)),
  phone_display TEXT NOT NULL,
  phone_e164 TEXT NOT NULL,
  whatsapp_number TEXT NOT NULL,
  whatsapp_confirmed INTEGER NOT NULL DEFAULT 0 CHECK (whatsapp_confirmed IN (0, 1)),
  allow_demo_whatsapp_preview INTEGER NOT NULL DEFAULT 1 CHECK (allow_demo_whatsapp_preview IN (0, 1)),
  tagline TEXT NOT NULL,
  secondary_tagline TEXT NOT NULL,
  menu_approved INTEGER NOT NULL DEFAULT 0 CHECK (menu_approved IN (0, 1)),
  venue_photos_approved INTEGER NOT NULL DEFAULT 0 CHECK (venue_photos_approved IN (0, 1)),
  official_logo_approved INTEGER NOT NULL DEFAULT 0 CHECK (official_logo_approved IN (0, 1)),
  demo_mode INTEGER NOT NULL DEFAULT 1 CHECK (demo_mode IN (0, 1)),
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reservations (
  id TEXT PRIMARY KEY,
  reference_code TEXT NOT NULL UNIQUE,
  user_id TEXT,
  kind TEXT NOT NULL CHECK (kind IN ('reservation', 'celebration')),
  name TEXT NOT NULL,
  phone_e164 TEXT NOT NULL,
  reservation_date TEXT NOT NULL,
  arrival_time TEXT NOT NULL,
  arrival_time_label TEXT NOT NULL,
  guests INTEGER NOT NULL CHECK (guests >= 1 AND guests <= 100),
  occasion TEXT NOT NULL,
  seating TEXT NOT NULL,
  arrangements TEXT,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'declined', 'cancelled', 'completed')),
  admin_note TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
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
