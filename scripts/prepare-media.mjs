import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import path from 'node:path';
import { loadLocalEnv, openDatabase } from '../db/migrate.mjs';
import { prepareVariants } from '../lib/media/variants.mjs';

loadLocalEnv();
const root = path.resolve(process.env.MEDIA_ORIGINALS_DIR || '.data/media-originals');
const { db } = openDatabase();
try {
  const assets = db.prepare('SELECT * FROM media_assets').all();
  for (const asset of assets) {
    const key = asset.storage_key;
    const source = key
      ? path.join(root, (await fs.readdir(root))
          .find(file => file.startsWith(key + '.')) || 'missing')
      : path.join('media', 'legacy', path.basename(asset.original_filename));
    const bytes = await fs.readFile(source);
    if (!key && crypto.createHash('sha256').update(bytes).digest('hex') !== asset.sha256) {
      throw new Error('Source version mismatch for ' + asset.id);
    }
    await prepareVariants(root, bytes, asset.sha256, asset.width);
    console.log('Ready', asset.id);
  }
} finally {
  db.close();
}
