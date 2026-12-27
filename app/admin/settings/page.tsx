import React from 'react';
import { SettingsManager } from '@/components/admin/SettingsManager';
import { requireAdminPageSession } from '@/lib/auth/page-guard';
import { getActiveBookingPolicy, listServiceHours } from '@/lib/booking/inventory';
import { getCafeSettings, getSiteContent } from '@/lib/repositories/content';

export const dynamic = 'force-dynamic';

export default async function AdminSettingsPage() {
  const session = await requireAdminPageSession('/admin/settings', 'settings:manage');
  if (!session) return null;

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold tracking-[0.14em] text-chilli uppercase">
          Configuration
        </p>
        <h1 className="font-display mt-1 text-3xl font-extrabold text-charcoal">
          Settings, Policies & Copy
        </h1>
        <p className="mt-1 text-sm text-muted">
          Manage real contact channels, weekly IST hours, versioned booking policies, publication approvals, and homepage copy.
        </p>
      </header>

      <SettingsManager
        initialSettings={await getCafeSettings()}
        initialPolicy={await getActiveBookingPolicy()}
        initialHours={await listServiceHours()}
        initialContent={await getSiteContent()}
      />
    </div>
  );
}
