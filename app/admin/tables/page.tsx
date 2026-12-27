import React from 'react';
import { TablesManager } from '@/components/admin/TablesManager';
import { requireAdminPageSession } from '@/lib/auth/page-guard';
import {
  listDiningTables,
  listServiceExceptions,
  listTableCombinations,
} from '@/lib/booking/inventory';

export const dynamic = 'force-dynamic';

export default async function AdminTablesPage() {
  const session = await requireAdminPageSession('/admin/tables', 'tables:manage');
  if (!session) return null;

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold tracking-[0.14em] text-chilli uppercase">
          Inventory & Closures
        </p>
        <h1 className="font-display mt-1 text-3xl font-extrabold text-charcoal">
          Tables & Service Exceptions
        </h1>
        <p className="mt-1 text-sm text-muted">
          Configure physical tables, permitted table joins, holiday closures, and time blocks. Disabling a table or closing time checks confirmed bookings first.
        </p>
      </header>

      <TablesManager
        initialTables={await listDiningTables()}
        initialCombinations={await listTableCombinations()}
        initialExceptions={await listServiceExceptions()}
      />
    </div>
  );
}
