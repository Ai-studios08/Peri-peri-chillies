import { NextRequest, NextResponse } from 'next/server';
import { guardMutationRequest, readJsonBody } from '@/lib/auth/api-guard';
import { requireApiPermission } from '@/lib/auth/session';
import { recordAuditEvent } from '@/lib/audit';
import {
  RESERVATION_STATUSES,
  ReservationStatus,
  adminUpdateReservation,
} from '@/lib/repositories/reservations';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const guardError = guardMutationRequest(req);
  if (guardError) return guardError;

  const auth = requireApiPermission(req, 'reservation:manage_all');
  if (!auth.ok) return auth.response;

  const bodyResult = await readJsonBody(req);
  if (!bodyResult.ok) return bodyResult.response;
  const body = bodyResult.data;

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

  const { id } = await context.params;
  const updated = adminUpdateReservation(id, {
    status: status as ReservationStatus,
    adminNote,
  });

  if (!updated) {
    return NextResponse.json({ error: 'Reservation not found.' }, { status: 404 });
  }

  recordAuditEvent({
    actorUserId: auth.session.user.id,
    actorEmail: auth.session.user.email,
    action: 'admin.reservation.update',
    entityType: 'reservation',
    entityId: updated.id,
    summary: `Updated ${updated.referenceCode} status to ${updated.status}`,
  });

  return NextResponse.json({ reservation: updated });
}
