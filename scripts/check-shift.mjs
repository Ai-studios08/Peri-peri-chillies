import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { loadLocalEnv, resolveDatabasePath } from '../db/migrate.mjs';
import { variantPath } from '../lib/media/variants.mjs';

// Local scheduled probe. Do not expose diary counts or filesystem paths over HTTP.
loadLocalEnv();
const result = { database: false, media: false, backup: false };
const media = path.resolve(process.env.MEDIA_ORIGINALS_DIR || '.data/media-originals');
const now = Date.now();
let db;
try {
  db = new DatabaseSync(resolveDatabasePath(), { readOnly: true });
  const day = new Date(now + 330 * 60_000).toISOString().slice(0, 10);
  const count = (query, ...args) => db.prepare(query).get(...args).n;
  result.pending = count("SELECT count(*) n FROM reservations WHERE status='pending' AND reservation_date>=?", day);
  result.unallocated = count(`SELECT count(*) n FROM reservations r WHERE r.status='confirmed'
    AND reservation_date>=? AND NOT EXISTS (SELECT 1 FROM reservation_allocations a
      WHERE a.reservation_id=r.id AND a.status='active')`, day);
  result.failedMail = count("SELECT count(*) n FROM notification_outbox WHERE status='failed'");
  result.lateMail = count("SELECT count(*) n FROM notification_outbox WHERE status='pending' AND next_attempt_at<?",
    new Date(now - 10 * 60_000).toISOString());
  result.database = true;
  fs.accessSync(media, fs.constants.R_OK | fs.constants.W_OK);
  for (const row of db.prepare("SELECT width,sha256 FROM media_assets WHERE approval_status='approved'").iterate()) {
    for (const format of ['avif', 'webp']) {
      const file = variantPath(media, row.sha256, Number(row.width), format);
      fs.accessSync(file, fs.constants.R_OK);
      if (!fs.statSync(file).size) throw Error('Missing media');
    }
  }
  result.media = true;
} catch {
  // Emit only the failed stage, never errors containing paths or booking data.
} finally {
  db?.close();
}
try {
  const snapshot = path.resolve(process.argv[2]);
  const info = JSON.parse(fs.readFileSync(snapshot + '.manifest.json', 'utf8'));
  const age = now - Date.parse(info.createdAt);
  result.backup = info.integrity === 'ok' && info.fkIssuesCount === 0 &&
    info.byteSize === fs.statSync(snapshot).size && age >= 0 && age < 26 * 3600_000;
} catch {
  result.backup = false;
}
console.log(JSON.stringify(result));
if (!result.database || !result.media || !result.backup ||
    result.lateMail || result.failedMail || result.unallocated) process.exitCode = 1;
