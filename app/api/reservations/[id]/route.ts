import { NextRequest, NextResponse } from 'next/server';
import { getGuestAccessFromRequest } from '@/lib/auth/guest-access';
import { canAccessReservation } from '@/lib/auth/permissions';
import { getSessionFromRequest } from '@/lib/auth/session';
import {
  getReservationByIdForCustomer,
  getReservationByIdForStaff,
} from '@/lib/repositories/reservations';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const session = await getSessionFromRequest(req);
  const guestCap = await getGuestAccessFromRequest(req);

  if (session) {
    const isStaff = session.user.role === 'staff' || session.user.role === 'admin';
    if (isStaff) {
      const staffRecord = await getReservationByIdForStaff(id);
      if (!staffRecord) {
        return NextResponse.json({ error: 'Reservation not found.' }, { status: 404 });
      }
      return NextResponse.json({ reservation: staffRecord });
    }
    const record = await getReservationByIdForCustomer(id);
    if (!record || !canAccessReservation(session.user, record.userId)) {
      return NextResponse.json({ error: 'Reservation not found.' }, { status: 404 });
    }
    return NextResponse.json({ reservation: record });
  }

  if (guestCap && guestCap.reservationId === id) {
    const record = await getReservationByIdForCustomer(id);
    if (!record) {
      return NextResponse.json({ error: 'Reservation not found.' }, { status: 404 });
    }
    return NextResponse.json({ reservation: record });
  }

  return NextResponse.json(
    { error: 'Authentication required. Please sign in or use your booking receipt session.' },
    { status: 401 },
  );
}
