import React from 'react';
import { ReservationsManager } from '@/components/admin/ReservationsManager';
import { requireAdminPageSession } from '@/lib/auth/page-guard';
import { getActiveBookingPolicy, listDiningTables } from '@/lib/booking/inventory';
import { listReservationsPaginated } from '@/lib/booking/service';
import { getTodayKolkataDateString } from '@/lib/date-time';

export const dynamic = 'force-dynamic';

export default async function AdminReservationsPage() {
  const session = await requireAdminPageSession('/admin/reservations', 'reservation:manage_all');
  if (!session) return null;

  const todayIst = getTodayKolkataDateString();
  const paged = await listReservationsPaginated({ date: todayIst, page: 1, pageSize: 25 });
  const tables = await listDiningTables();
  const policy = await getActiveBookingPolicy();

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold tracking-[0.14em] text-chilli uppercase">
          Unified Service Diary
        </p>
        <h1 className="font-display mt-1 text-3xl font-extrabold text-charcoal">
          Reservations & Enquiries
        </h1>
        <p className="mt-1 text-sm text-muted">
          Single diary across online bookings, WhatsApp enquiries, phone calls, and walk-ins. Lookup references before adding manual entries.
        </p>
      </header>

      <ReservationsManager
        initialItems={paged.items}
        initialTotal={paged.total}
        initialDate={todayIst}
        tables={tables}
        pendingConsumesInventory={policy.pendingConsumesInventory}
      />
    </div>
  );
}
