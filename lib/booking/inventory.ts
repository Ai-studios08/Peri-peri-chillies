import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { getDb, runInTransaction } from '@/lib/db';
import type { SeatingArea, ServiceExceptionKind } from '@/lib/constants';
import {
  getWeekdayInKolkata,
  isValidDateFormat,
  isValidTimeFormat,
} from '@/lib/date-time';

export interface DiningTableRecord {
  id: string;
  code: string;
  label: string;
  minCapacity: number;
  maxCapacity: number;
  seatingArea: SeatingArea;
  isActive: boolean;
  outOfServiceReason: string | null;
  sortOrder: number;
}

export interface TableCombinationRecord {
  id: string;
  code: string;
  label: string;
  minCapacity: number;
  maxCapacity: number;
  seatingArea: SeatingArea;
  isActive: boolean;
  sortOrder: number;
  memberTableIds: string[];
}

export interface ServiceHourRecord {
  dayOfWeek: number; // 0 = Sun .. 6 = Sat
  isOpen: boolean;
  opensLocal: string;
  closesLocal: string;
  lastArrivalLocal: string;
}

export interface ServiceExceptionRecord {
  id: string;
  exceptionDate: string;
  kind: ServiceExceptionKind;
  startLocal: string | null;
  endLocal: string | null;
  tableId: string | null;
  opensLocal: string | null;
  closesLocal: string | null;
  lastArrivalLocal: string | null;
  reason: string;
  createdAt: string;
}

export interface BookingPolicyRecord {
  version: number;
  slotIntervalMin: number;
  diningDurationMin: number;
  turnoverBufferMin: number;
  advanceHorizonDays: number;
  minNoticeMin: number;
  minPartySize: number;
  maxOnlinePartySize: number;
  cancellationCutoffMin: number;
  allowInstantConfirmation: boolean;
  allowCelebrationInstant: boolean;
  enforceBufferInClosing: boolean;
  pendingConsumesInventory: boolean;
  createdAt: string;
}

function mapTable(r: Record<string, unknown>): DiningTableRecord {
  return {
    id: String(r.id),
    code: String(r.code),
    label: String(r.label),
    minCapacity: Number(r.min_capacity),
    maxCapacity: Number(r.max_capacity),
    seatingArea: r.seating_area as SeatingArea,
    isActive: Number(r.is_active) === 1,
    outOfServiceReason: r.out_of_service_reason ? String(r.out_of_service_reason) : null,
    sortOrder: Number(r.sort_order),
  };
}

export function listDiningTables(db: DatabaseSync = getDb()): DiningTableRecord[] {
  const rows = db
    .prepare('SELECT * FROM dining_tables ORDER BY sort_order ASC, code ASC')
    .all() as Array<Record<string, unknown>>;
  return rows.map(mapTable);
}

export function upsertDiningTable(input: {
  id?: string;
  code: string;
  label: string;
  minCapacity: number;
  maxCapacity: number;
  seatingArea: SeatingArea;
  isActive: boolean;
  outOfServiceReason?: string | null;
  sortOrder?: number;
}): DiningTableRecord {
  return runInTransaction((db) => {
    const id = input.id || `tbl-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    const existing = db
      .prepare('SELECT id FROM dining_tables WHERE id = ?')
      .get(id) as { id: string } | undefined;

    if (existing) {
      db.prepare(`
        UPDATE dining_tables
        SET code = ?, label = ?, min_capacity = ?, max_capacity = ?,
            seating_area = ?, is_active = ?, out_of_service_reason = ?,
            sort_order = ?, updated_at = ?
        WHERE id = ?
      `).run(
        input.code.trim().toUpperCase(),
        input.label.trim(),
        input.minCapacity,
        input.maxCapacity,
        input.seatingArea,
        input.isActive ? 1 : 0,
        input.isActive ? null : input.outOfServiceReason?.trim() || 'Out of service',
        input.sortOrder ?? 100,
        now,
        id,
      );
    } else {
      db.prepare(`
        INSERT INTO dining_tables (
          id, code, label, min_capacity, max_capacity, seating_area,
          is_active, out_of_service_reason, sort_order, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        input.code.trim().toUpperCase(),
        input.label.trim(),
        input.minCapacity,
        input.maxCapacity,
        input.seatingArea,
        input.isActive ? 1 : 0,
        input.isActive ? null : input.outOfServiceReason?.trim() || 'Out of service',
        input.sortOrder ?? 100,
        now,
        now,
      );
    }
    const row = db
      .prepare('SELECT * FROM dining_tables WHERE id = ?')
      .get(id) as Record<string, unknown>;
    return mapTable(row);
  });
}

