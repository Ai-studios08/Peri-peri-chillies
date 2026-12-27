import { AsyncLocalStorage } from 'node:async_hooks';
import type { SQLInputValue } from 'node:sqlite';
import { createDatabaseConnector } from '@aws-amplifygen3/db-js';
import { Pool, type PoolClient } from 'pg';
import { getSqliteDb } from './sqlite';

export { getSqliteDb, resolveDbPath, closeDbForTests } from './sqlite';

type Row = Record<string, unknown>;
type Values = SQLInputValue[];
type Query = (sql: string, args: Values) => Promise<{ rows: Row[]; changes: number }>;

function database(query: Query) {
  return {
    prepare(sql: string) {
      return {
        async all(...args: Values) { return (await query(sql, args)).rows; },
        async get(...args: Values): Promise<Row | undefined> { return (await query(sql, args)).rows[0]; },
        async run(...args: Values) { return { changes: (await query(sql, args)).changes }; },
      };
    },
  };
}

export type Database = ReturnType<typeof database>;

const state = globalThis as typeof globalThis & {
  cafePool?: Promise<Pool>;
  cafeTx?: AsyncLocalStorage<Database>;
  sqliteQueue?: Promise<void>;
};
const context = state.cafeTx ??= new AsyncLocalStorage<Database>();

function isPostgresConfigured() {
  return Boolean(process.env.AMPLIFY_BACKEND_BRANCH_ARN || process.env.AMPLIFY_DATABASE_HOST ||
    process.env.DATABASE_URL || process.env.AWS_LAMBDA_FUNCTION_NAME);
}

async function openPool() {
  const config = process.env.AMPLIFY_BACKEND_BRANCH_ARN || process.env.AMPLIFY_DATABASE_HOST
    ? await createDatabaseConnector().pgConfig()
    : { connectionString: process.env.DATABASE_URL };
  if ('connectionString' in config && !config.connectionString) {
    throw new Error('Enable the Amplify database backend before deployment.');
  }
  const pool = new Pool({
    ...config, max: 3, idleTimeoutMillis: 10000, connectionTimeoutMillis: 15000,
    onConnect: async client => { await client.query('SET search_path TO cafe, pg_catalog'); },
  });
  pool.on('error', error => console.error('Idle PostgreSQL connection closed', error.name));
  return pool;
}

function getPool() {
  return state.cafePool ??= openPool().catch(error => {
    state.cafePool = undefined;
    throw error;
  });
}

// Only application SQL templates use ? placeholders. Values always travel separately.
function postgres(client?: PoolClient) {
  return database(async (sql, args) => {
    let index = 0;
    const text = sql.replace(/\?/g, () => '$' + ++index)
      .replaceAll('instr(', 'strpos(')
      .replace('json_group_array(a.table_id)', 'json_agg(a.table_id)::text');
    const connection = client ?? await getPool();
    const result = await connection.query(text, args);
    return { rows: result.rows, changes: result.rowCount ?? 0 };
  });
}

// A local SQLite connection cannot interleave other requests during an async transaction.
async function exclusive<T>(fn: () => Promise<T>): Promise<T> {
  const previous = state.sqliteQueue;
  let release!: () => void;
  state.sqliteQueue = new Promise(resolve => { release = resolve; });
  await previous;
  try { return await fn(); } finally { release(); }
}

function sqlite(inTransaction = false) {
  return database((sql, args) => {
    const execute = async () => {
      const stmt = getSqliteDb().prepare(sql);
      if (/^\s*(SELECT|WITH)\b|\bRETURNING\b/i.test(sql)) {
        return { rows: stmt.all(...args), changes: 0 };
      }
      return { rows: [], changes: Number(stmt.run(...args).changes) };
    };
    return inTransaction ? execute() : exclusive(execute);
  });
}

export function getDb(): Database {
  return context.getStore() ?? (isPostgresConfigured() ? postgres() : sqlite());
}

export async function runInTransaction<T>(
  fn: (db: Database) => Promise<T>, transaction?: Database,
): Promise<T> {
  const current = transaction ?? context.getStore();
  if (current) return fn(current);
  if (!isPostgresConfigured()) {
    return exclusive(async () => {
      const handle = getSqliteDb();
      const db = sqlite(true);
      handle.exec('BEGIN IMMEDIATE');
      try {
        const result = await context.run(db, fn, db);
        handle.exec('COMMIT');
        return result;
      } catch (error) {
        handle.exec('ROLLBACK');
        throw error;
      }
    });
  }

  const pool = await getPool();
  const client = await pool.connect();
  let discard = false;
  try {
    await client.query('BEGIN');
    // Serialize capacity checks and writes across independent Amplify instances.
    await client.query('SELECT id FROM cafe.cafe_settings WHERE id = 1 FOR UPDATE');
    const db = postgres(client);
    const result = await context.run(db, fn, db);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try { await client.query('ROLLBACK'); } catch { discard = true; }
    throw error;
  } finally {
    client.release(discard);
  }
}

export async function closePostgresForTests() {
  const pool = await state.cafePool;
  state.cafePool = undefined;
  await pool?.end();
}
