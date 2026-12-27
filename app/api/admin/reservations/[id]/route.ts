import { NextRequest, NextResponse } from 'next/server';
import { guardMutationRequest, readJsonBody } from '@/lib/auth/api-guard';
import { requireApiPermission } from '@/lib/auth/session';
import { recordAuditEvent } from '@/lib/audit';
import {
  BookingError,
  listReservationEvents,
  rescheduleReservationAtomically,
  transitionReservationStatus,
} from '@/lib/booking/service';
import { RESERVATION_STATUSES, type ReservationStatus } from '@/lib/constants';
import { isValidDateFormat, isValidTimeFormat } from '@/lib/date-time';
import { getReservationByIdForStaff } from '@/lib/repositories/reservations';
import { parseGuestCount } from '@/lib/validation';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiPermission(req, 'reservation:manage_all');
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const reservation = await getReservationByIdForStaff(id);
  if (!reservation) {
    return NextResponse.json({ error: 'Reservation not found.' }, { status: 404 });
  }
  return NextResponse.json({ reservation, events: await listReservationEvents(id) });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const guardError = guardMutationRequest(req);
  if (guardError) return guardError;

  const auth = await requireApiPermission(req, 'reservation:manage_all');
  if (!auth.ok) return auth.response;

  const bodyResult = await readJsonBody(req);
  if (!bodyResult.ok) return bodyResult.response;
  const body = bodyResult.data;

  const { id } = await context.params;
  const expectedVersion =
    typeof body.version === 'number' && Number.isSafeInteger(body.version)
      ? body.version
      : undefined;

  if (expectedVersion === undefined) {
    return NextResponse.json({ error: 'Refresh this booking before editing.' }, { status: 409 });
  }

  const preferredTableIds = Array.isArray(body.preferredTableIds)
    ? body.preferredTableIds.filter((v): v is string => typeof v === 'string' && v.length > 0)
    : undefined;

  try {
    // Support atomic reschedule when newDate/newTime provided
    if (typeof body.newDate === 'string' && typeof body.newTime === 'string') {
      if (!isValidDateFormat(body.newDate) || !isValidTimeFormat(body.newTime)) {
        return NextResponse.json(
          { error: 'New date (YYYY-MM-DD) and time (HH:mm) must be valid.' },
          { status: 400 },
        );
      }
      const parsedGuests =
        body.newGuests !== undefined
          ? parseGuestCount(String(body.newGuests), { min: 1, max: 100 })
          : undefined;
      if (parsedGuests === null) {
        return NextResponse.json(
          { error: 'Guest count must be a whole number from 1 to 100.' },
          { status: 400 },
        );
      }
      const moved = await rescheduleReservationAtomically({
        reservationId: id,
        newDate: body.newDate,
        newTime: body.newTime,
        newGuests: parsedGuests ?? undefined,
        expectedVersion,
        actorUserId: auth.session.user.id,
        actorRole: auth.session.user.role,
        preferredTableIds,
      });
      await recordAuditEvent({
        actorUserId: auth.session.user.id,
        actorEmail: auth.session.user.email,
        action: 'admin.reservation.reschedule',
        entityType: 'reservation',
        entityId: moved.id,
        summary: `Rescheduled ${moved.referenceCode} to ${moved.reservationDate} ${moved.arrivalTime}`,
      });
      return NextResponse.json({
        reservation: moved,
        events: await listReservationEvents(id),
      });
    }

    const status = typeof body.status === 'string' ? body.status : '';
    if (!RESERVATION_STATUSES.includes(status as ReservationStatus)) {
      return NextResponse.json(
        { error: 'Select a valid reservation status.' },
        { status: 400 },
      );
    }

    const adminNote =
      body.adminNote === undefined
        ? undefined
        : typeof body.adminNote === 'string'
          ? body.adminNote
          : null;
    const internalNote =
      body.internalNote === undefined
        ? undefined
        : typeof body.internalNote === 'string'
          ? body.internalNote
          : null;

    const updated = await transitionReservationStatus({
      reservationId: id,
      targetStatus: status as ReservationStatus,
      expectedVersion,
      actorUserId: auth.session.user.id,
      actorRole: auth.session.user.role,
      adminNote,
      internalNote,
      preferredTableIds,
      enforceCutoff: false,
    });

    await recordAuditEvent({
      actorUserId: auth.session.user.id,
      actorEmail: auth.session.user.email,
      action: 'admin.reservation.update',
      entityType: 'reservation',
      entityId: updated.id,
      summary: `Updated ${updated.referenceCode} status to ${updated.status}`,
    });

    return NextResponse.json({
      reservation: updated,
      events: await listReservationEvents(id),
    });
  } catch (err) {
    if (err instanceof BookingError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.statusCode });
    }
    return NextResponse.json({ error: 'Could not update reservation.' }, { status: 500 });
  }
}
