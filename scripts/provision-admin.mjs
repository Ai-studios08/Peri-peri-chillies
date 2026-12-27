import crypto from 'node:crypto';
import { loadLocalEnv, openDatabase, runMigrations } from '../db/migrate.mjs';

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LEN = 64;

function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const derived = crypto.scryptSync(password, salt, KEY_LEN, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
  });
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString('hex')}$${derived.toString('hex')}`;
}

async function provisionPostgres({ email, password, name, role }) {
  const { Client } = await import('pg');
  const config = process.env.AMPLIFY_BACKEND_BRANCH_ARN || process.env.AMPLIFY_DATABASE_HOST
    ? await (await import('@aws-amplifygen3/db-js')).createDatabaseConnector().pgConfig()
    : { connectionString: process.env.DATABASE_URL };
  const client = new Client(config);
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT id FROM cafe.cafe_settings WHERE id = 1 FOR UPDATE');
    const now = new Date().toISOString();
    const result = await client.query(`
      INSERT INTO cafe.users (id, email, name, password_hash, role, is_active, session_version, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, 1, 1, $6, $6)
      ON CONFLICT (email) DO UPDATE SET
        name = excluded.name, password_hash = excluded.password_hash, role = excluded.role,
        is_active = 1, session_version = users.session_version + 1, updated_at = excluded.updated_at
      RETURNING id
    `, [crypto.randomUUID(), email, name, hashPassword(password), role, now]);
    const id = result.rows[0].id;
    await client.query('DELETE FROM cafe.sessions WHERE user_id = $1', [id]);
    await client.query('DELETE FROM cafe.password_resets WHERE user_id = $1', [id]);
    await client.query(`
      INSERT INTO cafe.audit_logs (id, actor_user_id, actor_email, action, entity_type, entity_id, summary, created_at)
      VALUES ($1, NULL, 'cli:admin-provision', 'admin.provision', 'user', $2, $3, $4)
    `, [crypto.randomUUID(), id, 'Provisioned active ' + role + ' account via CLI', now]);
    await client.query('COMMIT');
    console.log('Account ready in PostgreSQL, role=' + role);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    await client.end();
  }
}

async function main() {
  // Never reuse SQLite admin credentials for a cloud account.
  const pg = process.env.DATABASE_URL || process.env.AMPLIFY_BACKEND_BRANCH_ARN || process.env.AMPLIFY_DATABASE_HOST;
  if (!pg) loadLocalEnv();
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  const name = (process.env.ADMIN_NAME || 'Cafe Admin').trim();
  const role = (process.env.ADMIN_ROLE || 'admin').trim().toLowerCase();

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error('Error: Set a valid ADMIN_EMAIL environment variable.');
    process.exit(1);
  }
  if (password.length < 10) {
    console.error('Error: Set ADMIN_PASSWORD with at least 10 characters.');
    process.exit(1);
  }
  if (name.length < 2) {
    console.error('Error: ADMIN_NAME must be at least 2 characters.');
    process.exit(1);
  }
  if (role !== 'admin' && role !== 'staff') {
    console.error('Error: ADMIN_ROLE must be admin or staff.');
    process.exit(1);
  }

  if (pg) return provisionPostgres({ email, password, name, role });

  const { db, dbPath } = openDatabase();
  try {
    runMigrations(db);
    const now = new Date().toISOString();
    const passwordHash = hashPassword(password);

    db.exec('BEGIN IMMEDIATE;');
    try {
      const existing = db
        .prepare('SELECT id, role FROM users WHERE email = ?')
        .get(email);

      let userId;
      let action;
      if (existing) {
        userId = existing.id;
        action = 'admin.provision.update';
        db.prepare(`
          UPDATE users
          SET name = ?, password_hash = ?, role = ?, is_active = 1,
              session_version = session_version + 1, updated_at = ?
          WHERE id = ?
        `).run(name, passwordHash, role, now, userId);
        db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
      } else {
        userId = crypto.randomUUID();
        action = 'admin.provision.create';
        db.prepare(`
          INSERT INTO users (id, email, name, phone_e164, password_hash, role, is_active, session_version, created_at, updated_at)
          VALUES (?, ?, ?, NULL, ?, ?, 1, 1, ?, ?)
        `).run(userId, email, name, passwordHash, role, now, now);
      }

      db.prepare(`
        INSERT INTO audit_logs (id, actor_user_id, actor_email, action, entity_type, entity_id, summary, created_at)
        VALUES (?, NULL, 'cli:admin-provision', ?, 'user', ?, ?, ?)
      `).run(
        crypto.randomUUID(),
        action,
        userId,
        `Provisioned active ${role} account via CLI`,
        now,
      );

      db.exec('COMMIT;');
      console.log(`Account ready (${action}, role=${role}) in ${dbPath}`);
    } catch (error) {
      db.exec('ROLLBACK;');
      throw error;
    }
  } finally {
    db.close();
  }
}

main().catch(error => {
  console.error('Provisioning failed:', error.code || error.name);
  process.exitCode = 1;
});
