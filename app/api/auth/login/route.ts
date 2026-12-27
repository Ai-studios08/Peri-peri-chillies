import { NextRequest, NextResponse } from 'next/server';
import { guardMutationRequest, isValidEmail, readJsonBody } from '@/lib/auth/api-guard';
import { getDummyPasswordHash, verifyPassword } from '@/lib/auth/crypto';
import { checkRateLimit, getClientIp } from '@/lib/auth/rate-limit';
import { createSessionRecord, setSessionCookie } from '@/lib/auth/session';
import { recordAuditEvent } from '@/lib/audit';
import { findAuthUserByEmail } from '@/lib/repositories/users';

export async function POST(req: NextRequest) {
  const guardError = guardMutationRequest(req);
  if (guardError) return guardError;

  const bodyResult = await readJsonBody(req);
  if (!bodyResult.ok) return bodyResult.response;
  const body = bodyResult.data;

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  const ip = getClientIp(req);
  const ipRl = await checkRateLimit({
    key: `login-ip:${ip}`,
    limit: 25,
    windowMs: 15 * 60 * 1000,
  });
  const emailRl = await checkRateLimit({
    key: `login-email:${email || 'unknown'}`,
    limit: 12,
    windowMs: 15 * 60 * 1000,
  });

  if (!ipRl.allowed || !emailRl.allowed) {
    return NextResponse.json(
      { error: 'Too many sign-in attempts. Please wait a few minutes and try again.' },
      {
        status: 429,
        headers: {
          'Retry-After': String(Math.max(ipRl.retryAfterSeconds, emailRl.retryAfterSeconds)),
        },
      },
    );
  }

  if (!isValidEmail(email) || !password) {
    return NextResponse.json(
      { error: 'Invalid email or password.' },
      { status: 401 },
    );
  }

  const user = await findAuthUserByEmail(email);
  const hashToCheck = user ? user.passwordHash : getDummyPasswordHash();
  const passwordOk = verifyPassword(password, hashToCheck);

  if (!user || !passwordOk || !user.isActive) {
    await recordAuditEvent({
      actorUserId: user?.id ?? null,
      actorEmail: email,
      action: 'auth.login.failed',
      entityType: 'user',
      entityId: user?.id ?? null,
      summary: !user
        ? 'Failed sign-in attempt (unknown account)'
        : !user.isActive
          ? 'Failed sign-in attempt (disabled account)'
          : 'Failed sign-in attempt (invalid password)',
    });
    return NextResponse.json(
      { error: 'Invalid email or password.' },
      { status: 401 },
    );
  }

  const { token, expiresAt } = await createSessionRecord(user.id, user.sessionVersion);
  await recordAuditEvent({
    actorUserId: user.id,
    actorEmail: user.email,
    action: 'auth.login.success',
    entityType: 'user',
    entityId: user.id,
    summary: `Signed in as ${user.role}`,
  });

  const response = NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      phoneE164: user.phoneE164,
      role: user.role,
      isActive: user.isActive,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    },
  });
  setSessionCookie(response, token, expiresAt);
  return response;
}
