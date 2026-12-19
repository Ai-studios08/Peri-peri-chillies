'use client';

import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { getTodayKolkataDateString } from '@/lib/date-time';
import type {
  DiningTableRecord,
  ServiceExceptionRecord,
  TableCombinationRecord,
} from '@/lib/booking/inventory';
import type { SeatingArea, ServiceExceptionKind } from '@/lib/constants';

interface AffectedBooking {
  version: number;
  id: string;
  referenceCode: string;
  name: string;
  date: string;
  timeLabel: string;
  guests: number;
}

export function TablesManager({
  initialTables,
  initialCombinations,
  initialExceptions,
}: {
  initialTables: DiningTableRecord[];
  initialCombinations: TableCombinationRecord[];
  initialExceptions: ServiceExceptionRecord[];
}) {
  const [tables, setTables] = useState(initialTables);
  const [combos, setCombos] = useState(initialCombinations);
  const [exceptions, setExceptions] = useState(initialExceptions);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [affected, setAffected] = useState<AffectedBooking[]>([]);

  const [review, setReview] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const [tableForm, setTableForm] = useState({
    code: '',
    label: '',
    minCapacity: '2',
    maxCapacity: '4',
    seatingArea: 'open-air' as SeatingArea,
  });

  const [comboForm, setComboForm] = useState({
    code: '',
    label: '',
    minCapacity: '5',
    maxCapacity: '8',
    seatingArea: 'open-air' as SeatingArea,
    memberTableIds: [] as string[],
  });

  const [excForm, setExcForm] = useState({
    exceptionDate: getTodayKolkataDateString(),
    kind: 'closed' as ServiceExceptionKind,
    startLocal: '',
    endLocal: '',
    tableId: '',
    opensLocal: '10:00',
    closesLocal: '22:00',
    lastArrivalLocal: '20:30',
    reason: '',
  });

  const reload = async () => {
    const res = await fetch('/api/admin/tables', { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    setTables(data.tables);
    setCombos(data.combinations);
    setExceptions(data.exceptions);
  };

  const addTable = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch('/api/admin/tables', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        entity: 'table',
        ...tableForm,
        minCapacity: Number(tableForm.minCapacity),
        maxCapacity: Number(tableForm.maxCapacity),
        isActive: true,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ kind: 'err', text: data.error || 'Could not add table.' });
      return;
    }
    setTableForm({ code: '', label: '', minCapacity: '2', maxCapacity: '4', seatingArea: 'open-air' });
    setFeedback({ kind: 'ok', text: `Added table ${data.table.code}.` });
    await reload();
  };

  const toggleTableActive = async (tbl: DiningTableRecord, acknowledgeAffected = false) => {
    setFeedback(null);
    setAffected([]);
    setReview(null);
    const res = await fetch('/api/admin/tables', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        entity: 'table',
        id: tbl.id,
        code: tbl.code,
        label: tbl.label,
        minCapacity: tbl.minCapacity,
        maxCapacity: tbl.maxCapacity,
        seatingArea: tbl.seatingArea,
        isActive: !tbl.isActive,
        acknowledgeAffected,
      }),
    });
    const data = await res.json();
    if (res.status === 409 && data.code === 'affected_bookings') {
      setAffected(data.affected || []);
      setFeedback({ kind: 'err', text: data.error });
      return;
    }
    if (!res.ok) {
      setFeedback({ kind: 'err', text: data.error || 'Could not update table.' });
      return;
    }
    setFeedback({ kind: 'ok', text: `Table ${tbl.code} is now ${!tbl.isActive ? 'active' : 'out of service'}.` });
    await reload();
  };

  const addCombo = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch('/api/admin/tables', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        entity: 'combination',
        ...comboForm,
        minCapacity: Number(comboForm.minCapacity),
        maxCapacity: Number(comboForm.maxCapacity),
        isActive: true,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ kind: 'err', text: data.error || 'Could not save combination.' });
      return;
    }
    setComboForm({ code: '', label: '', minCapacity: '5', maxCapacity: '8', seatingArea: 'open-air', memberTableIds: [] });
    setFeedback({ kind: 'ok', text: `Saved combination ${data.combination.code}.` });
    await reload();
  };

  const addException = async (e?: React.FormEvent<HTMLFormElement>) => {
    e?.preventDefault();
    if (closing) return;
    const acknowledged = !e && review === JSON.stringify(excForm);
    setClosing(true);
    try {
      setFeedback(null);
      setAffected([]);
      setReview(null);
      const res = await fetch('/api/admin/tables', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entity: 'exception',
          reviewed: acknowledged ? affected.map(b => b.id + ':' + b.version) : [],
          ...excForm,
          tableId: excForm.tableId || null,
          startLocal: excForm.startLocal || null,
          endLocal: excForm.endLocal || null,
        }),
      });
      const data = await res.json();
      if (res.status === 409 && data.code === 'affected_bookings') {
        setAffected(data.affected || []);
        setReview(JSON.stringify(excForm));
        window.scrollTo({ top: 0 });
        setFeedback({ kind: 'err', text: data.error });
        return;
      }
      if (!res.ok) {
        setFeedback({ kind: 'err', text: data.error || 'Could not save closure/block.' });
        return;
      }
      setExcForm((f) => ({ ...f, reason: '', startLocal: '', endLocal: '' }));
      setFeedback({ kind: 'ok', text: `Added ${data.exception.kind} on ${data.exception.exceptionDate}.` });
      await reload();
    } catch {
      setFeedback({ kind: 'err', text: 'Check the closures list before retrying.' });
    } finally {
      setClosing(false);
    }
  };

  return (
    <div className="space-y-8">
      {feedback && (
        <p role={feedback.kind === 'err' ? 'alert' : 'status'} className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium ${feedback.kind === 'err' ? 'border-chilli/30 bg-chilli/5 text-chilli' : 'border-herb/30 bg-herb/10 text-herb'}`}>
          {feedback.kind === 'ok' ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> : <AlertTriangle className="h-4 w-4" aria-hidden="true" />}
          <span>{feedback.text}</span>
        </p>
      )}

      {affected.length > 0 && (
        <div className="rounded-2xl border border-paprika/40 bg-paprika/10 p-4 text-sm text-charcoal">
          <p className="font-bold">Affected confirmed bookings requiring explicit review:</p>
          <ul className="mt-2 space-y-1 text-xs">
            {affected.map((b) => (
              <li key={b.id} className="font-mono">
                {b.referenceCode} — {b.name} ({b.guests} guests) · {b.date} {b.timeLabel}
              </li>
            ))}
          </ul>
          {review === JSON.stringify(excForm) && (
            <div className="mt-3 space-y-2">
              <p>Saving keeps these bookings confirmed. Contact each guest and arrange a change in the diary.</p>
              <button type="button" disabled={closing} onClick={() => void addException()}
                className="min-h-11 rounded-lg bg-chilli px-4 font-bold text-white">
                Reviewed bookings · save {excForm.kind.replaceAll('_', ' ')} for {excForm.exceptionDate}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Physical Tables */}
      <section className="space-y-4 rounded-2xl border border-border bg-warm-white p-6">
        <h2 className="font-display text-xl font-bold text-charcoal">Physical dining tables</h2>
        <p className="text-xs text-muted">
          No speculative tables are pre-seeded. Add the cafe&apos;s real tables before enabling instant confirmation in Settings & Policies.
        </p>
        <form onSubmit={addTable} className="grid gap-2.5 sm:grid-cols-6">
          <input required placeholder="Code (e.g. T1)" value={tableForm.code} onChange={(e) => setTableForm((f) => ({ ...f, code: e.target.value }))} className="min-h-[40px] rounded-lg border border-border px-3 text-sm" />
          <input required placeholder="Label" value={tableForm.label} onChange={(e) => setTableForm((f) => ({ ...f, label: e.target.value }))} className="min-h-[40px] rounded-lg border border-border px-3 text-sm sm:col-span-2" />
          <input type="number" min={1} max={30} required value={tableForm.minCapacity} onChange={(e) => setTableForm((f) => ({ ...f, minCapacity: e.target.value }))} className="min-h-[40px] rounded-lg border border-border px-2 text-sm" />
          <input type="number" min={1} max={30} required value={tableForm.maxCapacity} onChange={(e) => setTableForm((f) => ({ ...f, maxCapacity: e.target.value }))} className="min-h-[40px] rounded-lg border border-border px-2 text-sm" />
          <button type="submit" className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg bg-chilli px-3 text-xs font-bold text-warm-white">
            <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add table
          </button>
        </form>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {tables.map((t) => (
            <div key={t.id} className="flex items-center justify-between gap-2 rounded-xl border border-border bg-cream/40 px-4 py-3 text-sm">
              <div>
                <p className="font-bold text-charcoal">{t.code} · {t.label}</p>
                <p className="text-xs text-muted">{t.minCapacity}–{t.maxCapacity} guests · {t.seatingArea}</p>
              </div>
              <button
                type="button"
                onClick={() => toggleTableActive(t)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-bold ${t.isActive ? 'bg-herb/15 text-herb' : 'bg-chilli/15 text-chilli'}`}
              >
                {t.isActive ? 'Active' : 'Out of service'}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Permitted Combinations */}
      <section className="space-y-4 rounded-2xl border border-border bg-warm-white p-6">
        <h2 className="font-display text-xl font-bold text-charcoal">Permitted table combinations</h2>
        {tables.length >= 2 && (
          <form onSubmit={addCombo} className="space-y-3">
            <div className="grid gap-2.5 sm:grid-cols-4">
              <input required placeholder="Code (e.g. T1+T2)" value={comboForm.code} onChange={(e) => setComboForm((f) => ({ ...f, code: e.target.value }))} className="min-h-[40px] rounded-lg border border-border px-3 text-sm" />
              <input required placeholder="Label" value={comboForm.label} onChange={(e) => setComboForm((f) => ({ ...f, label: e.target.value }))} className="min-h-[40px] rounded-lg border border-border px-3 text-sm" />
              <input type="number" min={2} max={50} value={comboForm.minCapacity} onChange={(e) => setComboForm((f) => ({ ...f, minCapacity: e.target.value }))} className="min-h-[40px] rounded-lg border border-border px-2 text-sm" />
              <input type="number" min={2} max={50} value={comboForm.maxCapacity} onChange={(e) => setComboForm((f) => ({ ...f, maxCapacity: e.target.value }))} className="min-h-[40px] rounded-lg border border-border px-2 text-sm" />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {tables.map((t) => {
                const picked = comboForm.memberTableIds.includes(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() =>
                      setComboForm((f) => ({
                        ...f,
                        memberTableIds: picked
                          ? f.memberTableIds.filter((x) => x !== t.id)
                          : [...f.memberTableIds, t.id],
                      }))
                    }
                    className={`rounded-md border px-2.5 py-1 text-xs font-semibold ${picked ? 'border-chilli bg-chilli text-warm-white' : 'border-border bg-cream text-charcoal'}`}
                  >
                    {t.code}
                  </button>
                );
              })}
              <button type="submit" className="ml-auto min-h-[38px] rounded-lg bg-charcoal px-4 text-xs font-bold text-warm-white">
                Save combination
              </button>
            </div>
          </form>
        )}
        <div className="space-y-2 text-sm">
          {combos.map((c) => (
            <div key={c.id} className="flex items-center justify-between rounded-xl border border-border bg-cream/40 px-4 py-2.5">
              <span><strong>{c.code}</strong> · {c.label} ({c.minCapacity}–{c.maxCapacity})</span>
              <button
                type="button"
                aria-label={`Delete combination ${c.code}`}
                onClick={async () => {
                  await fetch(`/api/admin/tables/${c.id}?type=combination`, { method: 'DELETE' });
                  await reload();
                }}
                className="text-chilli"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Closures / Time Blocks / Overrides */}
      <section className="space-y-4 rounded-2xl border border-border bg-warm-white p-6">
        <h2 className="font-display text-xl font-bold text-charcoal">Closures, holidays & time blocks</h2>
        <form onSubmit={addException} className="grid gap-2.5 sm:grid-cols-3">
          <input type="date" aria-label="Exception date" required value={excForm.exceptionDate} onChange={(e) => setExcForm((f) => ({ ...f, exceptionDate: e.target.value }))} className="min-h-[40px] rounded-lg border border-border px-3 text-sm" />
          <select aria-label="Exception type" value={excForm.kind} onChange={(e) => setExcForm((f) => ({ ...f, kind: e.target.value as ServiceExceptionKind, startLocal: '', endLocal: '', tableId: '' }))} className="min-h-[40px] rounded-lg border border-border px-3 text-sm">
            <option value="closed">Closed (full day)</option>
            <option value="holiday">Holiday</option>
            <option value="private_event">Private event</option>
            <option value="time_block">Block time range</option>
            <option value="override_hours">Override hours</option>
          </select>
          <input required placeholder="Reason" value={excForm.reason} onChange={(e) => setExcForm((f) => ({ ...f, reason: e.target.value }))} className="min-h-[40px] rounded-lg border border-border px-3 text-sm" />
          {(excForm.kind === 'time_block' || excForm.kind === 'private_event') && (
            <>
              <input type="time" placeholder="Start" value={excForm.startLocal} onChange={(e) => setExcForm((f) => ({ ...f, startLocal: e.target.value }))} className="min-h-[40px] rounded-lg border border-border px-3 text-sm" />
              <input type="time" placeholder="End" value={excForm.endLocal} onChange={(e) => setExcForm((f) => ({ ...f, endLocal: e.target.value }))} className="min-h-[40px] rounded-lg border border-border px-3 text-sm" />
              <select value={excForm.tableId} onChange={(e) => setExcForm((f) => ({ ...f, tableId: e.target.value }))} className="min-h-[40px] rounded-lg border border-border px-3 text-sm">
                <option value="">All tables (cafe-wide)</option>
                {tables.map((t) => <option key={t.id} value={t.id}>{t.code}</option>)}
              </select>
            </>
          )}
          <button type="submit" className="min-h-[40px] rounded-lg bg-chilli px-4 text-xs font-bold text-warm-white">
            Save exception
          </button>
        </form>

        <ul className="space-y-2 text-sm">
          {exceptions.map((ex) => (
            <li key={ex.id} className="flex items-center justify-between rounded-xl border border-border bg-cream/40 px-4 py-2.5">
              <span><strong>{ex.exceptionDate}</strong> · <span className="capitalize">{ex.kind}</span> — {ex.reason}</span>
              <button
                type="button"
                aria-label={`Delete exception on ${ex.exceptionDate}`}
                onClick={async () => {
                  await fetch(`/api/admin/tables/${ex.id}?type=exception`, { method: 'DELETE' });
                  await reload();
                }}
                className="text-chilli"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
