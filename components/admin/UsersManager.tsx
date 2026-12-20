'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, Search, Shield, UserCheck, UserX } from 'lucide-react';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import type { AccountRole } from '@/lib/auth/permissions';
import type { SafeUserRecord } from '@/lib/repositories/users';

interface PendingAction {
  user: SafeUserRecord;
  role?: AccountRole;
  isActive?: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  danger: boolean;
}

export function UsersManager({
  initialUsers,
  initialMore,
  currentAdminId,
}: {
  initialUsers: SafeUserRecord[];
  initialMore: boolean;
  currentAdminId: string;
}) {
  const [users, setUsers] = useState<SafeUserRecord[]>(initialUsers);
  const [search, setSearch] = useState('');
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [page, setPage] = useState(1);
  const [more, setMore] = useState(initialMore);
  const [requested, setRequested] = useState(false);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!requested) return;
    const controller = new AbortController();
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ page: String(page), q: search });
        const response = await fetch('/api/admin/users?' + params, { signal: controller.signal, cache: 'no-store' });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!controller.signal.aborted) {
          setUsers(data.items);
          setMore(data.hasMore);
        }
      } catch {
        if (!controller.signal.aborted) setFeedback({ kind: 'err', text: 'Could not load accounts. Try again.' });
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [requested, page, search]);

  const executeChange = async () => {
    if (!pending) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/users/${pending.user.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(pending.role !== undefined ? { role: pending.role } : {}),
          ...(pending.isActive !== undefined ? { isActive: pending.isActive } : {}),
        }),
      });
      const payload = (await res.json()) as {
        error?: string;
        user?: SafeUserRecord;
        revokedSessions?: boolean;
      };
      if (!res.ok || !payload.user) {
        setFeedback({ kind: 'err', text: payload.error || 'Could not update user access.' });
        setPending(null);
        return;
      }
      setUsers((prev) =>
        prev.map((u) => (u.id === payload.user!.id ? payload.user! : u)),
      );
      setFeedback({
        kind: 'ok',
        text: `Updated ${payload.user.email} (${payload.user.role}, ${
          payload.user.isActive ? 'active' : 'disabled'
        })${payload.revokedSessions ? ' — active sessions revoked immediately.' : '.'}`,
      });
      setPending(null);
    } catch {
      setFeedback({ kind: 'err', text: 'Network error while updating user.' });
      setPending(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="relative w-full sm:max-w-sm">
        <label htmlFor="admin-users-search" className="sr-only">
          Search accounts by name, email or role
        </label>
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
          aria-hidden="true"
        />
        <input
          id="admin-users-search"
          type="search"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); setRequested(true); }}
          placeholder="Search name, email or role"
          className="min-h-[44px] w-full rounded-xl border border-border bg-warm-white py-2 pr-3 pl-10 text-sm text-charcoal focus:border-chilli focus:outline-none"
        />
      </div>

      <nav aria-label="Account pages" className="flex flex-wrap items-center gap-4 text-sm font-bold">
        {page > 1 && <button className="min-h-11 rounded-lg border border-border bg-warm-white px-3" disabled={loading} onClick={() => setPage(page - 1)}>Previous</button>}
        <span role="status">{loading ? 'Loading…' : users.length ? 'Page ' + page : 'No matching accounts'}</span>
        {more && <button className="min-h-11 rounded-lg border border-border bg-warm-white px-3" disabled={loading} onClick={() => { setRequested(true); setPage(page + 1); }}>Next</button>}
      </nav>

      {feedback && (
        <p
          role={feedback.kind === 'err' ? 'alert' : 'status'}
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.kind === 'err'
              ? 'border-chilli/30 bg-chilli/5 text-chilli'
              : 'border-herb/30 bg-herb/10 text-herb'
          }`}
        >
          {feedback.kind === 'ok' && <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />}
          <span>{feedback.text}</span>
        </p>
      )}

      <div
        tabIndex={0}
        role="region"
        aria-labelledby="users-table-caption"
        className="admin-table-wrapper"
      >
        <table className="admin-table">
          <caption id="users-table-caption" className="sr-only">
            Registered accounts and role assignments
          </caption>
          <thead>
            <tr>
              <th>User</th>
              <th>Role</th>
              <th>Status</th>
              <th>Access Controls</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => {
              const isSelf = user.id === currentAdminId;
              return (
                <tr key={user.id}>
                  <th scope="row">
                    <div className="font-semibold text-charcoal">
                      {user.name}{' '}
                      {isSelf && (
                        <span className="ml-1 rounded bg-cream-deep px-1.5 py-0.5 text-[10px] font-bold text-coffee">
                          You
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-normal text-muted">{user.email}</div>
                    {user.phoneE164 && (
                      <div className="font-mono text-xs font-normal text-muted">
                        {user.phoneE164}
                      </div>
                    )}
                  </th>
                  <td data-label="Role">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold capitalize ${
                        user.role === 'admin'
                          ? 'bg-charcoal text-warm-white'
                          : 'bg-cream-deep text-coffee'
                      }`}
                    >
                      {user.role === 'admin' && <Shield className="h-3 w-3 text-paprika" aria-hidden="true" />}
                      {user.role}
                    </span>
                  </td>
                  <td data-label="Status">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        user.isActive
                          ? 'bg-herb/15 text-herb'
                          : 'bg-chilli/15 text-chilli'
                      }`}
                    >
                      {user.isActive ? 'Active' : 'Disabled'}
                    </span>
                  </td>
                  <td data-label="Controls">
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label={`Set role for ${user.email}`}
                        disabled={isSelf || loading || busy}
                        value={user.role}
                        onChange={(e) => {
                          const selectedRole = e.target.value as AccountRole;
                          if (selectedRole === user.role) return;
                          setPending({
                            user,
                            role: selectedRole,
                            title: `Change role to ${selectedRole}?`,
                            description: `This updates ${user.email} from ${user.role} to ${selectedRole} and immediately revokes all active sessions for this user.`,
                            confirmLabel: `Set as ${selectedRole}`,
                            danger: selectedRole === 'customer',
                          });
                        }}
                        className="min-h-[38px] rounded-lg border border-border bg-cream px-2.5 py-1.5 text-xs font-semibold text-charcoal disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <option value="customer">customer</option>
                        <option value="staff">staff</option>
                        <option value="admin">admin</option>
                      </select>

                      <button
                        type="button"
                        disabled={isSelf || loading || busy}
                        onClick={() =>
                          setPending({
                            user,
                            isActive: !user.isActive,
                            title: user.isActive ? 'Disable account?' : 'Reactivate account?',
                            description: user.isActive
                              ? `Disabling ${user.email} immediately signs them out and blocks new sign-ins until reactivated.`
                              : `Allow ${user.email} to sign in again with their current role (${user.role}).`,
                            confirmLabel: user.isActive ? 'Disable account' : 'Reactivate',
                            danger: user.isActive,
                          })
                        }
                        className={`inline-flex min-h-[38px] items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-45 ${
                          user.isActive
                            ? 'border-chilli/30 text-chilli hover:bg-chilli/5'
                            : 'border-herb/30 text-herb hover:bg-herb/10'
                        }`}
                      >
                        {user.isActive ? (
                          <>
                            <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Disable</span>
                          </>
                        ) : (
                          <>
                            <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Enable</span>
                          </>
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ConfirmDialog
        open={pending !== null}
        title={pending?.title ?? ''}
        description={pending?.description ?? ''}
        confirmLabel={pending?.confirmLabel ?? 'Confirm'}
        danger={pending?.danger ?? true}
        busy={busy}
        onConfirm={executeChange}
        onCancel={() => setPending(null)}
      />
    </div>
  );
}
