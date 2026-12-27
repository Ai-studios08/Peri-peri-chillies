import crypto from 'node:crypto';
import { getDb, runInTransaction } from '@/lib/db';
import {
  generateOpaqueToken,
  hashPassword,
  sha256Hex,
  verifyPassword,
} from '@/lib/auth/crypto';
import { AccountRole } from '@/lib/auth/permissions';

export interface SafeUserRecord {
  id: string;
  email: string;
  name: string;
  phoneE164: string | null;
  role: AccountRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuthUserRow extends SafeUserRecord {
  passwordHash: string;
  sessionVersion: number;
}

function mapSafeUser(row: Record<string, unknown>): SafeUserRecord {
  return {
    id: String(row.id),
    email: String(row.email),
    name: String(row.name),
    phoneE164: row.phone_e164 ? String(row.phone_e164) : null,
    role: row.role as AccountRole,
    isActive: Number(row.is_active) === 1,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export async function findAuthUserByEmail(email: string): Promise<AuthUserRow | null> {
  const db = getDb();
  const normalized = email.trim().toLowerCase();
  const row = await db
    .prepare('SELECT * FROM users WHERE email = ?')
    .get(normalized) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    ...mapSafeUser(row),
    passwordHash: String(row.password_hash),
    sessionVersion: Number(row.session_version),
  };
}

export async function getSafeUserById(id: string): Promise<SafeUserRecord | null> {
  const db = getDb();
  const row = await db
    .prepare(
      'SELECT id, email, name, phone_e164, role, is_active, created_at, updated_at FROM users WHERE id = ?',
    )
    .get(id) as Record<string, unknown> | undefined;
  return row ? mapSafeUser(row) : null;
}

export async function listUserPage(page = 1, search = '') {
  const current = Math.min(100000, Math.max(1, Math.floor(page) || 1));
  const query = search.trim().toLowerCase().slice(0, 160);
  const rows = await getDb().prepare(`
    SELECT id, email, name, phone_e164, role, is_active, created_at, updated_at
    FROM users WHERE ?='' OR instr(lower(name), ?) > 0 OR instr(lower(email), ?) > 0 OR instr(role, ?) > 0
    ORDER BY created_at DESC, id LIMIT 51 OFFSET ?
  `).all(query, query, query, query, (current - 1) * 50);
  return { items: rows.slice(0, 50).map(mapSafeUser), page: current, hasMore: rows.length > 50 };
}

/**
 * Self-service registration ALWAYS assigns role='customer'.
 * Rejects duplicate emails safely with code 'duplicate_email'.
 */
export async function registerCustomerAccount(input: {
  name: string;
  email: string;
  phoneE164: string | null;
  password: string;
}):
  Promise<| { ok: true; user: SafeUserRecord; sessionVersion: number }
  | { ok: false; code: 'duplicate_email' }> {
  const db = getDb();
  const normalizedEmail = input.email.trim().toLowerCase();

  const existing = await db
    .prepare('SELECT id FROM users WHERE email = ?')
    .get(normalizedEmail) as { id: string } | undefined;

  if (existing) {
    return { ok: false, code: 'duplicate_email' };
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const passwordHash = hashPassword(input.password);

  const insert = await db.prepare(`
    INSERT INTO users (
      id, email, name, phone_e164, password_hash, role, is_active,
      session_version, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, 'customer', 1, 1, ?, ?)
    ON CONFLICT DO NOTHING
  `).run(id, normalizedEmail, input.name.trim(), input.phoneE164, passwordHash, now, now);
  if (!insert.changes) return { ok: false, code: 'duplicate_email' };

  return {
    ok: true,
    user: (await getSafeUserById(id))!,
    sessionVersion: 1,
  };
}

export async function updateOwnProfile(
  userId: string,
  input: { name: string; phoneE164: string | null },
): Promise<SafeUserRecord | null> {
  const db = getDb();
  const existing = await getSafeUserById(userId);
  if (!existing) return null;
  const now = new Date().toISOString();
  await db.prepare(`
    UPDATE users
    SET name = ?, phone_e164 = ?, updated_at = ?
    WHERE id = ?
  `).run(input.name.trim(), input.phoneE164, now, userId);
  return await getSafeUserById(userId);
}

/**
 * Updates a user's role or active status with immediate session revocation.
 * Prevents demoting or disabling the last active admin account.
 */
export async function adminUpdateUserAccess(
  targetUserId: string,
  actorUserId: string,
  update: { role?: AccountRole; isActive?: boolean },
):
  Promise<| { ok: true; user: SafeUserRecord; revokedSessions: boolean }
  | { ok: false; code: 'not_found' | 'last_admin' | 'self_lockout' }> {
  return await runInTransaction(async (db) => {
    const existingRow = await db
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(targetUserId) as Record<string, unknown> | undefined;
    if (!existingRow) {
      return { ok: false, code: 'not_found' };
    }

    const currentRole = String(existingRow.role) as AccountRole;
    const currentActive = Number(existingRow.is_active) === 1;
    const nextRole = update.role ?? currentRole;
    const nextActive = update.isActive ?? currentActive;

    const losingAdminAccess =
      currentRole === 'admin' &&
      currentActive &&
      (nextRole !== 'admin' || !nextActive);

    if (losingAdminAccess) {
      if (targetUserId === actorUserId) {
        return { ok: false, code: 'self_lockout' };
      }
      const otherAdmins = await db
        .prepare(
          "SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin' AND is_active = 1 AND id != ?",
        )
        .get(targetUserId) as { cnt: number };
      if (Number(otherAdmins.cnt) < 1) {
        return { ok: false, code: 'last_admin' };
      }
    }

    const accessChanged = nextRole !== currentRole || nextActive !== currentActive;
    const now = new Date().toISOString();

    if (accessChanged) {
      await db.prepare(`
        UPDATE users
        SET role = ?, is_active = ?, session_version = session_version + 1, updated_at = ?
        WHERE id = ?
      `).run(nextRole, nextActive ? 1 : 0, now, targetUserId);
      // Immediate revocation of every active session belonging to the user
      await db.prepare('DELETE FROM sessions WHERE user_id = ?').run(targetUserId);
    }

    const updated = await db
      .prepare(
        'SELECT id, email, name, phone_e164, role, is_active, created_at, updated_at FROM users WHERE id = ?',
      )
      .get(targetUserId) as Record<string, unknown>;

    return {
      ok: true,
      user: mapSafeUser(updated),
      revokedSessions: accessChanged,
    };
  });
}

export async function createPasswordResetToken(email: string): Promise<{
  token: string;
  userId: string;
  email: string;
} | null> {
  const user = await findAuthUserByEmail(email);
  if (!user || !user.isActive) {
    return null;
  }
  const db = getDb();
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const expiresAt = new Date(nowMs + 30 * 60 * 1000).toISOString();
  const token = generateOpaqueToken(32);
  const tokenHash = sha256Hex(token);

  // Invalidate prior unused tokens for this user
  await db.prepare(
    'UPDATE password_resets SET used_at = ? WHERE user_id = ? AND used_at IS NULL',
  ).run(nowIso, user.id);

  await db.prepare(`
    INSERT INTO password_resets (id, token_hash, user_id, expires_at, used_at, created_at)
    VALUES (?, ?, ?, ?, NULL, ?)
  `).run(crypto.randomUUID(), tokenHash, user.id, expiresAt, nowIso);

  return { token, userId: user.id, email: user.email };
}

export async function consumePasswordResetToken(
  rawToken: string,
  newPassword: string,
): Promise<{ ok: true; userId: string; email: string } | { ok: false }> {
  if (!rawToken || rawToken.length < 20) {
    return { ok: false };
  }
  return await runInTransaction(async (db) => {
    const tokenHash = sha256Hex(rawToken);
    const nowIso = new Date().toISOString();
    const row = await db
      .prepare(`
        SELECT pr.id, pr.user_id, pr.expires_at, pr.used_at, u.email, u.is_active
        FROM password_resets pr
        INNER JOIN users u ON u.id = pr.user_id
        WHERE pr.token_hash = ?
      `)
      .get(tokenHash) as
      | {
          id: string;
          user_id: string;
          expires_at: string;
          used_at: string | null;
          email: string;
          is_active: number;
        }
      | undefined;

    if (
      !row ||
      row.used_at !== null ||
      row.is_active !== 1 ||
      Date.parse(row.expires_at) <= Date.now()
    ) {
      return { ok: false };
    }

    const newHash = hashPassword(newPassword);
    await db.prepare('UPDATE password_resets SET used_at = ? WHERE id = ?').run(
      nowIso,
      row.id,
    );
    await db.prepare(`
      UPDATE users
      SET password_hash = ?, session_version = session_version + 1, updated_at = ?
      WHERE id = ?
    `).run(newHash, nowIso, row.user_id);
    // Revoke all active sessions on password reset
    await db.prepare('DELETE FROM sessions WHERE user_id = ?').run(row.user_id);

    return { ok: true, userId: row.user_id, email: row.email };
  });
}

/**
 * Verifies the user's current password, stores a new scrypt hash, increments
 * session_version, and revokes all existing sessions so other devices sign out immediately.
 */
export async function changeOwnPassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
):
  Promise<| { ok: true; sessionVersion: number }
  | { ok: false; code: 'not_found' | 'invalid_current' }> {
  return await runInTransaction(async (db) => {
    const row = await db
      .prepare('SELECT id, password_hash, is_active, session_version FROM users WHERE id = ?')
      .get(userId) as
      | {
          id: string;
          password_hash: string;
          is_active: number;
          session_version: number;
        }
      | undefined;

    if (!row || row.is_active !== 1) {
      return { ok: false, code: 'not_found' };
    }
    if (!verifyPassword(currentPassword, row.password_hash)) {
      return { ok: false, code: 'invalid_current' };
    }

    const nextVersion = row.session_version + 1;
    const now = new Date().toISOString();
    await db.prepare(`
      UPDATE users
      SET password_hash = ?, session_version = ?, updated_at = ?
      WHERE id = ?
    `).run(hashPassword(newPassword), nextVersion, now, userId);
    await db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);

    return { ok: true, sessionVersion: nextVersion };
  });
}
