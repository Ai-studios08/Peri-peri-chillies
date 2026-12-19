import { NextRequest, NextResponse } from 'next/server';
import { canAccessReservation } from '@/lib/auth/permissions';
import { requireApiPermission } from '@/lib/auth/session';
import { getReservationById } from '@/lib/repositories/reservations';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = requireApiPermission(req, 'reservation:read_own');
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const record = getReservationById(id);
  if (!record || !canAccessReservation(auth.session.user, record.userId)) {
    return NextResponse.json({ error: 'Reservation not found.' }, { status: 404 });
  }

  return NextResponse.json({ reservation: record });
}
