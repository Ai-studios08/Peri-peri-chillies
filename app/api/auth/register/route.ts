import { NextRequest, NextResponse } from 'next/server';
import {
  guardMutationRequest,
  isValidEmail,
  readJsonBody,
  validatePasswordStrength,
} from '@/lib/auth/api-guard';
import { checkRateLimit, getClientIp } from '@/lib/auth/rate-limit';
import { createSessionRecord, setSessionCookie } from '@/lib/auth/session';
import { recordAuditEvent } from '@/lib/audit';
import { registerCustomerAccount } from '@/lib/repositories/users';
import { normalizeIndianPhone } from '@/lib/validation';

export async function POST(req: NextRequest) {
  const guardError = guardMutationRequest(req);
  if (guardError) return guardError;

  const ip = getClientIp(req);
  const rl = await checkRateLimit({
    key: `register:${ip}`,
    limit: 12,
    windowMs: 15 * 60 * 1000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many registration attempts. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } },
    );
  }

  const bodyResult = await readJsonBody(req);
  if (!bodyResult.ok) return bodyResult.response;
  const body = bodyResult.data;

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const rawPhone = typeof body.phone === 'string' ? body.phone.trim() : '';

  if (name.length < 2 || name.length > 80) {
    return NextResponse.json(
      { error: 'Please enter your full name (2–80 characters).' },
      { status: 400 },
    );
  }
  if (!isValidEmail(email)) {
    return NextResponse.json(
      { error: 'Please enter a valid email address.' },
      { status: 400 },
    );
  }
  const passwordError = validatePasswordStrength(password);
  if (passwordError) {
    return NextResponse.json({ error: passwordError }, { status: 400 });
  }

  let phoneE164: string | null = null;
  if (rawPhone) {
    phoneE164 = normalizeIndianPhone(rawPhone);
    if (!phoneE164) {
      return NextResponse.json(
        { error: 'Enter a valid 10-digit Indian mobile number, or leave blank.' },
        { status: 400 },
      );
    }
  }

  // Note: role is ALWAYS hardcoded to 'customer' in registerCustomerAccount; client role fields are ignored.
  const created = await registerCustomerAccount({ name, email, phoneE164, password });
  if (!created.ok) {
    return NextResponse.json(
      { error: 'An account with this email already exists. Please sign in or reset your password.' },
      { status: 409 },
    );
  }

  const { token, expiresAt } = await createSessionRecord(
    created.user.id,
    created.sessionVersion,
  );

  await recordAuditEvent({
    actorUserId: created.user.id,
    actorEmail: created.user.email,
    action: 'auth.register',
    entityType: 'user',
    entityId: created.user.id,
    summary: `Customer account created (${created.user.email})`,
  });

  const response = NextResponse.json(
    { user: created.user },
    { status: 201 },
  );
  setSessionCookie(response, token, expiresAt);
  return response;
}
