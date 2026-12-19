import React from 'react';
import { SettingsManager } from '@/components/admin/SettingsManager';
import { requireAdminPageSession } from '@/lib/auth/page-guard';
import { getCafeSettings } from '@/lib/repositories/content';

export const dynamic = 'force-dynamic';

export default async function AdminSettingsPage() {
  const session = await requireAdminPageSession('/admin/settings');
  if (!session) {
    return null;
  }

  const settings = getCafeSettings();

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold tracking-[0.14em] text-chilli uppercase">
          Configuration
        </p>
        <h1 className="font-display mt-1 text-3xl font-extrabold text-charcoal">
          Cafe Settings & Flags
        </h1>
        <p className="mt-1 text-sm text-muted">
          Update opening hours, reservation slot rules, phone/WhatsApp details, brand taglines, and launch approval flags.
        </p>
      </header>

      <SettingsManager initialSettings={settings} />
    </div>
  );
}
