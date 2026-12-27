import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { generateOpaqueToken, sha256Hex } from '@/lib/auth/crypto';
import { AccountRole, PermissionAction, hasPermission } from '@/lib/auth/permissions';

export const SESSION_COOKIE_NAME = 'pc_session';

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  phoneE164: string | null;
  role: AccountRole;
  isActive: boolean;
  sessionVersion: number;
}

export interface ActiveSession {
  sessionId: string;
  expiresAt: string;
  user: SessionUser;
}

function getSessionTtlMs(): number {
  const rawHours = Number.parseFloat(process.env.SESSION_TTL_HOURS || '24');
  const safeHours =
    Number.isFinite(rawHours) && rawHours > 0 && rawHours <= 720 ? rawHours : 24;
  return Math.round(safeHours * 60 * 60 * 1000);
}

export function shouldUseSecureCookie(): boolean {
  if (process.env.COOKIE_SECURE === 'false') return false;
  if (process.env.COOKIE_SECURE === 'true') return true;
  return process.env.NODE_ENV === 'production';
}

export async function createSessionRecord(
  userId: string,
  sessionVersion: number,
  nowMs: number = Date.now(),
): Promise<{ token: string; sessionId: string; expiresAt: string }> {
  const db = getDb();
  const token = generateOpaqueToken(32);
  const tokenHash = sha256Hex(token);
  const sessionId = crypto.randomUUID();
  const nowIso = new Date(nowMs).toISOString();
  const expiresAt = new Date(nowMs + getSessionTtlMs()).toISOString();

  // Prune expired sessions opportunistically
  await db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(nowIso);

  await db.prepare(`
    INSERT INTO sessions (
      id, token_hash, user_id, session_version, expires_at, created_at, last_seen_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(sessionId, tokenHash, userId, sessionVersion, expiresAt, nowIso, nowIso);

  return { token, sessionId, expiresAt };
}

export function setSessionCookie(
  response: NextResponse,
  token: string,
  expiresAtIso: string,
): void {
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: shouldUseSecureCookie(),
    path: '/',
    expires: new Date(expiresAtIso),
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: shouldUseSecureCookie(),
    path: '/',
    maxAge: 0,
    expires: new Date(0),
  });
}

/**
 * Resolves a raw session token against the session store. Always checks expiry, active status,
 * and session_version against the live users row so role changes, disables, and
 * password resets revoke access immediately (0 ms delay).
 */
export async function resolveSessionByToken(
  rawToken: string | undefined | null,
  nowMs: number = Date.now(),
): Promise<ActiveSession | null> {
  if (!rawToken || rawToken.length < 20) return null;
  const db = getDb();
  const tokenHash = sha256Hex(rawToken);

  const row = await db
    .prepare(`
      SELECT
        s.id AS session_id,
        s.session_version AS sess_version,
        s.expires_at AS expires_at,
        u.id AS user_id,
        u.email AS email,
        u.name AS name,
        u.phone_e164 AS phone_e164,
        u.role AS role,
        u.is_active AS is_active,
        u.session_version AS user_version
      FROM sessions s
      INNER JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ?
    `)
    .get(tokenHash) as
    | {
        session_id: string;
        sess_version: number;
        expires_at: string;
        user_id: string;
        email: string;
        name: string;
        phone_e164: string | null;
        role: string;
        is_active: number;
        user_version: number;
      }
    | undefined;

  if (!row) return null;

  const isExpired = Date.parse(row.expires_at) <= nowMs;
  const versionMismatch = row.sess_version !== row.user_version;
  const isDisabled = row.is_active !== 1;
  const invalidRole =
    row.role !== 'customer' && row.role !== 'staff' && row.role !== 'admin';

  if (isExpired || versionMismatch || isDisabled || invalidRole) {
    await db.prepare('DELETE FROM sessions WHERE id = ?').run(row.session_id);
    return null;
  }

  return {
    sessionId: row.session_id,
    expiresAt: row.expires_at,
    user: {
      id: row.user_id,
      email: row.email,
      name: row.name,
      phoneE164: row.phone_e164,
      role: row.role as AccountRole,
      isActive: true,
      sessionVersion: row.user_version,
    },
  };
}

export async function getCurrentSession(): Promise<ActiveSession | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return await resolveSessionByToken(token);
}

export async function getSessionFromRequest(req: NextRequest): Promise<ActiveSession | null> {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  return await resolveSessionByToken(token);
}

export async function revokeSessionByToken(rawToken: string | undefined | null): Promise<boolean> {
  if (!rawToken) return false;
  const db = getDb();
  const tokenHash = sha256Hex(rawToken);
  const result = await db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
  return Number(result.changes) > 0;
}

export async function revokeAllUserSessions(userId: string): Promise<void> {
  const db = getDb();
  await db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
}

export async function requireApiPermission(
  req: NextRequest,
  permission: PermissionAction,
): Promise<{ ok: true; session: ActiveSession } | { ok: false; response: NextResponse }> {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Authentication required. Please sign in.' },
        { status: 401 },
      ),
    };
  }
  if (!hasPermission(session.user.role, permission)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'You do not have permission to perform this action.' },
        { status: 403 },
      ),
    };
  }
  return { ok: true, session };
}
