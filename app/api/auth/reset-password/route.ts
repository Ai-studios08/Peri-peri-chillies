import { NextRequest, NextResponse } from 'next/server';
import {
  guardMutationRequest,
  readJsonBody,
  validatePasswordStrength,
} from '@/lib/auth/api-guard';
import { checkRateLimit, getClientIp } from '@/lib/auth/rate-limit';
import { clearSessionCookie } from '@/lib/auth/session';
import { recordAuditEvent } from '@/lib/audit';
import { consumePasswordResetToken } from '@/lib/repositories/users';

export async function POST(req: NextRequest) {
  const guardError = guardMutationRequest(req);
  if (guardError) return guardError;

  const ip = getClientIp(req);
  const rl = await checkRateLimit({
    key: `reset:${ip}`,
    limit: 12,
    windowMs: 15 * 60 * 1000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many attempts. Please wait and try again.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } },
    );
  }

  const bodyResult = await readJsonBody(req);
  if (!bodyResult.ok) return bodyResult.response;
  const token =
    typeof bodyResult.data.token === 'string' ? bodyResult.data.token.trim() : '';
  const password =
    typeof bodyResult.data.password === 'string' ? bodyResult.data.password : '';

  const pwError = validatePasswordStrength(password);
  if (pwError) {
    return NextResponse.json({ error: pwError }, { status: 400 });
  }

  const result = await consumePasswordResetToken(token, password);
  if (!result.ok) {
    return NextResponse.json(
      { error: 'This reset link is invalid or has expired. Please request a new one.' },
      { status: 400 },
    );
  }

  await recordAuditEvent({
    actorUserId: result.userId,
    actorEmail: result.email,
    action: 'auth.password_reset.completed',
    entityType: 'user',
    entityId: result.userId,
    summary: 'Password reset completed and all prior sessions revoked',
  });

  const response = NextResponse.json({
    ok: true,
    message: 'Password updated. All previous sessions were signed out. Please sign in again.',
  });
  clearSessionCookie(response);
  return response;
}
