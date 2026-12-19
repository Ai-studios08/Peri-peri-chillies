import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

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
  return { counts, fkIssuesCount: fkIssues.length, integrity: integrity?.integrity_check };
}

function main() {
  const backupArg = process.argv[2];
  const targetArg = process.argv[3];
  if (!backupArg || !targetArg) {
    console.error('Usage: node scripts/restore-db.mjs <backup.sqlite> <restore-target.sqlite>');
    process.exit(1);
  }

  const backupPath = path.resolve(backupArg);
  const targetPath = path.resolve(targetArg);

  if (!fs.existsSync(backupPath)) {
    throw new Error(`Backup file not found: ${backupPath}`);
  }
  if (fs.existsSync(targetPath)) {
    throw new Error(`Refusing to overwrite existing target file: ${targetPath}`);
  }

  const manifestPath = `${backupPath}.manifest.json`;
  const manifest = fs.existsSync(manifestPath)
    ? JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    : null;

  const bytes = fs.readFileSync(backupPath);
  const actualSha = crypto.createHash('sha256').update(bytes).digest('hex');
  if (manifest && manifest.sha256 !== actualSha) {
    throw new Error('Backup SHA-256 checksum mismatch against manifest.');
  }

  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.copyFileSync(backupPath, targetPath);

  const db = new DatabaseSync(targetPath);
  try {
    db.exec('PRAGMA foreign_keys = ON;');
    const stats = collectStats(db);
    if (stats.integrity !== 'ok') {
      throw new Error(`Restored DB failed integrity_check: ${stats.integrity}`);
    }
    if (stats.fkIssuesCount > 0) {
      throw new Error(`Restored DB failed foreign_key_check: ${stats.fkIssuesCount} issue(s)`);
    }

    const mismatches = [];
    if (manifest?.counts) {
      for (const [table, expected] of Object.entries(manifest.counts)) {
        if (stats.counts[table] !== expected) {
          mismatches.push({ table, expected, actual: stats.counts[table] });
        }
      }
    }
    if (mismatches.length > 0) {
      throw new Error(`Restored DB row count mismatch: ${JSON.stringify(mismatches)}`);
    }

    console.log(`Restore verified cleanly into ${targetPath}`);
    console.log(JSON.stringify({ integrity: stats.integrity, fkIssuesCount: stats.fkIssuesCount, counts: stats.counts }));
  } finally {
    db.close();
  }
}

main();