export function deleteDiningTable(id: string): { ok: true } | { ok: false; code: 'not_found' | 'in_use' } {
  const db = getDb();
  const exists = db.prepare('SELECT id FROM dining_tables WHERE id = ?').get(id);
  if (!exists) return { ok: false, code: 'not_found' };
  const alloc = db
    .prepare("SELECT COUNT(*) AS c FROM reservation_allocations WHERE table_id = ? AND status = 'active'")
    .get(id) as { c: number };
  if (Number(alloc.c) > 0) return { ok: false, code: 'in_use' };
  db.prepare('DELETE FROM dining_tables WHERE id = ?').run(id);
  return { ok: true };
}

export function listTableCombinations(db: DatabaseSync = getDb()): TableCombinationRecord[] {
  const combos = db
    .prepare('SELECT * FROM table_combinations ORDER BY sort_order ASC, code ASC')
    .all() as Array<Record<string, unknown>>;
  const members = db
    .prepare('SELECT combination_id, table_id FROM table_combination_members')
    .all() as Array<{ combination_id: string; table_id: string }>;

  const memberMap = new Map<string, string[]>();
  for (const m of members) {
    const arr = memberMap.get(m.combination_id) ?? [];
    arr.push(m.table_id);
    memberMap.set(m.combination_id, arr);
  }

  return combos.map((r) => ({
    id: String(r.id),
    code: String(r.code),
    label: String(r.label),
    minCapacity: Number(r.min_capacity),
    maxCapacity: Number(r.max_capacity),
    seatingArea: r.seating_area as SeatingArea,
    isActive: Number(r.is_active) === 1,
    sortOrder: Number(r.sort_order),
    memberTableIds: (memberMap.get(String(r.id)) ?? []).sort(),
  }));
}

export function upsertTableCombination(input: {
  id?: string;
  code: string;
  label: string;
  minCapacity: number;
  maxCapacity: number;
  seatingArea: SeatingArea;
  isActive: boolean;
  memberTableIds: string[];
  sortOrder?: number;
}): TableCombinationRecord {
  const uniqueMembers = Array.from(new Set(input.memberTableIds));
  if (uniqueMembers.length < 2) {
    throw new Error('A table combination must include at least 2 distinct physical tables.');
  }

  return runInTransaction((db) => {
    const id = input.id || `cmb-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    const existing = db
      .prepare('SELECT id FROM table_combinations WHERE id = ?')
      .get(id);

    if (existing) {
      db.prepare(`
        UPDATE table_combinations
        SET code = ?, label = ?, min_capacity = ?, max_capacity = ?,
            seating_area = ?, is_active = ?, sort_order = ?, updated_at = ?
        WHERE id = ?
      `).run(
        input.code.trim().toUpperCase(),
        input.label.trim(),
        input.minCapacity,
        input.maxCapacity,
        input.seatingArea,
        input.isActive ? 1 : 0,
        input.sortOrder ?? 100,
        now,
        id,
      );
      db.prepare('DELETE FROM table_combination_members WHERE combination_id = ?').run(id);
    } else {
      db.prepare(`
        INSERT INTO table_combinations (
          id, code, label, min_capacity, max_capacity, seating_area, is_active, sort_order, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        input.code.trim().toUpperCase(),
        input.label.trim(),
        input.minCapacity,
        input.maxCapacity,
        input.seatingArea,
        input.isActive ? 1 : 0,
        input.sortOrder ?? 100,
        now,
        now,
      );
    }

    const insertMember = db.prepare(
      'INSERT INTO table_combination_members (combination_id, table_id) VALUES (?, ?)',
    );
    for (const tableId of uniqueMembers) {
      insertMember.run(id, tableId);
    }

    return listTableCombinations(db).find((c) => c.id === id)!;
  });
}

export function deleteTableCombination(id: string): boolean {
  const db = getDb();
  const res = db.prepare('DELETE FROM table_combinations WHERE id = ?').run(id);
  return Number(res.changes) > 0;
}

export function listServiceHours(db: DatabaseSync = getDb()): ServiceHourRecord[] {
  const rows = db
    .prepare('SELECT * FROM service_hours ORDER BY day_of_week ASC')
    .all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    dayOfWeek: Number(r.day_of_week),
    isOpen: Number(r.is_open) === 1,
    opensLocal: String(r.opens_local),
    closesLocal: String(r.closes_local),
    lastArrivalLocal: String(r.last_arrival_local),
  }));
}

