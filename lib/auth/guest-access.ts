import crypto from 'node:crypto';
import type { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getDb } from '@/lib/db';
import { generateOpaqueToken, sha256Hex } from '@/lib/auth/crypto';

export const GUEST_RECEIPT_COOKIE = 'pc_guest_receipt';
const TOKEN_TTL_DAYS = 14;

function isCookieSecure(): boolean {
  const explicit = process.env.COOKIE_SECURE;
  if (explicit === 'true') return true;
  if (explicit === 'false') return false;
  return process.env.NODE_ENV === 'production';
}

/**
 * Issues a cryptographically random revocable capability token scoped strictly
 * to one reservation ID. Only its SHA-256 digest is stored in SQLite.
 */
export async function issueGuestAccessToken(
  reservationId: string,
  scope: 'receipt' | 'manage' = 'manage',
): Promise<{ token: string; expiresAt: string; id: string }> {
  const db = getDb();
  const id = crypto.randomUUID();
  const token = generateOpaqueToken(32);
  const tokenHash = sha256Hex(token);
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + TOKEN_TTL_DAYS * 86_400_000,
  ).toISOString();

  await db.prepare(`
    INSERT INTO guest_access_tokens (
      id, reservation_id, token_hash, scope, expires_at, revoked_at, created_at, last_used_at
    ) VALUES (?, ?, ?, ?, ?, NULL, ?, NULL)
  `).run(id, reservationId, tokenHash, scope, expiresAt, now.toISOString());

  return { token, expiresAt, id };
}

export async function resolveGuestAccessToken(
  rawToken: string | undefined | null,
): Promise<{ id: string; reservationId: string; scope: 'receipt' | 'manage'; expiresAt: string } | null> {
  if (!rawToken || rawToken.length < 20) return null;
  const db = getDb();
  const tokenHash = sha256Hex(rawToken);
  const row = await db
    .prepare(`
      SELECT id, reservation_id, scope, expires_at, revoked_at
      FROM guest_access_tokens
      WHERE token_hash = ?
    `)
    .get(tokenHash) as
    | {
        id: string;
        reservation_id: string;
        scope: 'receipt' | 'manage';
        expires_at: string;
        revoked_at: string | null;
      }
    | undefined;

  if (!row || row.revoked_at !== null) return null;
  if (Date.parse(row.expires_at) <= Date.now()) return null;

  await db.prepare('UPDATE guest_access_tokens SET last_used_at = ? WHERE id = ?').run(
    new Date().toISOString(),
    row.id,
  );
  return {
    id: row.id,
    reservationId: row.reservation_id,
    scope: row.scope,
    expiresAt: row.expires_at,
  };
}

export async function canReissueGuestAccess(reservationId: string): Promise<boolean> {
  return !await getDb().prepare(`
    SELECT 1 FROM guest_access_tokens WHERE reservation_id = ? AND (revoked_at IS NOT NULL OR expires_at <= ?)
  `).get(reservationId, new Date().toISOString());
}

export async function revokeGuestTokensForReservation(reservationId: string): Promise<number> {
  const db = getDb();
  const res = await db
    .prepare(
      'UPDATE guest_access_tokens SET revoked_at = ? WHERE reservation_id = ? AND revoked_at IS NULL',
    )
    .run(new Date().toISOString(), reservationId);
  return Number(res.changes);
}

export function setGuestReceiptCookie(
  response: NextResponse,
  token: string,
  expiresAt: string,
): void {
  response.cookies.set(GUEST_RECEIPT_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isCookieSecure(),
    path: '/',
    expires: new Date(expiresAt),
  });
}

export function clearGuestReceiptCookie(response: NextResponse): void {
  response.cookies.set(GUEST_RECEIPT_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: isCookieSecure(),
    path: '/',
    maxAge: 0,
  });
}

export async function getGuestAccessFromRequest(req: NextRequest) {
  return await resolveGuestAccessToken(req.cookies.get(GUEST_RECEIPT_COOKIE)?.value);
}

export async function getGuestAccessFromCookies() {
  const store = await cookies();
  return await resolveGuestAccessToken(store.get(GUEST_RECEIPT_COOKIE)?.value);
}
