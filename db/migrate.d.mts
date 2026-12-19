import type { DatabaseSync } from 'node:sqlite';

export interface RunMigrationsOptions {
  maxVersion?: number;
  migrationsDir?: string;
}

export function loadLocalEnv(rootDir?: string): void;
export function resolveDatabasePath(explicitPath?: string): string;
export function openDatabase(explicitPath?: string): {
  db: DatabaseSync;
  dbPath: string;
};
export function runMigrations(
  db: DatabaseSync,
  options?: RunMigrationsOptions,
): string[];
