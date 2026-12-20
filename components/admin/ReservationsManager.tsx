'use client';

import React, { useCallback, useState } from 'react';
import {
  AlertCircle,
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  History,
  Loader2,
  MessageSquare,
  Phone,
  Search,
} from 'lucide-react';
import { AdminModal } from '@/components/admin/AdminModal';
import { StatusPill } from '@/components/admin/StatusPill';
import {
  ALLOWED_STATUS_TRANSITIONS,
  RESERVATION_SOURCES,
  RESERVATION_STATUSES,
  SOURCE_LABELS,
  type ReservationSource,
  type ReservationStatus,
} from '@/lib/constants';
import { formatDateForDisplay, getTodayKolkataDateString } from '@/lib/date-time';
import type { DiningTableRecord } from '@/lib/booking/inventory';
import type {
  ReservationEventRecord,
  StaffReservationView,
} from '@/lib/booking/service';

interface ReservationsManagerProps {
  initialItems: StaffReservationView[];
  initialTotal: number;
  initialDate: string;
  tables: DiningTableRecord[];
  pendingConsumesInventory: boolean;
}

export function ReservationsManager({
  initialItems,
  initialTotal,
  initialDate,
  tables,
  pendingConsumesInventory,
}: ReservationsManagerProps) {
  const diaryRequest = React.useRef(0);
  const historyRequest = React.useRef(0);
  const [items, setItems] = useState<StaffReservationView[]>(initialItems);
  const [total, setTotal] = useState(initialTotal);
  const [page, setPage] = useState(1);
  const pageSize = 25;

  const [dateFilter, setDateFilter] = useState(initialDate);
  const [statusFilter, setStatusFilter] = useState<'all' | ReservationStatus>('all');
  const [kindFilter, setKindFilter] = useState<'all' | 'reservation' | 'celebration'>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | ReservationSource>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [editing, setEditing] = useState<StaffReservationView | null>(null);
  const [events, setEvents] = useState<ReservationEventRecord[]>([]);
  const [editStatus, setEditStatus] = useState<ReservationStatus>('pending');
  const [editAdminNote, setEditAdminNote] = useState('');
  const [editInternalNote, setEditInternalNote] = useState('');
  const [editTableIds, setEditTableIds] = useState<string[]>([]);
  const [reschedDate, setReschedDate] = useState('');
  const [reschedTime, setReschedTime] = useState('');
  const [reschedGuests, setReschedGuests] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const manualAttempt = React.useRef<{ body: string; key: string } | null>(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualForm, setManualForm] = useState({
    kind: 'reservation',
    sourceChannel: 'phone',
    name: '',
    phoneDigits: '',
    email: '',
    date: initialDate || getTodayKolkataDateString(),
    time: '19:00',
    guests: '2',
    occasion: 'Casual Visit',
    seating: 'No Preference',
    arrangements: '',
    notes: '',
    internalNote: '',
    confirmImmediately: true,
    preferredTableIds: [] as string[],
  });

  const loadDiary = useCallback(
    async (opts?: {
      page?: number;
      date?: string;
      status?: string;
      kind?: string;
      source?: string;
      search?: string;
      success?: string;
    }) => {
      const request = ++diaryRequest.current;
      setLoading(true);
      setFeedback(null);
      try {
        const nextPage = opts?.page ?? page;
        const sp = new URLSearchParams({
          page: String(nextPage),
          pageSize: String(pageSize),
        });
        const d = opts?.date ?? dateFilter;
        const st = opts?.status ?? statusFilter;
        const k = opts?.kind ?? kindFilter;
        const so = opts?.source ?? sourceFilter;
        const q = opts?.search ?? search;
        if (d) sp.set('date', d);
        if (st && st !== 'all') sp.set('status', st);
        if (k && k !== 'all') sp.set('kind', k);
        if (so && so !== 'all') sp.set('source', so);
        if (q.trim()) sp.set('search', q.trim());

        const res = await fetch(`/api/admin/reservations?${sp.toString()}`, { cache: 'no-store' });
        const payload = (await res.json()) as {
          error?: string;
          items?: StaffReservationView[];
          total?: number;
          page?: number;
        };
        // A slower previous filter response must never replace the current shift.
        if (request !== diaryRequest.current) return;
        if (!res.ok || !payload.items) {
          setFeedback({ kind: 'err', text: payload.error || 'Could not load diary.' });
          return;
        }
        setItems(payload.items);
        setTotal(payload.total ?? payload.items.length);
        setPage(payload.page ?? nextPage);
        if (opts?.success) setFeedback({ kind: 'ok', text: opts.success });
      } catch {
        if (request === diaryRequest.current) {
          setFeedback({ kind: 'err', text: 'Network error while loading booking diary.' });
        }
      } finally {
        if (request === diaryRequest.current) setLoading(false);
      }
    },
    [page, dateFilter, statusFilter, kindFilter, sourceFilter, search],
  );

  const openEditor = async (item: StaffReservationView) => {
    const request = ++historyRequest.current;
    setEditing(item);
    setEditStatus(item.status);
    setEditAdminNote(item.adminNote ?? '');
    setEditInternalNote(item.internalNote ?? '');
    setEditTableIds(item.assignedTableIds ?? []);
    setReschedDate(item.reservationDate);
    setReschedTime(item.arrivalTime);
    setReschedGuests(String(item.guests));
    setModalError(null);
    setEvents([]);

    try {
      const res = await fetch(`/api/admin/reservations/${item.id}`, { cache: 'no-store' });
      const data = (await res.json()) as { events?: ReservationEventRecord[] };
      if (request === historyRequest.current && res.ok && data.events) setEvents(data.events);
    } catch {
      // Keep editor usable even if event history fails to load
    }
  };

  const handleSaveUpdate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setModalError(null);
    try {
      const res = await fetch(`/api/admin/reservations/${editing.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: editStatus,
          version: editing.version,
          adminNote: editAdminNote,
          internalNote: editInternalNote,
          preferredTableIds: editTableIds.length > 0 ? editTableIds : undefined,
        }),
      });
      const payload = (await res.json()) as {
        error?: string;
        reservation?: StaffReservationView;
        events?: ReservationEventRecord[];
      };
      if (!res.ok || !payload.reservation) {
        setModalError(payload.error || 'Could not update booking.');
        return;
      }
      setEditing(null);
      await loadDiary({
        success: `Updated ${payload.reservation.referenceCode} to ${payload.reservation.status}.`,
      });
    } catch {
      setModalError('Network error while saving update.');
    } finally {
      setSaving(false);
    }
  };

  const handleReschedule = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editing || saving) return;
    setSaving(true);
    setModalError(null);
    try {
      const res = await fetch(`/api/admin/reservations/${editing.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          newDate: reschedDate,
          newTime: reschedTime,
          newGuests: Number(reschedGuests),
          version: editing.version,
          preferredTableIds: editTableIds.length > 0 ? editTableIds : undefined,
        }),
      });
      const payload = (await res.json()) as {
        error?: string;
        reservation?: StaffReservationView;
      };
      if (!res.ok || !payload.reservation) {
        setModalError(payload.error || 'Could not reschedule. Original booking unchanged.');
        return;
      }
      setEditing(null);
      await loadDiary({
        success: `Rescheduled ${payload.reservation.referenceCode} to ${formatDateForDisplay(payload.reservation.reservationDate)} at ${payload.reservation.arrivalTimeLabel} IST.`,
      });
    } catch {
      setModalError('Network error while rescheduling.');
    } finally {
      setSaving(false);
    }
  };

  const handleManualCreate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setModalError(null);
    try {
      const body = JSON.stringify({
        ...manualForm,
        guests: Number(manualForm.guests),
      });
      if (manualAttempt.current?.body !== body) {
        const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), b =>
          b.toString(16).padStart(2, '0')).join('');
        manualAttempt.current = { body, key };
      }
      const res = await fetch('/api/admin/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': manualAttempt.current.key },
        body,
      });
      const payload = (await res.json()) as {
        error?: string;
        reservation?: StaffReservationView;
        errors?: Record<string, string>;
      };
      if (!res.ok || !payload.reservation) {
        const details = Object.values(payload.errors ?? {}).filter(Boolean).join(' ');
        setModalError(details || payload.error || 'Could not create entry.');
        return;
      }
      manualAttempt.current = null;
      setManualForm(form => ({
        ...form, name: '', email: '', phoneDigits: '', notes: '', internalNote: '',
        arrangements: '', preferredTableIds: [], confirmImmediately: false,
      }));
      setManualOpen(false);
      await loadDiary({
        page: 1,
        success: `Saved ${payload.reservation.referenceCode} (${payload.reservation.sourceChannel}, ${payload.reservation.status}).`,
      });
    } catch {
      setModalError('Connection lost. Retry unchanged or search the diary before making another entry.');
    } finally {
      setSaving(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const tableLabelMap = new Map(tables.map((t) => [t.id, `${t.code} (${t.maxCapacity})`]));

  const nextStatusChoices = editing
    ? Array.from(new Set<ReservationStatus>([editing.status, ...ALLOWED_STATUS_TRANSITIONS[editing.status]]))
    : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-coffee/20 bg-cream/60 px-4 py-3 text-xs text-charcoal">
        <span>
          <strong>Inventory policy:</strong>{' '}
          {pendingConsumesInventory
            ? 'Pending requests hold tables.'
            : 'Pending requests do NOT consume physical table inventory until confirmed.'}
        </span>
        <button
          type="button"
          onClick={() => {
            setModalError(null);
            setManualOpen(true);
          }}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-chilli px-3.5 py-1.5 text-xs font-bold text-warm-white hover:bg-chilli-dark"
        >
          <CalendarPlus className="h-4 w-4" aria-hidden="true" />
          <span>Add phone / chat / walk-in</span>
        </button>
      </div>

      {/* Filters */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (search.trim()) {
            setDateFilter('');
            loadDiary({ date: '', page: 1 });
          } else {
            loadDiary({ page: 1 });
          }
        }}
        className="grid grid-cols-1 gap-2.5 rounded-2xl border border-border bg-warm-white p-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-[minmax(14rem,2fr)_1.2fr_1fr_1fr_minmax(11.5rem,1.25fr)]"
      >
        <div className="relative sm:col-span-2 xl:col-span-1">
          <label htmlFor="diary-search" className="sr-only">Lookup reference, guest name, phone</label>
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input
            id="diary-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Lookup ref, name, or phone..."
            className="min-h-[42px] w-full rounded-xl border border-border bg-cream/30 pr-3 pl-9 text-sm text-charcoal"
          />
        </div>
        <input
          type="date"
          aria-label="Filter by IST service date"
          value={dateFilter}
          onChange={(e) => {
            setDateFilter(e.target.value);
            loadDiary({ date: e.target.value, page: 1 });
          }}
          className="min-h-[42px] rounded-xl border border-border bg-cream/30 px-3 text-sm text-charcoal"
        />
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => {
            const v = e.target.value as 'all' | ReservationStatus;
            setStatusFilter(v);
            loadDiary({ status: v, page: 1 });
          }}
          className="min-h-[42px] rounded-xl border border-border bg-cream/30 px-2.5 text-sm capitalize text-charcoal"
        >
          <option value="all">All statuses</option>
          {RESERVATION_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select
          aria-label="Filter by channel"
          value={sourceFilter}
          onChange={(e) => {
            const v = e.target.value as 'all' | ReservationSource;
            setSourceFilter(v);
            loadDiary({ source: v, page: 1 });
          }}
          className="min-h-[42px] rounded-xl border border-border bg-cream/30 px-2.5 text-sm text-charcoal"
        >
          <option value="all">All channels</option>
          {RESERVATION_SOURCES.map((s) => (
            <option key={s} value={s}>{SOURCE_LABELS[s]}</option>
          ))}
        </select>
        <div className="flex gap-2">
          <select
            aria-label="Filter by kind"
            value={kindFilter}
            onChange={(e) => {
              const v = e.target.value as 'all' | 'reservation' | 'celebration';
              setKindFilter(v);
              loadDiary({ kind: v, page: 1 });
            }}
            className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-border bg-cream/30 px-2 text-sm text-charcoal"
          >
            <option value="all">All kinds</option>
            <option value="reservation">Table</option>
            <option value="celebration">Celebration</option>
          </select>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex min-h-[42px] items-center rounded-xl bg-charcoal px-3.5 text-xs font-bold text-warm-white"
          >
            Go
          </button>
        </div>
      </form>

      {feedback && (
        <p
          role={feedback.kind === 'err' ? 'alert' : 'status'}
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.kind === 'err'
              ? 'border-chilli/30 bg-chilli/5 text-chilli'
              : 'border-herb/30 bg-herb/10 text-herb'
          }`}
        >
          {feedback.kind === 'ok' ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> : <AlertCircle className="h-4 w-4" aria-hidden="true" />}
          <span>{feedback.text}</span>
        </p>
      )}

      {/* Results table */}
      {items.length === 0 ? (
        <div className="rounded-2xl border border-border bg-warm-white px-6 py-12 text-center text-sm text-muted">
          No bookings match the current filters.
        </div>
      ) : (
        <div tabIndex={0} role="region" aria-labelledby="res-table-caption" className="admin-table-wrapper">
          <table className="admin-table">
            <caption id="res-table-caption" className="sr-only">Service diary reservations and enquiries</caption>
            <thead>
              <tr>
                <th>Guest & Reference</th>
                <th>Schedule (IST)</th>
                <th>Party & Channel</th>
                <th>Tables & Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <th scope="row">
                    <div className="font-semibold text-charcoal">{item.name}</div>
                    <div className="mt-0.5 font-mono text-xs font-normal text-coffee">
                      {item.referenceCode} · {item.kind}
                    </div>
                    <a href={`tel:${item.phoneE164}`} className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-chilli hover:underline">
                      <Phone className="h-3 w-3" aria-hidden="true" />
                      <span>{item.phoneE164}</span>
                    </a>
                  </th>
                  <td data-label="Schedule">
                    <div className="font-medium text-charcoal">{formatDateForDisplay(item.reservationDate)}</div>
                    <div className="text-xs text-muted">{item.arrivalTimeLabel} IST · {item.diningDurationMin}m</div>
                  </td>
                  <td data-label="Details">
                    <div className="font-medium text-charcoal">{item.guests} guest{item.guests === 1 ? '' : 's'} · {item.occasion}</div>
                    <div className="text-xs text-muted">{SOURCE_LABELS[item.sourceChannel]} · {item.seating}</div>
                    {item.internalNote && (
                      <p className="mt-1 text-xs font-medium text-coffee">Internal: {item.internalNote}</p>
                    )}
                  </td>
                  <td data-label="Status">
                    <StatusPill status={item.status} />
                    {item.assignedTableIds.length > 0 && (
                      <p className="mt-1 font-mono text-[11px] text-charcoal">
                        {item.assignedTableIds.map((id) => tableLabelMap.get(id) ?? id).join(', ')}
                      </p>
                    )}
                    {item.adminNote && (
                      <p className="mt-1 flex items-start gap-1 text-xs text-muted">
                        <MessageSquare className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>{item.adminNote}</span>
                      </p>
                    )}
                  </td>
                  <td data-label="Action">
                    <button
                      type="button"
                      onClick={() => openEditor(item)}
                      disabled={loading || saving}
                      className="inline-flex min-h-[38px] items-center rounded-lg border border-border bg-cream px-3 py-1.5 text-xs font-semibold text-charcoal hover:border-chilli hover:text-chilli"
                    >
                      Manage
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span>Showing {items.length} of {total} booking(s) · Page {page} of {totalPages}</span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => loadDiary({ page: page - 1 })}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-border bg-warm-white px-3 font-semibold text-charcoal disabled:opacity-50"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Prev
          </button>
          <button
            type="button"
            disabled={page >= totalPages || loading}
            onClick={() => loadDiary({ page: page + 1 })}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-border bg-warm-white px-3 font-semibold text-charcoal disabled:opacity-50"
          >
            Next <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Manage Modal */}
      <AdminModal
        open={editing !== null}
        title={editing ? `Manage ${editing.referenceCode}` : 'Manage Booking'}
        subtitle={editing ? `${editing.name} · v${editing.version} · ${SOURCE_LABELS[editing.sourceChannel]}` : undefined}
        maxWidthClass="max-w-[600px]"
        onClose={() => setEditing(null)}
      >
        {editing && (
          <div className="space-y-5">
            {modalError && (
              <p role="alert" className="rounded-xl border border-chilli/30 bg-chilli/5 px-3.5 py-2.5 text-sm font-medium text-chilli">
                {modalError}
              </p>
            )}

            <form onSubmit={handleSaveUpdate} className="space-y-3.5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="m-status" className="mb-1 block text-xs font-semibold text-charcoal">Status</label>
                  <select
                    id="m-status"
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as ReservationStatus)}
                    className="min-h-[42px] w-full rounded-xl border border-border bg-cream/35 px-3 text-sm capitalize"
                  >
                    {nextStatusChoices.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                {tables.length > 0 && (
                  <div>
                    <p className="mb-1 text-xs font-semibold text-charcoal">Assign physical table(s)</p>
                    <div className="flex flex-wrap gap-1.5">
                      {tables.filter((t) => t.isActive).map((tbl) => {
                        const checked = editTableIds.includes(tbl.id);
                        return (
                          <button
                            key={tbl.id}
                            aria-pressed={checked}
                            type="button"
                            onClick={() =>
                              setEditTableIds((prev) =>
                                prev.includes(tbl.id) ? prev.filter((x) => x !== tbl.id) : [...prev, tbl.id],
                              )
                            }
                            className={`min-h-10 min-w-11 rounded-md border px-2 py-1 text-xs font-semibold ${
                              checked ? 'border-chilli bg-chilli text-warm-white' : 'border-border bg-cream text-charcoal'
                            }`}
                          >
                            {tbl.code}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="m-admin-note" className="mb-1 block text-xs font-semibold text-charcoal">
                  Customer-visible cafe note
                </label>
                <textarea
                  id="m-admin-note"
                  rows={2}
                  maxLength={400}
                  value={editAdminNote}
                  onChange={(e) => setEditAdminNote(e.target.value)}
                  className="w-full rounded-xl border border-border bg-cream/35 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label htmlFor="m-internal-note" className="mb-1 block text-xs font-semibold text-coffee">
                  Internal staff note (hidden from customers & WhatsApp)
                </label>
                <textarea
                  id="m-internal-note"
                  rows={2}
                  maxLength={500}
                  value={editInternalNote}
                  onChange={(e) => setEditInternalNote(e.target.value)}
                  className="w-full rounded-xl border border-coffee/30 bg-cream/35 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button type="submit" disabled={saving} className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-chilli px-4 text-sm font-bold text-warm-white disabled:opacity-60">
                  {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  Save status & notes
                </button>
              </div>
            </form>

            {(editing.status === 'pending' || editing.status === 'confirmed') && (
              <form onSubmit={handleReschedule} className="space-y-2.5 border-t border-border pt-4">
                <p className="text-xs font-bold tracking-wide text-coffee uppercase">Reschedule booking</p>
                <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2">
                  <label className="admin-field">
                    New date
                    <input type="date" required value={reschedDate} onChange={(e) => setReschedDate(e.target.value)} className="min-h-[40px] rounded-lg border border-border px-2.5 text-sm" />
                  </label>
                  <label className="admin-field">
                    New time (IST)
                    <input type="time" required value={reschedTime} onChange={(e) => setReschedTime(e.target.value)} className="min-h-[40px] rounded-lg border border-border px-2.5 text-sm" />
                  </label>
                  <label className="admin-field">
                    Guests
                    <input type="number" min={1} max={100} required value={reschedGuests} onChange={(e) => setReschedGuests(e.target.value)} className="min-h-[40px] rounded-lg border border-border px-2.5 text-sm" />
                  </label>
                  <button type="submit" disabled={saving} className="min-h-[40px] rounded-lg bg-charcoal px-3 text-xs font-bold text-warm-white">
                    Move booking
                  </button>
                </div>
              </form>
            )}

            {events.length > 0 && (
              <div className="space-y-2 border-t border-border pt-4">
                <p className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-muted uppercase">
                  <History className="h-3.5 w-3.5" aria-hidden="true" /> Event history
                </p>
                <ul className="max-h-36 space-y-1.5 overflow-y-auto text-xs">
                  {events.map((ev) => (
                    <li key={ev.id} className="rounded-lg bg-cream/60 px-3 py-1.5">
                      <span className="font-mono font-bold text-coffee">{ev.eventType}</span> ({ev.actorRole}) — {ev.summary}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </AdminModal>

      {/* Manual Entry Modal */}
      <AdminModal
        open={manualOpen}
        title="Add phone / WhatsApp / walk-in booking"
        maxWidthClass="max-w-[560px]"
        onClose={() => setManualOpen(false)}
      >
        <form onSubmit={handleManualCreate} className="space-y-3.5">
          {modalError && (
            <p role="alert" className="rounded-xl border border-chilli/30 bg-chilli/5 px-3.5 py-2.5 text-sm font-medium text-chilli">
              {modalError}
            </p>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="man-source" className="mb-1 block text-xs font-semibold">Channel</label>
              <select id="man-source" value={manualForm.sourceChannel} onChange={(e) => setManualForm((f) => ({ ...f, sourceChannel: e.target.value }))} className="min-h-[42px] w-full rounded-xl border border-border px-3 text-sm">
                <option value="phone">Phone call</option>
                <option value="whatsapp">WhatsApp chat</option>
                <option value="walk_in">Walk-in</option>
                <option value="admin_manual">Staff entry</option>
              </select>
            </div>
            <div>
              <label htmlFor="man-kind" className="mb-1 block text-xs font-semibold">Kind</label>
              <select id="man-kind" value={manualForm.kind} onChange={(e) => setManualForm((f) => ({ ...f, kind: e.target.value }))} className="min-h-[42px] w-full rounded-xl border border-border px-3 text-sm">
                <option value="reservation">Table reservation</option>
                <option value="celebration">Celebration enquiry</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="admin-field">
              Guest name
              <input required placeholder="Guest name" value={manualForm.name} onChange={(e) => setManualForm((f) => ({ ...f, name: e.target.value }))} className="min-h-[42px] rounded-xl border border-border px-3 text-sm" />
            </label>
            <label className="admin-field">
              Mobile number
              <input required type="tel" inputMode="tel" placeholder="10-digit Indian mobile" value={manualForm.phoneDigits} onChange={(e) => setManualForm((f) => ({ ...f, phoneDigits: e.target.value }))} className="min-h-[42px] rounded-xl border border-border px-3 text-sm" />
            </label>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1.2fr_1fr_0.8fr]">
            <label className="admin-field">
              Date
              <input type="date" required value={manualForm.date} onChange={(e) => setManualForm((f) => ({ ...f, date: e.target.value }))} className="min-h-[42px] rounded-xl border border-border px-2.5 text-sm" />
            </label>
            <label className="admin-field">
              Time (IST)
              <input type="time" required value={manualForm.time} onChange={(e) => setManualForm((f) => ({ ...f, time: e.target.value }))} className="min-h-[42px] rounded-xl border border-border px-2.5 text-sm" />
            </label>
            <label className="admin-field">
              Guests
              <input type="number" min={1} max={100} required value={manualForm.guests} onChange={(e) => setManualForm((f) => ({ ...f, guests: e.target.value }))} className="min-h-[42px] rounded-xl border border-border px-2.5 text-sm" />
            </label>
          </div>
          <label className="admin-field">
            Internal staff note (optional)
            <input placeholder="Internal staff note (optional)" value={manualForm.internalNote} onChange={(e) => setManualForm((f) => ({ ...f, internalNote: e.target.value }))} className="min-h-[42px] w-full rounded-xl border border-border px-3 text-sm" />
          </label>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-charcoal">
            <input type="checkbox" checked={manualForm.confirmImmediately} onChange={(e) => setManualForm((f) => ({ ...f, confirmImmediately: e.target.checked }))} className="h-4 w-4 accent-chilli" />
            Confirm immediately (allocates physical table if inventory is active)
          </label>
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <button type="button" onClick={() => setManualOpen(false)} className="min-h-[42px] rounded-xl border border-border bg-cream px-4 text-sm font-semibold">Cancel</button>
            <button type="submit" disabled={saving} className="min-h-[42px] rounded-xl bg-chilli px-5 text-sm font-bold text-warm-white disabled:opacity-60">Save entry</button>
          </div>
        </form>
      </AdminModal>
    </div>
  );
}
