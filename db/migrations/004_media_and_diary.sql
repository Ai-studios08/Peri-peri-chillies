-- Preserve approvals, original IDs and custom alt text. Repair only the v3 seed placeholders.
ALTER TABLE media_assets ADD COLUMN source_kind TEXT NOT NULL DEFAULT 'unverified';
ALTER TABLE media_assets ADD COLUMN provider_model TEXT;
ALTER TABLE media_assets ADD COLUMN reference_permission TEXT;
ALTER TABLE media_assets ADD COLUMN focal_x REAL NOT NULL DEFAULT 0.5 CHECK(focal_x BETWEEN 0 AND 1);
ALTER TABLE media_assets ADD COLUMN focal_y REAL NOT NULL DEFAULT 0.5 CHECK(focal_y BETWEEN 0 AND 1);
CREATE INDEX idx_diary_day_time ON reservations(reservation_date, start_utc, created_at DESC);
CREATE INDEX idx_active_intervals ON reservation_allocations(end_utc, start_utc, table_id) WHERE status='active';
CREATE INDEX idx_media_menu ON menu_items(asset_id);
CREATE INDEX idx_media_gallery ON gallery_photos(asset_id);
CREATE INDEX idx_media_surface_asset ON media_placements(asset_id);

UPDATE media_assets SET width=1264, height=848, byte_size=264428,
  sha256='10de8cb2f7c8d1059eeb78228958944aaa2939a067c88212808f99fae8504316', source_kind='illustration',
  reference_permission='No provider upload permission recorded'
WHERE original_filename='celebration-table.webp' AND sha256='legacy-local' AND storage_key IS NULL;
UPDATE media_assets SET width=1376, height=768, byte_size=110158,
  sha256='2af0fa338e5cec8c9a16f7f45eed092d3ec3fa6786b28c340904549bb5c5673a', source_kind='illustration',
  reference_permission='No provider upload permission recorded'
WHERE original_filename='hero-cafe-spread.webp' AND sha256='legacy-local' AND storage_key IS NULL;
UPDATE media_assets SET width=1264, height=848, byte_size=198636,
  sha256='306c3783f673d0a970bd6dde7f010d6dadae571fd2cc6db2aef70b73dfaa373b', source_kind='illustration',
  reference_permission='No provider upload permission recorded'
WHERE original_filename='lifestyle-hangout.webp' AND sha256='legacy-local' AND storage_key IS NULL;
UPDATE media_assets SET width=1200, height=896, byte_size=96942,
  sha256='8c16252e6dc01077eccae0ac4bd01c7cdfc8cf6b32a47ca0ac2fafc136dfd82f', source_kind='illustration',
  reference_permission='No provider upload permission recorded'
WHERE original_filename='menu-cappuccino.webp' AND sha256='legacy-local' AND storage_key IS NULL;
UPDATE media_assets SET width=1200, height=896, byte_size=126210,
  sha256='a362373a44820cc84ed9cf2389aba9689b16e7ded00d4f41268fbbf156e6df2d', source_kind='illustration',
  reference_permission='No provider upload permission recorded'
WHERE original_filename='menu-fries.webp' AND sha256='legacy-local' AND storage_key IS NULL;
UPDATE media_assets SET width=1200, height=896, byte_size=88182,
  sha256='29308134b17282b34c7bc74fbbec93236b0a02e46657ba9745d354f19a396a9d', source_kind='illustration',
  reference_permission='No provider upload permission recorded'
WHERE original_filename='menu-iced-coffee.webp' AND sha256='legacy-local' AND storage_key IS NULL;
UPDATE media_assets SET width=1200, height=896, byte_size=122178,
  sha256='f183bc8ff0d02cb382d57584aa06fe397196aa0716792093b6d8d4eca8aa49a2', source_kind='illustration',
  reference_permission='No provider upload permission recorded'
WHERE original_filename='menu-paneer.webp' AND sha256='legacy-local' AND storage_key IS NULL;
UPDATE media_assets SET width=1200, height=896, byte_size=115376,
  sha256='24a8a9a3b729930e813838eafe56660254953351be0f96608351197a4947073b', source_kind='illustration',
  reference_permission='No provider upload permission recorded'
WHERE original_filename='menu-pasta.webp' AND sha256='legacy-local' AND storage_key IS NULL;
UPDATE media_assets SET width=1200, height=896, byte_size=160858,
  sha256='2d72f96fcffcec9297d57a787eea0a22ca9a3f011f5287faf0a7f7f740e985e3', source_kind='illustration',
  reference_permission='No provider upload permission recorded'
WHERE original_filename='menu-sandwich.webp' AND sha256='legacy-local' AND storage_key IS NULL;
UPDATE media_assets SET width=1200, height=896, byte_size=108698,
  sha256='9ed91458cb63ff38e9e5779a895cbde502bc28de53243e7d9b3e9d67b1f556d2', source_kind='illustration',
  reference_permission='No provider upload permission recorded'
WHERE original_filename='menu-wrap.webp' AND sha256='legacy-local' AND storage_key IS NULL;

UPDATE menu_items SET asset_id=(SELECT id FROM media_assets WHERE derivative_path=image LIMIT 1)
WHERE asset_id IS NULL AND image LIKE '/images/%';
UPDATE gallery_photos SET asset_id=(SELECT id FROM media_assets WHERE derivative_path=src LIMIT 1)
WHERE asset_id IS NULL AND src LIKE '/images/%';
UPDATE media_assets SET derivative_path='/api/media/' || id
WHERE source_kind='illustration' AND storage_key IS NULL;
UPDATE menu_items SET image='/api/media/' || asset_id WHERE asset_id IS NOT NULL;
UPDATE gallery_photos SET (src,width,height)=(SELECT derivative_path,width,height FROM media_assets WHERE id=asset_id)
WHERE asset_id IS NOT NULL AND EXISTS (SELECT 1 FROM media_assets WHERE id=asset_id AND derivative_path IS NOT NULL);
