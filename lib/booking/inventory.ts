import crypto from 'node:crypto';
import type { Database } from '@/lib/db';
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

export async function listDiningTables(db: Database = getDb()): Promise<DiningTableRecord[]> {
  const rows = await db
    .prepare('SELECT * FROM dining_tables ORDER BY sort_order ASC, code ASC')
    .all() as Array<Record<string, unknown>>;
  return rows.map(mapTable);
}

type AffectedBooking = {
  id: string;
  version: number;
  referenceCode: string;
  name: string;
  date: string;
  timeLabel: string;
  guests: number;
};

export class TableBookingConflict extends Error {
  constructor(readonly affected: AffectedBooking[]) {
    super('Reassign or resolve the affected bookings in the diary before changing these tables.');
  }
}

// Check under the same write lock as the edit. Include pending requests only if
// they actually hold tables, and use active allocations rather than past assignments.
async function checkTableBookings(
  db: Database,
  tableId: string,
  conflicts: (guests: number, assigned: string[], otherSeats: number) => boolean,
) {
  const rows = await db.prepare(`
    SELECT r.id, r.version, r.reference_code AS "referenceCode", r.name,
           r.reservation_date AS date, r.arrival_time_label AS "timeLabel", r.guests,
           json_group_array(a.table_id) AS "tableIds",
           SUM(CASE WHEN a.table_id != target.table_id THEN t.max_capacity ELSE 0 END) AS "otherSeats"
    FROM reservation_allocations target
    JOIN reservations r ON r.id = target.reservation_id
    JOIN reservation_allocations a ON a.reservation_id = r.id AND a.status = 'active'
    JOIN dining_tables t ON t.id = a.table_id
    WHERE target.table_id = ? AND target.status = 'active' AND target.end_utc > ?
      AND r.status IN ('confirmed', 'pending')
    GROUP BY r.id ORDER BY r.start_utc
  `).all(tableId, new Date().toISOString()) as Array<AffectedBooking & { tableIds: string; otherSeats: number }>;
  const affected: AffectedBooking[] = [];
  for (const { tableIds, otherSeats, ...booking } of rows) {
    if (conflicts(booking.guests, JSON.parse(tableIds), Number(otherSeats))) affected.push(booking);
  }
  if (affected.length) throw new TableBookingConflict(affected);
}

