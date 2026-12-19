import { NextRequest, NextResponse } from 'next/server';
import { requireApiPermission } from '@/lib/auth/session';
import { listAuditLogs } from '@/lib/audit';
import { getTodayKolkataDateString } from '@/lib/date-time';
import {
  getAdminOverviewStats,
  listAllReservations,
} from '@/lib/repositories/reservations';

export async function GET(req: NextRequest) {
  const auth = requireApiPermission(req, 'admin:access');
  if (!auth.ok) return auth.response;

  const todayIST = getTodayKolkataDateString();
  return NextResponse.json({
    todayIST,
    stats: getAdminOverviewStats(todayIST),
    recentReservations: listAllReservations({ status: 'pending' }).slice(0, 6),
    recentLogs: listAuditLogs(8),
  });
}
