import { NextRequest, NextResponse } from 'next/server';
import { isAllowedRequestOrigin } from '@/lib/auth/csrf';
import { requireApiPermission } from '@/lib/auth/session';
import { recordAuditEvent } from '@/lib/audit';
import { cancelReservationForUser } from '@/lib/repositories/reservations';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!isAllowedRequestOrigin(req)) {
    return NextResponse.json(
      { error: 'Cross-origin request denied.' },
      { status: 403 },
    );
  }

  const auth = requireApiPermission(req, 'reservation:cancel_own');
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const result = cancelReservationForUser(id, auth.session.user.id);

  if (!result.ok) {
    if (result.reason === 'not_found') {
      return NextResponse.json({ error: 'Reservation not found.' }, { status: 404 });
    }
    return NextResponse.json(
      { error: 'Only pending or confirmed requests can be cancelled.' },
      { status: 409 },
    );
  }

  recordAuditEvent({
    actorUserId: auth.session.user.id,
    actorEmail: auth.session.user.email,
    action: 'reservation.cancelled_by_customer',
    entityType: 'reservation',
    entityId: result.record.id,
    summary: `Customer cancelled request ${result.record.referenceCode}`,
  });

  return NextResponse.json({ reservation: result.record });
}
