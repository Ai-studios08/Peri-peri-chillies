import { NextRequest, NextResponse } from 'next/server';
import { guardMutationRequest, readJsonBody } from '@/lib/auth/api-guard';
import { isAccountRole, type AccountRole } from '@/lib/auth/permissions';
import { requireApiPermission } from '@/lib/auth/session';
import { recordAuditEvent } from '@/lib/audit';
import { adminUpdateUserAccess } from '@/lib/repositories/users';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const guardError = guardMutationRequest(req);
  if (guardError) return guardError;

  const auth = await requireApiPermission(req, 'users:manage');
  if (!auth.ok) return auth.response;

  const bodyResult = await readJsonBody(req);
  if (!bodyResult.ok) return bodyResult.response;
  const body = bodyResult.data;

  const update: { role?: AccountRole; isActive?: boolean } = {};
  if (body.role !== undefined) {
    if (typeof body.role !== 'string' || !isAccountRole(body.role)) {
      return NextResponse.json(
        { error: 'Role must be customer, staff, or admin.' },
        { status: 400 },
      );
    }
    update.role = body.role;
  }
  if (body.isActive !== undefined) {
    if (typeof body.isActive !== 'boolean') {
      return NextResponse.json({ error: 'isActive must be a boolean.' }, { status: 400 });
    }
    update.isActive = body.isActive;
  }
  if (update.role === undefined && update.isActive === undefined) {
    return NextResponse.json({ error: 'No valid access changes supplied.' }, { status: 400 });
  }

  const { id } = await context.params;
  const result = await adminUpdateUserAccess(id, auth.session.user.id, update);
  if (!result.ok) {
    if (result.code === 'not_found') {
      return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }
    if (result.code === 'self_lockout') {
      return NextResponse.json(
        { error: 'You cannot demote or disable your own active admin account.' },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { error: 'At least one active admin account must remain.' },
      { status: 409 },
    );
  }

  await recordAuditEvent({
    actorUserId: auth.session.user.id,
    actorEmail: auth.session.user.email,
    action: 'admin.user.access_updated',
    entityType: 'user',
    entityId: result.user.id,
    summary: `Updated user role=${result.user.role}, active=${result.user.isActive}, sessionsRevoked=${result.revokedSessions}`,
  });

  return NextResponse.json({
    user: result.user,
    revokedSessions: result.revokedSessions,
  });
}
