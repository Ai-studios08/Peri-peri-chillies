import { NextRequest, NextResponse } from 'next/server';
import { guardMutationRequest, readJsonBody } from '@/lib/auth/api-guard';
import { requireApiPermission } from '@/lib/auth/session';
import { recordAuditEvent } from '@/lib/audit';
import { updateOwnProfile } from '@/lib/repositories/users';
import { normalizeIndianPhone } from '@/lib/validation';

export async function GET(req: NextRequest) {
  const auth = await requireApiPermission(req, 'profile:read_own');
  if (!auth.ok) return auth.response;

  return NextResponse.json({
    user: {
      id: auth.session.user.id,
      email: auth.session.user.email,
      name: auth.session.user.name,
      phoneE164: auth.session.user.phoneE164,
      role: auth.session.user.role,
    },
  });
}

export async function PATCH(req: NextRequest) {
  const guardError = guardMutationRequest(req);
  if (guardError) return guardError;

  const auth = await requireApiPermission(req, 'profile:update_own');
  if (!auth.ok) return auth.response;

  const bodyResult = await readJsonBody(req);
  if (!bodyResult.ok) return bodyResult.response;
  const body = bodyResult.data;

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const rawPhone = typeof body.phone === 'string' ? body.phone.trim() : '';

  if (name.length < 2 || name.length > 80) {
    return NextResponse.json(
      { error: 'Full name must be between 2 and 80 characters.' },
      { status: 400 },
    );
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

  // Strictly ignores any role/isActive fields supplied by the client
  const updated = await updateOwnProfile(auth.session.user.id, { name, phoneE164 });
  if (!updated) {
    return NextResponse.json({ error: 'Account not found.' }, { status: 404 });
  }

  await recordAuditEvent({
    actorUserId: auth.session.user.id,
    actorEmail: auth.session.user.email,
    action: 'account.profile.update',
    entityType: 'user',
    entityId: auth.session.user.id,
    summary: 'Customer updated own profile details',
  });

  return NextResponse.json({ user: updated });
}
