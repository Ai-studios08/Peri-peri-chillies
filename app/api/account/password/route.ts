import { NextRequest, NextResponse } from 'next/server';
import {
  guardMutationRequest,
  readJsonBody,
  validatePasswordStrength,
} from '@/lib/auth/api-guard';
import { checkRateLimit, getClientIp } from '@/lib/auth/rate-limit';
import {
  createSessionRecord,
  requireApiPermission,
  setSessionCookie,
} from '@/lib/auth/session';
import { recordAuditEvent } from '@/lib/audit';
import { changeOwnPassword } from '@/lib/repositories/users';

export async function POST(req: NextRequest) {
  const guardError = guardMutationRequest(req);
  if (guardError) return guardError;

  const auth = await requireApiPermission(req, 'profile:update_own');
  if (!auth.ok) return auth.response;

  const ip = getClientIp(req);
  const rl = await checkRateLimit({
    key: `password-change:${auth.session.user.id}:${ip}`,
    limit: 10,
    windowMs: 15 * 60 * 1000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many password change attempts. Please wait a few minutes.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } },
    );
  }

  const bodyResult = await readJsonBody(req);
  if (!bodyResult.ok) return bodyResult.response;
  const currentPassword =
    typeof bodyResult.data.currentPassword === 'string'
      ? bodyResult.data.currentPassword
      : '';
  const newPassword =
    typeof bodyResult.data.newPassword === 'string'
      ? bodyResult.data.newPassword
      : '';

  if (!currentPassword) {
    return NextResponse.json(
      { error: 'Enter your current password.' },
      { status: 400 },
    );
  }
  const strengthError = validatePasswordStrength(newPassword);
  if (strengthError) {
    return NextResponse.json({ error: strengthError }, { status: 400 });
  }
  if (currentPassword === newPassword) {
    return NextResponse.json(
      { error: 'New password must be different from your current password.' },
      { status: 400 },
    );
  }

  const updated = await changeOwnPassword(
    auth.session.user.id,
    currentPassword,
    newPassword,
  );
  if (!updated.ok) {
    return NextResponse.json(
      { error: 'Current password is incorrect.' },
      { status: 400 },
    );
  }

  // Re-issue a fresh session cookie for this device; all prior sessions were revoked.
  const { token, expiresAt } = await createSessionRecord(
    auth.session.user.id,
    updated.sessionVersion,
  );

  await recordAuditEvent({
    actorUserId: auth.session.user.id,
    actorEmail: auth.session.user.email,
    action: 'account.password.changed',
    entityType: 'user',
    entityId: auth.session.user.id,
    summary: 'Password changed and all previous sessions revoked',
  });

  const response = NextResponse.json({
    ok: true,
    message: 'Password updated. Other active sessions have been signed out.',
  });
  setSessionCookie(response, token, expiresAt);
  return response;
}
