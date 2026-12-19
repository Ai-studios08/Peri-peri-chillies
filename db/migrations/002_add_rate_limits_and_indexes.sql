CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  reset_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions (expires_at);
CREATE INDEX IF NOT EXISTS idx_password_resets_user_id ON password_resets (user_id);
CREATE INDEX IF NOT EXISTS idx_reservations_user_created ON reservations (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reservations_status_date ON reservations (status, reservation_date);
CREATE INDEX IF NOT EXISTS idx_menu_items_category_sort ON menu_items (category, sort_order);
CREATE INDEX IF NOT EXISTS idx_gallery_photos_category_sort ON gallery_photos (category, sort_order);
CREATE INDEX IF NOT EXISTS idx_faqs_published_sort ON faqs (is_published, sort_order);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs (created_at DESC);
