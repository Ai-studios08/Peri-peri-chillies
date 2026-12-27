import React from 'react';
import { UsersManager } from '@/components/admin/UsersManager';
import { requireAdminPageSession } from '@/lib/auth/page-guard';
import { listUserPage } from '@/lib/repositories/users';

export const dynamic = 'force-dynamic';

export default async function AdminUsersPage() {
  const session = await requireAdminPageSession('/admin/users', 'users:manage');
  if (!session) {
    return null;
  }

  const users = await listUserPage();

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold tracking-[0.14em] text-chilli uppercase">
          Access Control
        </p>
        <h1 className="font-display mt-1 text-3xl font-extrabold text-charcoal">
          Users & Roles
        </h1>
        <p className="mt-1 text-sm text-muted">
          Role changes and account disables take effect immediately by revoking active sessions. Self-lockout and removing the last active admin are blocked.
        </p>
      </header>

      <UsersManager initialUsers={users.items} initialMore={users.hasMore} currentAdminId={session.user.id} />
    </div>
  );
}
