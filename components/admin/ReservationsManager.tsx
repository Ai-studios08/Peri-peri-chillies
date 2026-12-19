'use client';

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  MessageSquare,
  Phone,
  Search,
} from 'lucide-react';
import { AdminModal } from '@/components/admin/AdminModal';
import { StatusPill } from '@/components/admin/StatusPill';
import { formatDateForDisplay } from '@/lib/date-time';
import {
  RESERVATION_STATUSES,
  type ReservationStatus,
} from '@/lib/constants';
import type { ReservationRecord } from '@/lib/repositories/reservations';

interface ReservationsManagerProps {
  initialItems: ReservationRecord[];
}

export function ReservationsManager({
  initialItems,
}: ReservationsManagerProps) {
  const [items, setItems] = useState<ReservationRecord[]>(initialItems);
  const [statusFilter, setStatusFilter] = useState<'all' | ReservationStatus>('all');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<ReservationRecord | null>(null);
  const [editStatus, setEditStatus] = useState<ReservationStatus>('pending');
  const [editNote, setEditNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const matchStatus = statusFilter === 'all' || item.status === statusFilter;
      const matchSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.referenceCode.toLowerCase().includes(q) ||
        item.phoneE164.toLowerCase().includes(q) ||
        item.occasion.toLowerCase().includes(q);
      return matchStatus && matchSearch;
    });
  }, [items, statusFilter, search]);

  const openEditor = (item: ReservationRecord) => {
    setEditing(item);
    setEditStatus(item.status);
    setEditNote(item.adminNote ?? '');
    setModalError(null);
    setFeedback(null);
  };

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setModalError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/reservations/${editing.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: editStatus, adminNote: editNote }),
      });
      const payload = (await res.json()) as {
        error?: string;
        reservation?: ReservationRecord;
      };
      if (!res.ok || !payload.reservation) {
        setModalError(payload.error || 'Could not update request.');
        return;
      }
      setItems((prev) =>
        prev.map((row) =>
          row.id === payload.reservation!.id ? payload.reservation! : row,
        ),
      );
      setEditing(null);
      setFeedback({
        kind: 'ok',
        text: `Updated ${payload.reservation.referenceCode} to ${payload.reservation.status}.`,
      });
    } catch {
      setModalError('Network error while updating request.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <label htmlFor="admin-res-search" className="sr-only">
            Search reservations by guest name, reference code, phone or occasion
          </label>
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            id="admin-res-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, ref, phone or occasion"
            className="min-h-[44px] w-full rounded-xl border border-border bg-warm-white py-2 pr-3 pl-10 text-sm text-charcoal focus:border-chilli focus:outline-none"
          />
        </div>

        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          {(['all', ...RESERVATION_STATUSES] as const).map((status) => {
            const active = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`min-h-[40px] shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold capitalize transition ${
                  active
                    ? 'border-chilli bg-chilli text-warm-white'
                    : 'border-border bg-warm-white text-charcoal hover:border-chilli/40'
                }`}
              >
                {status}
              </button>
            );
          })}
        </div>
      </div>

      {feedback && (
        <p
          role={feedback.kind === 'err' ? 'alert' : 'status'}
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.kind === 'err'
              ? 'border-chilli/30 bg-chilli/5 text-chilli'
              : 'border-herb/30 bg-herb/10 text-herb'
          }`}
        >
          {feedback.kind === 'ok' && (
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{feedback.text}</span>
        </p>
      )}

      {/* Responsive Table / Cards */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-border bg-warm-white px-6 py-12 text-center text-sm text-muted">
          No reservation or celebration requests match the current filters.
        </div>
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="res-table-caption"
          className="admin-table-wrapper"
        >
          <table className="admin-table">
            <caption id="res-table-caption" className="sr-only">
              Table reservation and celebration requests
            </caption>
            <thead>
              <tr>
                <th>Guest & Reference</th>
                <th>Schedule</th>
                <th>Guests / Occasion</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr key={item.id}>
                  <th scope="row">
                    <div className="font-semibold text-charcoal">{item.name}</div>
                    <div className="mt-0.5 font-mono text-xs font-normal text-coffee">
                      {item.referenceCode} · {item.kind}
                    </div>
                    <a
                      href={`tel:${item.phoneE164}`}
                      className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-chilli hover:underline"
                    >
                      <Phone className="h-3 w-3" aria-hidden="true" />
                      <span>{item.phoneE164}</span>
                    </a>
                  </th>
                  <td data-label="Schedule">
                    <div className="font-medium text-charcoal">
                      {formatDateForDisplay(item.reservationDate)}
                    </div>
                    <div className="text-xs text-muted">{item.arrivalTimeLabel} IST</div>
                  </td>
                  <td data-label="Details">
                    <div className="font-medium text-charcoal">
                      {item.guests} guest{item.guests === 1 ? '' : 's'} · {item.occasion}
                    </div>
                    <div className="text-xs text-muted">{item.seating}</div>
                    {item.notes && (
                      <div className="mt-1 text-xs text-charcoal/80">
                        Note: {item.notes}
                      </div>
                    )}
                    {item.arrangements && (
                      <div className="mt-1 text-xs text-charcoal/80">
                        Setup: {item.arrangements}
                      </div>
                    )}
                  </td>
                  <td data-label="Status">
                    <StatusPill status={item.status} />
                    {item.adminNote && (
                      <p className="mt-1.5 flex items-start gap-1 text-xs text-muted">
                        <MessageSquare className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>{item.adminNote}</span>
                      </p>
                    )}
                  </td>
                  <td data-label="Action">
                    <button
                      type="button"
                      onClick={() => openEditor(item)}
                      className="inline-flex min-h-[40px] items-center rounded-lg border border-border bg-cream px-3 py-1.5 text-xs font-semibold text-charcoal hover:border-chilli hover:text-chilli"
                    >
                      Update
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Update Modal */}
      <AdminModal
        open={editing !== null}
        title={editing ? `Update ${editing.referenceCode}` : 'Update Request'}
        subtitle={
          editing
            ? `${editing.name} · ${formatDateForDisplay(editing.reservationDate)} at ${editing.arrivalTimeLabel} (${editing.guests} guests)`
            : undefined
        }
        maxWidthClass="max-w-[480px]"
        onClose={() => setEditing(null)}
      >
        {editing && (
          <form onSubmit={handleSave} className="space-y-4">
              {modalError && (
                <p
                  role="alert"
                  className="rounded-xl border border-chilli/30 bg-chilli/5 px-3.5 py-2.5 text-sm font-medium text-chilli"
                >
                  {modalError}
                </p>
              )}
              <div>
                <label
                  htmlFor="edit-res-status"
                  className="mb-1 block text-sm font-semibold text-charcoal"
                >
                  Status
                </label>
                <select
                  id="edit-res-status"
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as ReservationStatus)}
                  className="min-h-[44px] w-full rounded-xl border border-border bg-cream/35 px-3 py-2 text-sm capitalize text-charcoal focus:border-chilli focus:bg-warm-white focus:outline-none"
                >
                  {RESERVATION_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="edit-res-note"
                  className="mb-1 block text-sm font-semibold text-charcoal"
                >
                  Note visible to customer (optional)
                </label>
                <textarea
                  id="edit-res-note"
                  rows={3}
                  maxLength={400}
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  placeholder="e.g. Open-air table reserved near the greenery."
                  className="w-full rounded-xl border border-border bg-cream/35 px-3 py-2 text-sm text-charcoal focus:border-chilli focus:bg-warm-white focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="inline-flex min-h-[44px] items-center rounded-xl border border-border bg-cream px-4 py-2 text-sm font-semibold text-charcoal hover:bg-cream-deep"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-chilli px-5 py-2 text-sm font-bold text-warm-white hover:bg-chilli-dark disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  <span>Save Update</span>
                </button>
              </div>
          </form>
        )}
      </AdminModal>
    </div>
  );
}
