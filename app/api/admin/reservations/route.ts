import { NextRequest, NextResponse } from 'next/server';
import { requireApiPermission } from '@/lib/auth/session';
import { listAllReservations } from '@/lib/repositories/reservations';

export async function GET(req: NextRequest) {
  const auth = requireApiPermission(req, 'reservation:manage_all');
  if (!auth.ok) return auth.response;

  const status = req.nextUrl.searchParams.get('status') ?? 'all';
  const search = req.nextUrl.searchParams.get('search') ?? '';
  const items = listAllReservations({ status, search });
  return NextResponse.json({ items });
}