export function updateServiceHours(hours: ServiceHourRecord[]): ServiceHourRecord[] {
  return runInTransaction((db) => {
    const now = new Date().toISOString();
    const stmt = db.prepare(`
      INSERT INTO service_hours (day_of_week, is_open, opens_local, closes_local, last_arrival_local, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(day_of_week) DO UPDATE SET
        is_open = excluded.is_open,
        opens_local = excluded.opens_local,
        closes_local = excluded.closes_local,
        last_arrival_local = excluded.last_arrival_local,
        updated_at = excluded.updated_at
    `);
    for (const h of hours) {
      if (
        !Number.isInteger(h.dayOfWeek) ||
        h.dayOfWeek < 0 ||
        h.dayOfWeek > 6 ||
        !isValidTimeFormat(h.opensLocal) ||
        !isValidTimeFormat(h.closesLocal) ||
        !isValidTimeFormat(h.lastArrivalLocal) ||
        h.opensLocal >= h.closesLocal || h.lastArrivalLocal < h.opensLocal || h.lastArrivalLocal >= h.closesLocal
      ) {
        throw new Error('Invalid service hours entry.');
      }
      stmt.run(
        h.dayOfWeek,
        h.isOpen ? 1 : 0,
        h.opensLocal,
        h.closesLocal,
        h.lastArrivalLocal,
        now,
      );
    }
    return listServiceHours(db);
  });
}

export function listServiceExceptions(
  options?: { date?: string; fromDate?: string },
  db: DatabaseSync = getDb(),
): ServiceExceptionRecord[] {
  let rows: Array<Record<string, unknown>>;
  if (options?.date) {
    rows = db
      .prepare('SELECT * FROM service_exceptions WHERE exception_date = ? ORDER BY start_local ASC, created_at DESC')
      .all(options.date) as Array<Record<string, unknown>>;
  } else if (options?.fromDate) {
    rows = db
      .prepare('SELECT * FROM service_exceptions WHERE exception_date >= ? ORDER BY exception_date ASC, start_local ASC')
      .all(options.fromDate) as Array<Record<string, unknown>>;
  } else {
    rows = db
      .prepare('SELECT * FROM service_exceptions ORDER BY exception_date DESC, created_at DESC LIMIT 200')
      .all() as Array<Record<string, unknown>>;
  }

  return rows.map((r) => ({
    id: String(r.id),
    exceptionDate: String(r.exception_date),
    kind: r.kind as ServiceExceptionKind,
    startLocal: r.start_local ? String(r.start_local) : null,
    endLocal: r.end_local ? String(r.end_local) : null,
    tableId: r.table_id ? String(r.table_id) : null,
    opensLocal: r.opens_local ? String(r.opens_local) : null,
    closesLocal: r.closes_local ? String(r.closes_local) : null,
    lastArrivalLocal: r.last_arrival_local ? String(r.last_arrival_local) : null,
    reason: String(r.reason),
    createdAt: String(r.created_at),
  }));
}

