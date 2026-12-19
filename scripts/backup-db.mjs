import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { loadLocalEnv, resolveDatabasePath } from '../db/migrate.mjs';

function collectStats(db) {
  const tables = db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    )
    .all()
    .map((r) => String(r.name));

  const counts = {};
  for (const name of tables) {
    const row = db.prepare(`SELECT COUNT(*) AS c FROM "${name}"`).get();
    counts[name] = Number(row?.c ?? 0);
  }
  const fkIssues = db.prepare('PRAGMA foreign_key_check;').all();
  const integrity = db.prepare('PRAGMA integrity_check;').get();
  return { tables, counts, fkIssuesCount: fkIssues.length, integrity: integrity?.integrity_check };
}

function main() {
  loadLocalEnv();
  const targetArg = process.argv[2] || process.env.BACKUP_PATH;
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = targetArg
    ? path.resolve(targetArg)
    : path.resolve(process.cwd(), '.data', 'backups', `perii-chillies-${stamp}.sqlite`);

  fs.mkdirSync(path.dirname(backupPath), { recursive: true });
  if (fs.existsSync(backupPath)) {
    throw new Error(`Refusing to overwrite existing backup file: ${backupPath}`);
  }

  // Opening a missing path in create mode would produce a successful empty backup.
  const dbPath = resolveDatabasePath();
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    const escaped = backupPath.replace(/'/g, "''");
    db.exec(`VACUUM INTO '${escaped}'`);
    fs.chmodSync(backupPath, 0o600);
    // Count the snapshot, since the live diary may already have newer bookings.
    const snapshot = new DatabaseSync(backupPath, { readOnly: true });
    let stats;
    try {
      stats = collectStats(snapshot);
      if (!stats.tables.includes('reservations') || stats.integrity !== 'ok' || stats.fkIssuesCount) {
        throw new Error('Invalid diary snapshot');
      }
    } finally {
      snapshot.close();
    }
    const bytes = fs.readFileSync(backupPath);
    const sha256 = crypto.createHash('sha256').update(bytes).digest('hex');

    const manifest = {
      sourceDb: path.basename(dbPath),
      backupFile: path.basename(backupPath),
      createdAt: new Date().toISOString(),
      byteSize: bytes.length,
      sha256,
      ...stats,
    };

    const manifestPath = `${backupPath}.manifest.json`;
    fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, {
      encoding: 'utf8',
      mode: 0o600,
    });
    console.log(`Backup created: ${backupPath}`);
    console.log(`Manifest created: ${manifestPath}`);
    console.log(JSON.stringify({ integrity: stats.integrity, fkIssuesCount: stats.fkIssuesCount, counts: stats.counts }));
  } finally {
    db.close();
  }
}

try {
  main();
} catch {
  console.error('Backup failed. Check database access, integrity, free space and a new target path.');
  process.exitCode = 1;
}
