import React from 'react';
import { ReservationsManager } from '@/components/admin/ReservationsManager';
import { requireAdminPageSession } from '@/lib/auth/page-guard';
import { listAllReservations } from '@/lib/repositories/reservations';

export const dynamic = 'force-dynamic';

export default async function AdminReservationsPage() {
  const session = await requireAdminPageSession('/admin/reservations');
  if (!session) {
    return null;
  }

  const items = listAllReservations();

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold tracking-[0.14em] text-chilli uppercase">
          Operations
        </p>
        <h1 className="font-display mt-1 text-3xl font-extrabold text-charcoal">
          Reservations & Celebrations
        </h1>
        <p className="mt-1 text-sm text-muted">
          Review incoming guest and customer requests, update statuses, and add confirmation notes.
        </p>
      </header>

      <ReservationsManager initialItems={items} />
    </div>
  );
}
