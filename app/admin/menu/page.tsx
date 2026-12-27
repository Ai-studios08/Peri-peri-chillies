import React from 'react';
import { MenuManager } from '@/components/admin/MenuManager';
import { requireAdminPageSession } from '@/lib/auth/page-guard';
import { listMediaAssets } from '@/lib/media/storage';
import { listAllMenuItems } from '@/lib/repositories/content';

export const dynamic = 'force-dynamic';

export default async function AdminMenuPage() {
  const session = await requireAdminPageSession('/admin/menu', 'menu:manage');
  if (!session) return null;

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold tracking-[0.14em] text-chilli uppercase">
          Catalog & Publication
        </p>
        <h1 className="font-display mt-1 text-3xl font-extrabold text-charcoal">
          Menu & CSV Import
        </h1>
        <p className="mt-1 text-sm text-muted">
          Only approved items with explicit INR prices and availability appear on the public menu.
        </p>
      </header>

      <MenuManager
        initialItems={await listAllMenuItems()}
        mediaAssets={await listMediaAssets()}
      />
    </div>
  );
}
