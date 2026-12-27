import React from 'react';
import { NotificationsManager } from '@/components/admin/NotificationsManager';
import { requireAdminPageSession } from '@/lib/auth/page-guard';
import { getMailTransportStatus } from '@/lib/notifications/mailer';
import { listOutboxItems } from '@/lib/notifications/outbox';

export const dynamic = 'force-dynamic';

export default async function AdminNotificationsPage() {
  const session = await requireAdminPageSession('/admin/notifications', 'notifications:manage');
  if (!session) return null;

  const transport = getMailTransportStatus();
  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold tracking-[0.14em] text-chilli uppercase">
          Durable Delivery Outbox
        </p>
        <h1 className="font-display mt-1 text-3xl font-extrabold text-charcoal">
          Notifications Outbox
        </h1>
        <p className="mt-1 text-sm text-muted">
          Monitor queued, sent, failed, and cancelled transactional emails. Provider failures never drop saved bookings.
        </p>
      </header>

      <NotificationsManager
        initialItems={await listOutboxItems(150)}
        transportMode={transport.mode}
      />
    </div>
  );
}