export function createServiceException(
  input: {
    exceptionDate: string;
    kind: ServiceExceptionKind;
    startLocal?: string | null;
    endLocal?: string | null;
    tableId?: string | null;
    opensLocal?: string | null;
    closesLocal?: string | null;
    lastArrivalLocal?: string | null;
    reason: string;
    actorUserId: string;
  },
  db: DatabaseSync = getDb(),
): ServiceExceptionRecord {
  if (!isValidDateFormat(input.exceptionDate)) {
    throw new Error('Invalid exception date.');
  }
  if ([input.startLocal, input.endLocal, input.opensLocal, input.closesLocal, input.lastArrivalLocal]
        .some(value => value && !isValidTimeFormat(value)) ||
      Boolean(input.startLocal) !== Boolean(input.endLocal) ||
      (input.startLocal && input.endLocal && input.startLocal >= input.endLocal) ||
      (input.kind === 'time_block' && !input.startLocal) ||
      (input.kind === 'override_hours' && (!input.opensLocal || !input.closesLocal ||
        !input.lastArrivalLocal || input.opensLocal > input.lastArrivalLocal || input.lastArrivalLocal >= input.closesLocal))) {
    throw new Error('Enter valid opening, arrival and closing times in order.');
  }
  const id = `exc-${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO service_exceptions (
      id, exception_date, kind, start_local, end_local, table_id,
      opens_local, closes_local, last_arrival_local, reason, created_by, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    input.exceptionDate,
    input.kind,
    input.startLocal || null,
    input.endLocal || null,
    input.tableId || null,
    input.opensLocal || null,
    input.closesLocal || null,
    input.lastArrivalLocal || null,
    input.reason.trim().slice(0, 200),
    input.actorUserId,
    now,
    now,
  );
  return listServiceExceptions({ date: input.exceptionDate }, db).find((e) => e.id === id)!;
}

export function deleteServiceException(id: string): boolean {
  const db = getDb();
  const res = db.prepare('DELETE FROM service_exceptions WHERE id = ?').run(id);
  return Number(res.changes) > 0;
}

export function getActiveBookingPolicy(db: DatabaseSync = getDb()): BookingPolicyRecord {
  const row = db
    .prepare('SELECT * FROM booking_policies ORDER BY version DESC LIMIT 1')
    .get() as Record<string, unknown> | undefined;
  if (!row) {
    throw new Error('booking_policies missing — run npm run db:migrate && npm run db:bootstrap.');
  }
  return {
    version: Number(row.version),
    slotIntervalMin: Number(row.slot_interval_min),
    diningDurationMin: Number(row.dining_duration_min),
    turnoverBufferMin: Number(row.turnover_buffer_min),
    advanceHorizonDays: Number(row.advance_horizon_days),
    minNoticeMin: Number(row.min_notice_min),
    minPartySize: Number(row.min_party_size),
    maxOnlinePartySize: Number(row.max_online_party_size),
    cancellationCutoffMin: Number(row.cancellation_cutoff_min),
    allowInstantConfirmation: Number(row.allow_instant_confirmation) === 1,
    allowCelebrationInstant: Number(row.allow_celebration_instant) === 1,
    enforceBufferInClosing: Number(row.enforce_buffer_in_closing) === 1,
    pendingConsumesInventory: Number(row.pending_consumes_inventory) === 1,
    createdAt: String(row.created_at),
  };
}

export function createBookingPolicyVersion(
  input: Omit<BookingPolicyRecord, 'version' | 'createdAt'>,
  actorUserId: string,
): BookingPolicyRecord {
  return runInTransaction((db) => {
    const current = getActiveBookingPolicy(db);
    const nextVersion = current.version + 1;
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO booking_policies (
        version, slot_interval_min, dining_duration_min, turnover_buffer_min,
        advance_horizon_days, min_notice_min, min_party_size, max_online_party_size,
        cancellation_cutoff_min, allow_instant_confirmation, allow_celebration_instant,
        enforce_buffer_in_closing, pending_consumes_inventory, created_by, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      nextVersion,
      input.slotIntervalMin,
      input.diningDurationMin,
      input.turnoverBufferMin,
      input.advanceHorizonDays,
      input.minNoticeMin,
      input.minPartySize,
      input.maxOnlinePartySize,
      input.cancellationCutoffMin,
      input.allowInstantConfirmation ? 1 : 0,
      input.allowCelebrationInstant ? 1 : 0,
      input.enforceBufferInClosing ? 1 : 0,
      input.pendingConsumesInventory ? 1 : 0,
      actorUserId,
      now,
    );
    return getActiveBookingPolicy(db);
  });
}

export function resolveEffectiveScheduleForDate(
  dateStr: string,
  db: DatabaseSync = getDb(),
): {
  isOpen: boolean;
  opensLocal: string;
  closesLocal: string;
  lastArrivalLocal: string;
  closedReason: string | null;
  timeBlocks: Array<{ startLocal: string; endLocal: string; tableId: string | null; reason: string }>;
} {
  const dow = getWeekdayInKolkata(dateStr);
  const weekly = listServiceHours(db).find((h) => h.dayOfWeek === dow) ?? {
    dayOfWeek: dow,
    isOpen: true,
    opensLocal: '09:00',
    closesLocal: '23:00',
    lastArrivalLocal: '21:30',
  };
  const exceptions = listServiceExceptions({ date: dateStr }, db);

  const fullDayClosure = exceptions.find(
    (e) =>
      (e.kind === 'closed' || e.kind === 'holiday' || e.kind === 'private_event') &&
      !e.tableId &&
      !e.startLocal,
  );
  if (fullDayClosure) {
    return {
      isOpen: false,
      opensLocal: weekly.opensLocal,
      closesLocal: weekly.closesLocal,
      lastArrivalLocal: weekly.lastArrivalLocal,
      closedReason: fullDayClosure.reason,
      timeBlocks: [],
    };
  }

  const override = exceptions.find((e) => e.kind === 'override_hours');
  const opensLocal = override?.opensLocal || weekly.opensLocal;
  const closesLocal = override?.closesLocal || weekly.closesLocal;
  const lastArrivalLocal = override?.lastArrivalLocal || weekly.lastArrivalLocal;

  const isOpen = override ? true : weekly.isOpen;
  const timeBlocks = exceptions
    .filter(
      (e) =>
        (e.kind === 'time_block' || e.kind === 'holiday' || e.kind === 'private_event' || e.kind === 'closed') &&
        (e.startLocal && e.endLocal || e.tableId),
    )
    .map((e) => ({
      startLocal: e.startLocal || '00:00',
      endLocal: e.endLocal || '23:59',
      tableId: e.tableId,
      reason: e.reason,
    }));

  return {
    isOpen,
    opensLocal,
    closesLocal,
    lastArrivalLocal,
    closedReason: isOpen ? null : 'Closed on this day.',
    timeBlocks,
  };
}
