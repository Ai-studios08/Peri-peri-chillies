'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { getTodayKolkataDateString } from '@/lib/date-time';
import type {
  DiningTableRecord,
  ServiceExceptionRecord,
  TableCombinationRecord,
} from '@/lib/booking/inventory';
import { SEATING_AREAS, type SeatingArea, type ServiceExceptionKind } from '@/lib/constants';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';

interface AffectedBooking {
  version: number;
  id: string;
  referenceCode: string;
  name: string;
  date: string;
  timeLabel: string;
  guests: number;
}

interface TableFields {
  code: string;
  label: string;
  minCapacity: string;
  maxCapacity: string;
  seatingArea: SeatingArea;
}

function TableInputs({ value, onChange, combination = false }: {
  value: TableFields;
  onChange: (fields: TableFields) => void;
  combination?: boolean;
}) {
  const inputClass = 'min-h-11 rounded-lg border border-border px-2.5 text-sm';
  return (
    <>
      <label className="admin-field">
        Code
        <input
          required
          maxLength={20}
          placeholder={combination ? 'Code (e.g. T1+T2)' : 'Code (e.g. T1)'}
          value={value.code}
          onChange={(e) => onChange({ ...value, code: e.target.value })}
          className={inputClass}
        />
      </label>
      <label className="admin-field">
        Label
        <input
          required
          minLength={2}
          maxLength={60}
          placeholder="Label"
          value={value.label}
          onChange={(e) => onChange({ ...value, label: e.target.value })}
          className={inputClass}
        />
      </label>
      {(['minCapacity', 'maxCapacity'] as const).map(key => (
        <label key={key} className="admin-field">
          {key === 'minCapacity' ? 'Min guests' : 'Max guests'}
          <input
            type="number"
            min={combination ? 2 : 1}
            max={50}
            required
            value={value[key]}
            onChange={(e) => onChange({ ...value, [key]: e.target.value })}
            className={inputClass}
          />
        </label>
      ))}
      <label className="admin-field">
        Seating area
        <select
          value={value.seatingArea}
          onChange={(e) => onChange({ ...value, seatingArea: e.target.value as SeatingArea })}
          className={inputClass}
        >
          {SEATING_AREAS.map(area => <option key={area} value={area}>{area}</option>)}
        </select>
      </label>
    </>
  );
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

  const feedbackRef = useRef<HTMLParagraphElement>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'combination' | 'exception';
    id: string;
    label: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [savingInventory, setSavingInventory] = useState(false);

  useEffect(() => {
    if (feedback?.kind === 'err') {
      feedbackRef.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [feedback]);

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
    if (!res.ok) throw new Error('Could not reload the table list.');
    const data = await res.json();
    setTables(data.tables);
    setCombos(data.combinations);
    setExceptions(data.exceptions);
  };

  const deleteRule = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setFeedback(null);
    setAffected([]);
    setReview(null);
    try {
      const { type, id, label } = deleteTarget;
      const response = await fetch(`/api/admin/tables/${id}?type=${type}`, { method: 'DELETE' });
      if (!response.ok) {
        const data = await response.json();
        setAffected(data.affected ?? []);
        setFeedback({ kind: 'err', text: data.error || `Could not delete ${type}.` });
        return;
      }
      await reload();
      setFeedback({ kind: 'ok', text: `Deleted ${type} ${label}.` });
    } catch {
      setFeedback({ kind: 'err', text: 'Could not verify this change. Refresh the list before retrying.' });
    } finally {
      setDeleteTarget(null);
      setDeleting(false);
    }
  };

  const saveInventory = async (
    entity: 'table' | 'combination',
    fields: TableFields | DiningTableRecord,
    successMessage: string,
    resetForm?: () => void,
  ) => {
    if (savingInventory) return;
    setSavingInventory(true);
    setFeedback(null);
    setAffected([]);
    setReview(null);
    try {
      const response = await fetch('/api/admin/tables', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entity,
          isActive: true,
          ...fields,
          minCapacity: Number(fields.minCapacity),
          maxCapacity: Number(fields.maxCapacity),
        }),
      });
      if (!response.ok) {
        const data = await response.json();
        setAffected(data.affected ?? []);
        setFeedback({ kind: 'err', text: data.error || `Could not save ${entity}.` });
        return;
      }
      resetForm?.();
      await reload();
      setFeedback({ kind: 'ok', text: successMessage });
    } catch {
      setFeedback({ kind: 'err', text: 'Could not verify this change. Refresh the list before retrying.' });
    } finally {
      setSavingInventory(false);
    }
  };

  const addTable = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void saveInventory('table', tableForm, `Added table ${tableForm.code}.`, () => {
      setTableForm({ code: '', label: '', minCapacity: '2', maxCapacity: '4', seatingArea: 'open-air' });
    });
  };

  const toggleTableActive = (table: DiningTableRecord) => {
    void saveInventory(
      'table',
      { ...table, isActive: !table.isActive },
      `Table ${table.code} is now ${table.isActive ? 'out of service' : 'active'}.`,
    );
  };

  const addCombo = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void saveInventory('combination', comboForm, `Saved combination ${comboForm.code}.`, () => {
      setComboForm({ code: '', label: '', minCapacity: '5', maxCapacity: '8', seatingArea: 'open-air', memberTableIds: [] });
    });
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
          opensLocal: excForm.kind === 'override_hours' ? excForm.opensLocal : null,
          closesLocal: excForm.kind === 'override_hours' ? excForm.closesLocal : null,
          lastArrivalLocal: excForm.kind === 'override_hours' ? excForm.lastArrivalLocal : null,
          tableId: excForm.tableId || null,
          startLocal: excForm.startLocal || null,
          endLocal: excForm.endLocal || null,
        }),
      });
      const data = await res.json();
      if (res.status === 409 && data.code === 'affected_bookings') {
        setAffected(data.affected || []);
        setReview(JSON.stringify(excForm));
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

  const busy = closing || savingInventory || deleting;
  const tableCodes = new Map(tables.map(table => [table.id, table.code]));

  return (
    <div className="space-y-6">
      {feedback && (
        <p ref={feedbackRef} role={feedback.kind === 'err' ? 'alert' : 'status'} className={`flex scroll-mt-24 items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium ${feedback.kind === 'err' ? 'border-chilli/30 bg-chilli/5 text-chilli' : 'border-herb/30 bg-herb/10 text-herb'}`}>
          {feedback.kind === 'ok' ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> : <AlertTriangle className="h-4 w-4" aria-hidden="true" />}
          <span>{feedback.text}</span>
        </p>
      )}

      {affected.length > 0 && (
        <div className="rounded-2xl border border-paprika/40 bg-paprika/10 p-4 text-sm text-charcoal">
          <p className="font-bold">Affected bookings to review</p>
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
              <button type="button" disabled={busy} onClick={() => void addException()}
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
        <form onSubmit={addTable} className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-[1fr_1.4fr_0.8fr_0.8fr_1fr_auto]">
          <TableInputs value={tableForm} onChange={setTableForm} />
          <button type="submit" disabled={busy} className="inline-flex min-h-11 items-center justify-center gap-1 rounded-lg bg-chilli px-3 text-xs font-bold text-warm-white">
            <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add table
          </button>
        </form>

        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-3">
          {tables.map((t) => (
            <div key={t.id} className="flex items-center justify-between gap-2 rounded-xl border border-border bg-cream/40 px-4 py-3 text-sm">
              <div>
                <p className="font-bold text-charcoal">{t.code} · {t.label}</p>
                <p className="text-xs text-muted">{t.minCapacity}–{t.maxCapacity} guests · {t.seatingArea}</p>
              </div>
              <button
                type="button"
                disabled={busy}
                aria-pressed={t.isActive}
                aria-label={`Table ${t.code} active`}
                onClick={() => toggleTableActive(t)}
                className={`min-h-10 shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-bold ${t.isActive ? 'bg-herb/15 text-herb' : 'bg-chilli/15 text-chilli'}`}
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
        {tables.length < 2 ? (
          <p className="text-sm text-muted">Add at least two tables before creating a combination.</p>
        ) : (
          <form onSubmit={addCombo} className="space-y-3">
            <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 xl:grid-cols-5">
              <TableInputs
                combination
                value={comboForm}
                onChange={fields => setComboForm(current => ({ ...current, ...fields }))}
              />
            </div>
            <p className="text-xs text-muted">Select two or more physical tables for this combination.</p>
            <div className="flex flex-wrap items-center gap-2">
              {tables.map((t) => {
                const picked = comboForm.memberTableIds.includes(t.id);
                return (
                  <button
                    key={t.id}
                    aria-pressed={picked}
                    type="button"
                    onClick={() =>
                      setComboForm((f) => ({
                        ...f,
                        memberTableIds: picked
                          ? f.memberTableIds.filter((x) => x !== t.id)
                          : [...f.memberTableIds, t.id],
                      }))
                    }
                    className={`min-h-10 min-w-11 rounded-md border px-2.5 py-1 text-xs font-semibold ${picked ? 'border-chilli bg-chilli text-warm-white' : 'border-border bg-cream text-charcoal'}`}
                  >
                    {t.code}
                  </button>
                );
              })}
              <button type="submit" disabled={busy} className="ml-auto min-h-[38px] rounded-lg bg-charcoal px-4 text-xs font-bold text-warm-white">
                Save combination
              </button>
            </div>
          </form>
        )}
        <div className="space-y-2 text-sm">
          {combos.map((c) => (
            <div key={c.id} className="flex items-center justify-between rounded-xl border border-border bg-cream/40 px-4 py-2.5">
              <div>
                <p><strong>{c.code}</strong> · {c.label} ({c.minCapacity}–{c.maxCapacity})</p>
                <p className="text-xs text-muted">{c.memberTableIds.map(id => tableCodes.get(id) ?? id).join(' + ')} · {c.seatingArea}</p>
              </div>
              <button
                type="button"
                aria-label={`Delete combination ${c.code}`}
                disabled={busy}
                onClick={() => setDeleteTarget({ type: 'combination', id: c.id, label: c.code })}
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-chilli hover:bg-chilli/10"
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
        <form onSubmit={addException} className="grid grid-cols-1 items-end gap-3 md:grid-cols-3">
          <label className="admin-field">
            Exception date
            <input type="date" aria-label="Exception date" required value={excForm.exceptionDate} onChange={(e) => setExcForm((f) => ({ ...f, exceptionDate: e.target.value }))} className="min-h-[40px] rounded-lg border border-border px-3 text-sm" />
          </label>
          <label className="admin-field">
            Exception type
            <select aria-label="Exception type" value={excForm.kind} onChange={(e) => setExcForm((f) => ({ ...f, kind: e.target.value as ServiceExceptionKind, startLocal: '', endLocal: '', tableId: '' }))} className="min-h-[40px] rounded-lg border border-border px-3 text-sm">
              <option value="closed">Closed (full day)</option>
              <option value="holiday">Holiday</option>
              <option value="private_event">Private event</option>
              <option value="time_block">Block time range</option>
              <option value="override_hours">Override hours</option>
            </select>
          </label>
          <label className="admin-field">
            Reason
            <input required minLength={3} placeholder="Reason" value={excForm.reason} onChange={(e) => setExcForm((f) => ({ ...f, reason: e.target.value }))} className="min-h-[40px] rounded-lg border border-border px-3 text-sm" />
          </label>
          {(excForm.kind === 'time_block' || excForm.kind === 'private_event') && (
            <>
              <label className="admin-field">
                Start (IST)
                <input type="time" required={excForm.kind === 'time_block' || Boolean(excForm.endLocal)} value={excForm.startLocal} onChange={(e) => setExcForm((f) => ({ ...f, startLocal: e.target.value }))} className="min-h-[40px] rounded-lg border border-border px-3 text-sm" />
              </label>
              <label className="admin-field">
                End (IST)
                <input type="time" required={excForm.kind === 'time_block' || Boolean(excForm.startLocal)} value={excForm.endLocal} onChange={(e) => setExcForm((f) => ({ ...f, endLocal: e.target.value }))} className="min-h-[40px] rounded-lg border border-border px-3 text-sm" />
              </label>
              <label className="admin-field">
                Affected table
                <select value={excForm.tableId} onChange={(e) => setExcForm((f) => ({ ...f, tableId: e.target.value }))} className="min-h-[40px] rounded-lg border border-border px-3 text-sm">
                  <option value="">All tables (cafe-wide)</option>
                  {tables.map((t) => <option key={t.id} value={t.id}>{t.code}</option>)}
                </select>
              </label>
            </>
          )}
          {excForm.kind === 'override_hours' && ([
            ['opensLocal', 'Opening'],
            ['closesLocal', 'Closing'],
            ['lastArrivalLocal', 'Last arrival'],
          ] as const).map(([field, label]) => (
            <label key={field} className="admin-field">
              {label} (IST)
              <input
                type="time"
                required
                value={excForm[field]}
                onChange={e => setExcForm(current => ({ ...current, [field]: e.target.value }))}
                className="min-h-11 rounded-lg border border-border px-3 text-sm"
              />
            </label>
          ))}
          <button type="submit" disabled={busy} className="min-h-11 rounded-lg bg-chilli px-4 text-xs font-bold text-warm-white disabled:opacity-60">
            Save exception
          </button>
        </form>

        <ul className="space-y-2 text-sm">
          {exceptions.map((ex) => (
            <li key={ex.id} className="flex items-center justify-between rounded-xl border border-border bg-cream/40 px-4 py-2.5">
              <div>
                <p><strong>{ex.exceptionDate}</strong> · <span className="capitalize">{ex.kind.replaceAll('_', ' ')}</span> · {ex.reason}</p>
                {ex.kind === 'override_hours' ? (
                  <p className="text-xs text-muted">{ex.opensLocal}–{ex.closesLocal} IST · last arrival {ex.lastArrivalLocal}</p>
                ) : (
                  <p className="text-xs text-muted">
                    {ex.tableId ? tableCodes.get(ex.tableId) ?? ex.tableId : 'All tables'} · {ex.startLocal ? `${ex.startLocal}–${ex.endLocal} IST` : 'All day'}
                  </p>
                )}
              </div>
              <button
                type="button"
                aria-label={`Delete exception on ${ex.exceptionDate}`}
                disabled={busy}
                onClick={() => setDeleteTarget({ type: 'exception', id: ex.id, label: `${ex.exceptionDate} · ${ex.reason}` })}
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-chilli hover:bg-chilli/10"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete this ${deleteTarget?.type ?? 'rule'}?`}
        description={`Remove ${deleteTarget?.label ?? ''} from the seating schedule? This can change availability.`}
        confirmLabel="Delete"
        busy={deleting}
        onConfirm={deleteRule}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
