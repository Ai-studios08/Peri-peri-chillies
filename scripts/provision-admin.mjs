import crypto from 'node:crypto';
import { openDatabase, runMigrations } from '../db/migrate.mjs';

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

function main() {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  const name = (process.env.ADMIN_NAME || 'Cafe Admin').trim();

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
          SET name = ?, password_hash = ?, role = 'admin', is_active = 1,
              session_version = session_version + 1, updated_at = ?
          WHERE id = ?
        `).run(name, passwordHash, now, userId);
        // Revoke any old sessions so updated credentials/role apply immediately
        db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
      } else {
        userId = crypto.randomUUID();
        action = 'admin.provision.create';
        db.prepare(`
          INSERT INTO users (id, email, name, phone_e164, password_hash, role, is_active, session_version, created_at, updated_at)
          VALUES (?, ?, ?, NULL, ?, 'admin', 1, 1, ?, ?)
        `).run(userId, email, name, passwordHash, now, now);
      }

      db.prepare(`
        INSERT INTO audit_logs (id, actor_user_id, actor_email, action, entity_type, entity_id, summary, created_at)
        VALUES (?, NULL, 'cli:admin-provision', ?, 'user', ?, ?, ?)
      `).run(
        crypto.randomUUID(),
        action,
        userId,
        `Provisioned active admin account for ${email} via CLI`,
        now,
      );

      db.exec('COMMIT;');
      console.log(`Admin account ready (${action}) for ${email} in ${dbPath}`);
    } catch (error) {
      db.exec('ROLLBACK;');
      throw error;
    }
  } finally {
    db.close();
  }
}

main();