export async function upsertDiningTable(input: {
  id?: string;
  code: string;
  label: string;
  minCapacity: number;
  maxCapacity: number;
  seatingArea: SeatingArea;
  isActive: boolean;
  acknowledgeAffected?: boolean;
  outOfServiceReason?: string | null;
  sortOrder?: number;
}): Promise<DiningTableRecord> {
  return await runInTransaction(async (db) => {
    const id = input.id || `tbl-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    const existing = await db
      .prepare('SELECT id FROM dining_tables WHERE id = ?')
      .get(id) as { id: string } | undefined;

    if (existing) {
      await checkTableBookings(db, id, (guests, assigned, otherSeats) => {
        if (!input.isActive && !input.acknowledgeAffected) return true;
        // A joined party uses the combination's minimum, not each member's.
        if (assigned.length > 1) return guests > input.maxCapacity + otherSeats;
        return guests < input.minCapacity || guests > input.maxCapacity;
      });
      await db.prepare(`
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
      await db.prepare(`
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
    const row = await db
      .prepare('SELECT * FROM dining_tables WHERE id = ?')
      .get(id) as Record<string, unknown>;
    return mapTable(row);
  });
}

export async function deleteDiningTable(id: string): Promise<{ ok: true } | { ok: false; code: 'not_found' | 'in_use' }> {
  return await runInTransaction(async (db) => {
    // Released allocations retain their foreign key. Deleting an unused
    // member would also silently change the approved layout via ON DELETE CASCADE.
    const table = await db.prepare(`
      SELECT EXISTS (SELECT 1 FROM reservation_allocations WHERE table_id = t.id)
          OR EXISTS (SELECT 1 FROM table_combination_members WHERE table_id = t.id)
          OR EXISTS (SELECT 1 FROM service_exceptions WHERE table_id = t.id) AS "inUse"
      FROM dining_tables t WHERE t.id = ?
    `).get(id) as { inUse: number } | undefined;
    if (!table) return { ok: false, code: 'not_found' };
    if (table.inUse) return { ok: false, code: 'in_use' };
    await db.prepare('DELETE FROM dining_tables WHERE id = ?').run(id);
    return { ok: true };
  });
}

export async function listTableCombinations(db: Database = getDb()): Promise<TableCombinationRecord[]> {
  const combos = await db
    .prepare('SELECT * FROM table_combinations ORDER BY sort_order ASC, code ASC')
    .all() as Array<Record<string, unknown>>;
  const members = await db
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

// Allocations identify a physical set, so another approved layout with the
// same members may still seat a group after an edit or deletion.
async function checkCombinationBookings(
  db: Database,
  existing: TableCombinationRecord,
  remaining: Pick<TableCombinationRecord, 'memberTableIds' | 'isActive' | 'minCapacity' | 'maxCapacity'>[],
) {
  const members = existing.memberTableIds;
  if (!existing.isActive || members.length < 2) return;
  const sameTables = (ids: string[]) => ids.length === members.length && ids.every(t => members.includes(t));
  const options = remaining.filter(c => c.isActive && sameTables(c.memberTableIds));
  await checkTableBookings(db, members[0], (guests, assigned) =>
    sameTables(assigned) && guests >= existing.minCapacity && guests <= existing.maxCapacity &&
    !options.some(c => guests >= c.minCapacity && guests <= c.maxCapacity),
  );
}

export async function upsertTableCombination(input: {
  id?: string;
  code: string;
  label: string;
  minCapacity: number;
  maxCapacity: number;
  seatingArea: SeatingArea;
  isActive: boolean;
  memberTableIds: string[];
  sortOrder?: number;
}): Promise<TableCombinationRecord> {
  const uniqueMembers = Array.from(new Set(input.memberTableIds));
  if (uniqueMembers.length < 2) {
    throw new Error('A table combination must include at least 2 distinct physical tables.');
  }
  if (!Number.isSafeInteger(input.minCapacity) || input.minCapacity < 1 ||
      !Number.isSafeInteger(input.maxCapacity) || input.maxCapacity < input.minCapacity) {
    throw new Error('Invalid combination capacity range.');
  }

  return await runInTransaction(async (db) => {
    const id = input.id || `cmb-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    const combinations = input.id ? await listTableCombinations(db) : [];
    const existing = combinations.find(c => c.id === id);

    if (existing) {
      await checkCombinationBookings(db, existing, [
        ...combinations.filter(c => c.id !== id),
        { ...input, memberTableIds: uniqueMembers },
      ]);
      await db.prepare(`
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
      await db.prepare('DELETE FROM table_combination_members WHERE combination_id = ?').run(id);
    } else {
      await db.prepare(`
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
      await insertMember.run(id, tableId);
    }

    return (await listTableCombinations(db)).find((c) => c.id === id)!;
  });
}

export async function deleteTableCombination(id: string): Promise<boolean> {
  return await runInTransaction(async (db) => {
    const combinations = await listTableCombinations(db);
    const existing = combinations.find(c => c.id === id);
    if (!existing) return false;
    await checkCombinationBookings(db, existing, combinations.filter(c => c.id !== id));
    await db.prepare('DELETE FROM table_combinations WHERE id = ?').run(id);
    return true;
  });
}

export async function listServiceHours(db: Database = getDb()): Promise<ServiceHourRecord[]> {
  const rows = await db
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

export function isServiceHour(value: unknown): value is ServiceHourRecord {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const h = value as Partial<ServiceHourRecord>;
  return typeof h.dayOfWeek === 'number' && Number.isInteger(h.dayOfWeek) &&
    h.dayOfWeek >= 0 && h.dayOfWeek <= 6 && typeof h.isOpen === 'boolean' &&
    typeof h.opensLocal === 'string' && isValidTimeFormat(h.opensLocal) &&
    typeof h.closesLocal === 'string' && isValidTimeFormat(h.closesLocal) &&
    typeof h.lastArrivalLocal === 'string' && isValidTimeFormat(h.lastArrivalLocal) &&
    h.opensLocal <= h.lastArrivalLocal && h.lastArrivalLocal < h.closesLocal;
}

export async function updateServiceHours(hours: ServiceHourRecord[], transaction?: Database): Promise<ServiceHourRecord[]> {
  return await runInTransaction(async (db) => {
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
      if (!isServiceHour(h)) throw new Error('Invalid service hours entry.');
      await stmt.run(
        h.dayOfWeek,
        h.isOpen ? 1 : 0,
        h.opensLocal,
        h.closesLocal,
        h.lastArrivalLocal,
        now,
      );
    }
    return await listServiceHours(db);
  }, transaction);
}

export async function listServiceExceptions(
  options?: { date?: string; fromDate?: string },
  db: Database = getDb(),
): Promise<ServiceExceptionRecord[]> {
  let rows: Array<Record<string, unknown>>;
  if (options?.date) {
    rows = await db
      .prepare('SELECT * FROM service_exceptions WHERE exception_date = ? ORDER BY start_local ASC, created_at DESC')
      .all(options.date) as Array<Record<string, unknown>>;
  } else if (options?.fromDate) {
    rows = await db
      .prepare('SELECT * FROM service_exceptions WHERE exception_date >= ? ORDER BY exception_date ASC, start_local ASC')
      .all(options.fromDate) as Array<Record<string, unknown>>;
  } else {
    rows = await db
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

export async function createServiceException(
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
  db: Database = getDb(),
): Promise<ServiceExceptionRecord> {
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
  await db.prepare(`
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
  return (await listServiceExceptions({ date: input.exceptionDate }, db)).find((e) => e.id === id)!;
}

export async function deleteServiceException(id: string): Promise<boolean> {
  const db = getDb();
  const res = await db.prepare('DELETE FROM service_exceptions WHERE id = ?').run(id);
  return Number(res.changes) > 0;
}

export async function getActiveBookingPolicy(db: Database = getDb()): Promise<BookingPolicyRecord> {
  const row = await db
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

export async function createBookingPolicyVersion(
  input: Omit<BookingPolicyRecord, 'version' | 'createdAt'>,
  actorUserId: string,
  transaction?: Database,
): Promise<BookingPolicyRecord> {
  return await runInTransaction(async (db) => {
    const current = await getActiveBookingPolicy(db);
    const nextVersion = current.version + 1;
    const now = new Date().toISOString();
    await db.prepare(`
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
    return await getActiveBookingPolicy(db);
  }, transaction);
}

export async function resolveEffectiveScheduleForDate(
  dateStr: string,
  db: Database = getDb(),
): Promise<{
  isOpen: boolean;
  opensLocal: string;
  closesLocal: string;
  lastArrivalLocal: string;
  closedReason: string | null;
  timeBlocks: Array<{ startLocal: string; endLocal: string; tableId: string | null; reason: string }>;
}> {
  const dow = getWeekdayInKolkata(dateStr);
  const weekly = (await listServiceHours(db)).find((h) => h.dayOfWeek === dow) ?? {
    dayOfWeek: dow,
    isOpen: true,
    opensLocal: '09:00',
    closesLocal: '23:00',
    lastArrivalLocal: '21:30',
  };
  const exceptions = await listServiceExceptions({ date: dateStr }, db);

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
