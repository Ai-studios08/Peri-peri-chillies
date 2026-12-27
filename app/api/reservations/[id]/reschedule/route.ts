import { NextRequest, NextResponse } from 'next/server';
import { guardMutationRequest, readJsonBody } from '@/lib/auth/api-guard';
import { getGuestAccessFromRequest } from '@/lib/auth/guest-access';
import { canAccessReservation } from '@/lib/auth/permissions';
import { getSessionFromRequest } from '@/lib/auth/session';
import { recordAuditEvent } from '@/lib/audit';
import { BookingError, rescheduleReservationAtomically } from '@/lib/booking/service';
import { isValidDateFormat, isValidTimeFormat } from '@/lib/date-time';
import { getReservationByIdForCustomer } from '@/lib/repositories/reservations';
import { parseGuestCount } from '@/lib/validation';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const guardError = guardMutationRequest(req);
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

  const bodyResult = await readJsonBody(req);
  if (!bodyResult.ok) return bodyResult.response;
  const body = bodyResult.data;

  const newDate = typeof body.date === 'string' ? body.date.trim() : '';
  const newTime = typeof body.time === 'string' ? body.time.trim() : '';
  const newGuests =
    body.guests !== undefined ? parseGuestCount(String(body.guests), { min: 1, max: 100 }) : undefined;
  const expectedVersion =
    typeof body.version === 'number' && Number.isSafeInteger(body.version)
      ? body.version
      : undefined;

  if (!isValidDateFormat(newDate) || !isValidTimeFormat(newTime)) {
    return NextResponse.json(
      { error: 'Please provide a valid date (YYYY-MM-DD) and arrival time (HH:mm).' },
      { status: 400 },
    );
  }
  if (newGuests === null) {
    return NextResponse.json(
      { error: 'Guest count must be a whole number from 1 to 100.' },
      { status: 400 },
    );
  }

  try {
    const updated = await rescheduleReservationAtomically({
      reservationId: id,
      newDate,
      newTime,
      newGuests: newGuests ?? undefined,
      expectedVersion,
      actorUserId: session?.user.id ?? null,
      actorRole: session ? session.user.role : 'guest',
    });

    await recordAuditEvent({
      actorUserId: session?.user.id ?? null,
      actorEmail: session ? session.user.email : 'guest-receipt',
      action: 'reservation.rescheduled',
      entityType: 'reservation',
      entityId: updated.id,
      summary: `Rescheduled ${updated.referenceCode} to ${updated.reservationDate} ${updated.arrivalTime}`,
    });

    return NextResponse.json({ reservation: await getReservationByIdForCustomer(updated.id) });
  } catch (err) {
    if (err instanceof BookingError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.statusCode });
    }
    return NextResponse.json({ error: 'Could not reschedule booking.' }, { status: 500 });
  }
}
