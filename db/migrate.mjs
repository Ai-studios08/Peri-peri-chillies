import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

/**
 * Loads key=value pairs from .env.local / .env for standalone Node CLI scripts
 * without overriding variables already supplied in process.env.
 */
export function loadLocalEnv(rootDir = ROOT_DIR) {
  for (const filename of ['.env.local', '.env']) {
    const filePath = path.join(rootDir, filename);
    if (!fs.existsSync(filePath)) continue;
    const raw = fs.readFileSync(filePath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      if (!key || Object.prototype.hasOwnProperty.call(process.env, key)) continue;
      let val = trimmed.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      process.env[key] = val;
    }
  }
}

export function resolveDatabasePath(explicitPath) {
  if (!explicitPath && (process.env.DATABASE_URL || process.env.AMPLIFY_BACKEND_BRANCH_ARN || process.env.AMPLIFY_DATABASE_HOST)) {
    throw new Error('This maintenance command only supports local SQLite. See docs/AMPLIFY.md for PostgreSQL.');
  }
  const configured =
    explicitPath || process.env.DATABASE_PATH || '.data/perii-chillies.sqlite';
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
  const migrationsDir = options.migrationsDir || MIGRATIONS_DIR;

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
    .readdirSync(migrationsDir)
    .filter((file) => /^\d+_.+\.sql$/.test(file))
    .sort((a, b) => Number.parseInt(a, 10) - Number.parseInt(b, 10));

  const appliedNow = [];

  for (const file of files) {
    const version = Number.parseInt(file.split('_')[0], 10);
    if (applied.has(version) || version > maxVersion) {
      continue;
    }

    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    const needsFkOff = /^--\s*rebuild-fk-off\b/m.test(sql);

    if (needsFkOff) {
      db.exec('PRAGMA foreign_keys = OFF;');
    }
    db.exec('BEGIN IMMEDIATE;');
    try {
      db.exec(sql);
      db.prepare(
        'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)',
      ).run(version, file, new Date().toISOString());
      if (needsFkOff) {
        const fkIssues = db.prepare('PRAGMA foreign_key_check;').all();
        if (fkIssues.length > 0) {
          throw new Error(
            `Foreign key integrity check failed in ${file}: ${JSON.stringify(fkIssues.slice(0, 5))}`,
          );
        }
      }
      db.exec('COMMIT;');
      appliedNow.push(file);
    } catch (error) {
      try {
        db.exec('ROLLBACK;');
      } catch {
        // Ignore rollback failure when SQLite already aborted transaction
      }
      throw error;
    } finally {
      if (needsFkOff) {
        db.exec('PRAGMA foreign_keys = ON;');
      }
    }
  }

  return appliedNow;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  loadLocalEnv();
  const { db, dbPath } = openDatabase();
  try {
    const applied = runMigrations(db);
    if (applied.length === 0) {
      console.log(`Database up to date at ${dbPath}`);
    } else {
      console.log(
        `Applied ${applied.length} migration(s) to ${dbPath}: ${applied.join(', ')}`,
      );
    }
  } finally {
    db.close();
  }
}
