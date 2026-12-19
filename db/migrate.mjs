import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

export function resolveDatabasePath(explicitPath) {
  const configured = explicitPath || process.env.DATABASE_PATH || '.data/perii-chillies.sqlite';
  return path.isAbsolute(configured)
    ? configured
    : path.resolve(ROOT_DIR, configured);
}

export function openDatabase(explicitPath) {
  const dbPath = resolveDatabasePath(explicitPath);
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');
  return { db, dbPath };
}

export function runMigrations(db, options = {}) {
  const maxVersion = options.maxVersion ?? Number.POSITIVE_INFINITY;
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const appliedRows = db.prepare('SELECT version FROM schema_migrations').all();
  const applied = new Set(appliedRows.map((row) => Number(row.version)));

  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((file) => /^\d+_.+\.sql$/.test(file))
    .sort((a, b) => Number.parseInt(a, 10) - Number.parseInt(b, 10));

  const appliedNow = [];

  for (const file of files) {
    const version = Number.parseInt(file.split('_')[0], 10);
    if (applied.has(version) || version > maxVersion) {
      continue;
    }

    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    db.exec('BEGIN IMMEDIATE;');
    try {
      db.exec(sql);
      db.prepare(
        'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)',
      ).run(version, file, new Date().toISOString());
      db.exec('COMMIT;');
      appliedNow.push(file);
    } catch (error) {
      db.exec('ROLLBACK;');
      throw error;
    }
  }

  return appliedNow;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const { db, dbPath } = openDatabase();
  try {
    const applied = runMigrations(db);
    if (applied.length === 0) {
      console.log(`Database up to date at ${dbPath}`);
    } else {
      console.log(`Applied ${applied.length} migration(s) to ${dbPath}: ${applied.join(', ')}`);
    }
  } finally {
    db.close();
  }
}
