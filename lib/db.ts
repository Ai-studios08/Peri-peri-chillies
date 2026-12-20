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
export function getDb(): DatabaseSync {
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

/** Supply the caller's transaction when composing several writes into one save. */
export function runInTransaction<T>(fn: (db: DatabaseSync) => T, transaction?: DatabaseSync): T {
  if (transaction) return fn(transaction);
  const db = getDb();
  db.exec('BEGIN IMMEDIATE;');
  try {
    const result = fn(db);
    db.exec('COMMIT;');
    return result;
  } catch (error) {
    try {
      db.exec('ROLLBACK;');
    } catch {
      // Transaction already rolled back by SQLite
    }
    throw error;
  }
}
