import React from 'react';
import { listAuditLogs } from '@/lib/audit';
import { requireAdminPageSession } from '@/lib/auth/page-guard';

export const dynamic = 'force-dynamic';

export default async function AdminAuditLogsPage() {
  const session = await requireAdminPageSession('/admin/audit-logs', 'audit:read');
  if (!session) {
    return null;
  }

  const logs = await listAuditLogs(150);

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold tracking-[0.14em] text-chilli uppercase">
          Security & Accountability
        </p>
        <h1 className="font-display mt-1 text-3xl font-extrabold text-charcoal">
          Audit Log
        </h1>
        <p className="mt-1 text-sm text-muted">
          Read-only chronological trail of authentication, role/access changes, reservation updates, and content mutations. Credentials and tokens are never logged.
        </p>
      </header>

      {logs.length === 0 ? (
        <div className="rounded-2xl border border-border bg-warm-white p-10 text-center text-sm text-muted">
          No audit events recorded yet.
        </div>
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="audit-table-caption"
          className="admin-table-wrapper"
        >
          <table className="admin-table">
            <caption id="audit-table-caption" className="sr-only">
              Chronological administrative and authentication audit events
            </caption>
            <thead>
              <tr>
                <th>Time (UTC)</th>
                <th>Action</th>
                <th>Actor</th>
                <th>Summary</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id}>
                  <th scope="row" className="font-mono text-xs font-normal whitespace-nowrap text-muted">
                    {log.createdAt.replace('T', ' ').slice(0, 19)}
                  </th>
                  <td data-label="Action">
                    <span className="rounded-md bg-cream-deep px-2 py-0.5 font-mono text-xs font-bold text-coffee">
                      {log.action}
                    </span>
                  </td>
                  <td data-label="Actor" className="text-xs text-charcoal">
                    {log.actorEmail || 'system'}
                  </td>
                  <td data-label="Summary" className="text-xs text-muted">
                    {log.summary}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
