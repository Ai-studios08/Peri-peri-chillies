import React from 'react';
import { MenuManager } from '@/components/admin/MenuManager';
import { requireAdminPageSession } from '@/lib/auth/page-guard';
import { listAllMenuItems } from '@/lib/repositories/content';

export const dynamic = 'force-dynamic';

export default async function AdminMenuPage() {
  const session = await requireAdminPageSession('/admin/menu');
  if (!session) {
    return null;
  }

  const items = listAllMenuItems();

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold tracking-[0.14em] text-chilli uppercase">
          Catalog
        </p>
        <h1 className="font-display mt-1 text-3xl font-extrabold text-charcoal">
          Menu Items
        </h1>
        <p className="mt-1 text-sm text-muted">
          Add, edit, price, approve, or feature dishes. Changes appear immediately on the public menu.
        </p>
      </header>

      <MenuManager initialItems={items} />
    </div>
  );
}
