import { NextRequest, NextResponse } from 'next/server';
import { hasPermission } from '@/lib/auth/permissions';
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
  const canReadAudit = hasPermission(auth.session.user.role, 'audit:read');
  const stats = getAdminOverviewStats(todayIST);
  return NextResponse.json({
    todayIST,
    stats: canReadAudit ? stats : {
      activeTables: stats.activeTables, pendingReservations: stats.pendingReservations,
      todayReservations: stats.todayReservations, upcomingGuests: stats.upcomingGuests,
    },
    recentReservations: listAllReservations({ status: 'pending', pageSize: 6 }),
    recentLogs: canReadAudit ? listAuditLogs(8) : [],
  });
}
