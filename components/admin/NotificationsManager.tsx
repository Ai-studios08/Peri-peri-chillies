'use client';

import React, { useState } from 'react';
import { Loader2, Play, RotateCcw } from 'lucide-react';
import type { OutboxRecord } from '@/lib/notifications/outbox';

export function NotificationsManager({
  initialItems,
  transportMode,
}: {
  initialItems: OutboxRecord[];
  transportMode: 'smtp' | 'local_mailbox' | 'unconfigured';
}) {
  const [items, setItems] = useState(initialItems);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const processBatch = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/admin/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'process' }),
      });
      const data = await res.json();
      if (res.ok && data.items) {
        setItems(data.items);
        setMsg(`Processed ${data.result.processed}: sent=${data.result.sent}, retried=${data.result.retried}, failed=${data.result.failed}`);
      } else {
        setMsg(data.error || 'Could not process outbox.');
      }
    } catch {
      setMsg('Could not confirm the batch result. Refresh the outbox before trying again.');
    } finally {
      setBusy(false);
    }
  };

  const retryOne = async (id: string) => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/admin/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'retry', id }),
      });
      const data = await res.json();
      if (!res.ok || !data.item) {
        setMsg(data.error || 'Could not queue this email.');
        return;
      }
      setItems(current => current.map(item => item.id === id ? data.item : item));
      setMsg('Email queued for another attempt.');
    } catch {
      setMsg('Could not confirm the retry. Refresh the outbox before trying again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-warm-white p-4">
        <div className="text-sm">
          <p className="font-bold text-charcoal">
            Transport mode: <span className="font-mono text-chilli">{transportMode}</span>
          </p>
          {transportMode === 'unconfigured' && (
            <p className="text-xs text-muted">
              Set SMTP_HOST and EMAIL_FROM on the server to deliver outbound emails. Bookings remain saved regardless.
            </p>
          )}
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={processBatch}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-chilli px-4 text-xs font-bold text-warm-white disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
          Process pending batch
        </button>
      </div>

      {msg && <p role="status" className="rounded-xl bg-cream/70 px-4 py-2.5 text-sm font-medium text-charcoal">{msg}</p>}

      {items.length === 0 ? (
        <p className="rounded-2xl border border-border bg-warm-white p-8 text-center text-sm text-muted">
          No email notifications queued yet.
        </p>
      ) : (
        <div tabIndex={0} role="region" aria-label="Notification outbox" className="admin-table-wrapper">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Event</th>
                <th>Recipient</th>
                <th>Template / Status</th>
                <th>Attempts</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <th scope="row" className="font-mono text-xs font-normal text-coffee">{item.eventKey}</th>
                  <td data-label="Recipient" className="text-xs text-charcoal">{item.recipient}</td>
                  <td data-label="Status">
                    <span className="font-semibold capitalize">{item.status}</span> · <span className="text-xs text-muted">{item.template}</span>
                    {item.lastError && <p className="mt-1 text-xs text-chilli">{item.lastError}</p>}
                  </td>
                  <td data-label="Attempts" className="text-xs">{item.attempts}/{item.maxAttempts}</td>
                  <td data-label="Action">
                    {item.status === 'failed' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => retryOne(item.id)}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-border bg-cream px-2.5 text-xs font-semibold"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Retry
                      </button>
                    )}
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
