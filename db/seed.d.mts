import type { DatabaseSync } from 'node:sqlite';

export function bootstrapDatabase(db: DatabaseSync): void;
export function seedDatabase(db: DatabaseSync): void;
