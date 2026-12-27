import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { runMigrations } from '../db/migrate.mjs';

interface GlobalWithDb {
  __periiDb?: DatabaseSync;
  __periiDbPath?: string;
}

const g = globalThis as unknown as GlobalWithDb;

const ROOT_DIR = process.cwd();

export function resolveDbPath(explicitPath?: string): string {
  const configured =
    explicitPath || process.env.DATABASE_PATH || '.data/perii-chillies.sqlite';
  return path.isAbsolute(configured)
    ? configured
    : path.resolve(ROOT_DIR, configured);
}

/**
 * Returns the shared SQLite handle using the single authoritative migration runner.
 * No implicit sample menu, gallery, or test inventory data is ever seeded at runtime.
 */
export function getSqliteDb(): DatabaseSync {
  if (process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.AMPLIFY_BACKEND_BRANCH_ARN) throw new Error('Local SQLite unavailable in Amplify');
  const targetPath = resolveDbPath();
  if (g.__periiDb && g.__periiDbPath === targetPath) {
    return g.__periiDb;
  }

  if (g.__periiDb) {
    try {
      g.__periiDb.close();
    } catch {
      // Ignore close error when switching isolated test databases
    }
  }

  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  const db = new DatabaseSync(targetPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');

  runMigrations(db, { migrationsDir: path.join(ROOT_DIR, 'db', 'migrations') });

  g.__periiDb = db;
  g.__periiDbPath = targetPath;
  return db;
}

export function closeDbForTests(): void {
  if (g.__periiDb) {
    g.__periiDb.close();
    g.__periiDb = undefined;
    g.__periiDbPath = undefined;
  }
}
