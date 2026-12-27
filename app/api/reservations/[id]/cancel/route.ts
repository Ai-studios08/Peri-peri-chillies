import { NextRequest, NextResponse } from 'next/server';
import { guardMutationRequest } from '@/lib/auth/api-guard';
import { getGuestAccessFromRequest } from '@/lib/auth/guest-access';
import { canAccessReservation } from '@/lib/auth/permissions';
import { getSessionFromRequest } from '@/lib/auth/session';
import { recordAuditEvent } from '@/lib/audit';
import { BookingError, transitionReservationStatus } from '@/lib/booking/service';
import { getReservationByIdForCustomer } from '@/lib/repositories/reservations';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const guardError = guardMutationRequest(req, { requireJson: false });
  if (guardError) return guardError;

  const { id } = await context.params;
  const session = await getSessionFromRequest(req);
  const guestCap = await getGuestAccessFromRequest(req);

  const target = await getReservationByIdForCustomer(id);
  const authorizedBySession =
    session !== null && target !== null && canAccessReservation(session.user, target.userId);
  const authorizedByGuest =
    !session && guestCap !== null && guestCap.scope === 'manage' && guestCap.reservationId === id && target !== null;

  if (!session && !guestCap) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  if (!authorizedBySession && !authorizedByGuest) {
    return NextResponse.json({ error: 'Reservation not found.' }, { status: 404 });
  }

  const isStaff = session?.user.role === 'admin' || session?.user.role === 'staff';
  try {
    const updated = await transitionReservationStatus({
      reservationId: id,
      targetStatus: 'cancelled',
      actorUserId: session?.user.id ?? null,
      actorRole: session ? session.user.role : 'guest',
      enforceCutoff: !isStaff,
    });

    await recordAuditEvent({
      actorUserId: session?.user.id ?? null,
      actorEmail: session ? session.user.email : 'guest-receipt',
      action: 'reservation.cancelled',
      entityType: 'reservation',
      entityId: updated.id,
      summary: `Cancelled ${updated.referenceCode}`,
    });

    return NextResponse.json({ reservation: await getReservationByIdForCustomer(updated.id) });
  } catch (err) {
    if (err instanceof BookingError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.statusCode });
    }
    return NextResponse.json({ error: 'Could not cancel reservation.' }, { status: 500 });
  }
}
