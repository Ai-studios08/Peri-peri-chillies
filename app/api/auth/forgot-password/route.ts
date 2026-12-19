import { NextRequest, NextResponse } from 'next/server';
import { guardMutationRequest, isValidEmail, readJsonBody } from '@/lib/auth/api-guard';
import { writeLocalResetEmail } from '@/lib/auth/mailbox';
import { checkRateLimit, getClientIp } from '@/lib/auth/rate-limit';
import { recordAuditEvent } from '@/lib/audit';
import { createPasswordResetToken } from '@/lib/repositories/users';
import { getValidatedSiteOrigin } from '@/lib/seo';

const GENERIC_MESSAGE =
  'If an active account matches that email, a password reset link has been prepared. Check your configured email inbox (or local dev mailbox in local testing).';

function resolveSafeResetBaseOrigin(req: NextRequest): string {
  const configured = getValidatedSiteOrigin();
  if (configured) return configured;

  const allowedList = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);

  const reqOrigin = req.headers.get('origin');
  if (reqOrigin && allowedList.includes(reqOrigin)) {
    return reqOrigin;
  }

  for (const candidate of allowedList) {
    try {
      return new URL(candidate).origin;
    } catch {
      // Ignore malformed entry
    }
  }

  return 'http://localhost:3000';
}

export async function POST(req: NextRequest) {
  const guardError = guardMutationRequest(req);
  if (guardError) return guardError;

  const ip = getClientIp(req);
  const rl = checkRateLimit({
    key: `forgot:${ip}`,
    limit: 10,
    windowMs: 15 * 60 * 1000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many reset requests. Please try again later.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } },
    );
  }

  const bodyResult = await readJsonBody(req);
  if (!bodyResult.ok) return bodyResult.response;
  const email =
    typeof bodyResult.data.email === 'string'
      ? bodyResult.data.email.trim().toLowerCase()
      : '';

  if (!isValidEmail(email)) {
    return NextResponse.json({ message: GENERIC_MESSAGE }, { status: 200 });
  }

  const issued = createPasswordResetToken(email);
  if (issued) {
    const baseOrigin = resolveSafeResetBaseOrigin(req);
    const resetUrl = `${baseOrigin}/reset-password?token=${encodeURIComponent(issued.token)}`;

    writeLocalResetEmail({
      to: issued.email,
      subject: 'Reset your Perii Chillies account password',
      resetUrl,
      createdAt: new Date().toISOString(),
    });

    recordAuditEvent({
      actorUserId: issued.userId,
      actorEmail: issued.email,
      action: 'auth.password_reset.requested',
      entityType: 'user',
      entityId: issued.userId,
      summary: 'Issued single-use 30-minute password reset token',
    });
  }

  // Always return identical 200 response with zero tokens leaked
  return NextResponse.json({ message: GENERIC_MESSAGE }, { status: 200 });
}
