import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { getDb, runInTransaction } from '@/lib/db';
import { generateReferenceCode, sha256Hex } from '@/lib/auth/crypto';
import {
  ALLOWED_STATUS_TRANSITIONS,
  RESERVATION_STATUSES,
  type ReservationKind,
  type ReservationSource,
  type ReservationStatus,
  type SeatingArea,
} from '@/lib/constants';
import {
  addDaysKolkata,
  addMinutesToUtcIso,
  formatMinutes12Hour,
  formatMinutes24Hour,
  getTodayKolkataDateString,
  isPastKolkataDate,
  isValidDateFormat,
  isValidTimeFormat,
  istLocalToUtcIso,
  parseTimeToMinutes,
} from '@/lib/date-time';
import {
  getActiveBookingPolicy,
  listDiningTables,
  listTableCombinations,
  resolveEffectiveScheduleForDate,
  type BookingPolicyRecord,
} from '@/lib/booking/inventory';
import { getCafeSettings } from '@/lib/repositories/content';
import {
  cancelStaleReservationNotifications,
  enqueueReservationNotification,
} from '@/lib/notifications/outbox';

export class BookingError extends Error {
  statusCode: number;
  code: string;
  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export interface ReservationEventRecord {
  id: string;
  reservationId: string;
  eventType: string;
  fromStatus: string | null;
  toStatus: string | null;
  actorRole: string;
  summary: string;
  createdAt: string;
}

/** Public/customer-safe booking view: NEVER includes internalNote or operator emails. */
export interface CustomerReservationView {
  id: string;
  referenceCode: string;
  userId: string | null;
  kind: ReservationKind;
  sourceChannel: ReservationSource;
  name: string;
  phoneE164: string;
  email: string | null;
  reservationDate: string;
  arrivalTime: string;
  arrivalTimeLabel: string;
  startUtc: string;
  endUtc: string;
  diningDurationMin: number;
  guests: number;
  occasion: string;
  seating: string;
  arrangements: string | null;
  notes: string | null;
  status: ReservationStatus;
  version: number;
  adminNote: string | null;
  createdAt: string;
  updatedAt: string;
  canCancel: boolean;
  canReschedule: boolean;
}

/** Staff/admin booking view including internal operator notes and assigned table IDs. */
export interface StaffReservationView extends CustomerReservationView {
  internalNote: string | null;
  assignedTableIds: string[];
  policyVersion: number | null;
  bufferMin: number;
  confirmedAt: string | null;
  cancelledAt: string | null;
  declinedAt: string | null;
  completedAt: string | null;
}

function seatingToArea(seatingLabel: string): SeatingArea {
  if (/open-air/i.test(seatingLabel)) return 'open-air';
  if (/indoor/i.test(seatingLabel)) return 'indoor';
  return 'any';
}

function mapBaseRow(row: Record<string, unknown>) {
  let assignedTableIds: string[] = [];
  if (typeof row.assigned_table_ids_json === 'string' && row.assigned_table_ids_json) {
    try {
      const parsed = JSON.parse(row.assigned_table_ids_json);
      if (Array.isArray(parsed)) {
        assignedTableIds = parsed.map(String);
      }
    } catch {
      assignedTableIds = [];
    }
  }
  return {
    id: String(row.id),
    referenceCode: String(row.reference_code),
    userId: row.user_id ? String(row.user_id) : null,
    kind: row.kind as ReservationKind,
    sourceChannel: row.source_channel as ReservationSource,
    name: String(row.name),
    phoneE164: String(row.phone_e164),
    email: row.email ? String(row.email) : null,
    reservationDate: String(row.reservation_date),
    arrivalTime: String(row.arrival_time),
    arrivalTimeLabel: String(row.arrival_time_label),
    startUtc: String(row.start_utc),
    endUtc: String(row.end_utc),
    diningDurationMin: Number(row.dining_duration_min),
    bufferMin: Number(row.buffer_min),
    policyVersion: row.policy_version === null ? null : Number(row.policy_version),
    guests: Number(row.guests),
    occasion: String(row.occasion),
    seating: String(row.seating),
    arrangements: row.arrangements ? String(row.arrangements) : null,
    notes: row.notes ? String(row.notes) : null,
    status: row.status as ReservationStatus,
    version: Number(row.version),
    adminNote: row.admin_note ? String(row.admin_note) : null,
    internalNote: row.internal_note ? String(row.internal_note) : null,
    assignedTableIds,
    confirmedAt: row.confirmed_at ? String(row.confirmed_at) : null,
    declinedAt: row.declined_at ? String(row.declined_at) : null,
    cancelledAt: row.cancelled_at ? String(row.cancelled_at) : null,
    completedAt: row.completed_at ? String(row.completed_at) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function toCustomerView(
  row: Record<string, unknown>,
  policy: BookingPolicyRecord = getActiveBookingPolicy(),
  now: Date = new Date(),
): CustomerReservationView {
  const b = mapBaseRow(row);
  const cutoffMs = now.getTime() + policy.cancellationCutoffMin * 60_000;
  const startMs = Date.parse(b.startUtc);
  const isActionable =
    b.status === 'pending' || (b.status === 'confirmed' && startMs > cutoffMs);

  return {
    id: b.id,
    referenceCode: b.referenceCode,
    userId: b.userId,
    kind: b.kind,
    sourceChannel: b.sourceChannel,
    name: b.name,
    phoneE164: b.phoneE164,
    email: b.email,
    reservationDate: b.reservationDate,
    arrivalTime: b.arrivalTime,
    arrivalTimeLabel: b.arrivalTimeLabel,
    startUtc: b.startUtc,
    endUtc: b.endUtc,
    diningDurationMin: b.diningDurationMin,
    guests: b.guests,
    occasion: b.occasion,
    seating: b.seating,
    arrangements: b.arrangements,
    notes: b.notes,
    status: b.status,
    version: b.version,
    adminNote: b.adminNote,
    createdAt: b.createdAt,
    updatedAt: b.updatedAt,
    canCancel: isActionable,
    canReschedule: isActionable,
  };
}

export function toStaffView(
  row: Record<string, unknown>,
  policy: BookingPolicyRecord = getActiveBookingPolicy(),
  now: Date = new Date(),
): StaffReservationView {
  const b = mapBaseRow(row);
  const base = toCustomerView(row, policy, now);
  return {
    ...base,
    internalNote: b.internalNote,
    assignedTableIds: b.assignedTableIds,
    policyVersion: b.policyVersion,
    bufferMin: b.bufferMin,
    confirmedAt: b.confirmedAt,
    cancelledAt: b.cancelledAt,
    declinedAt: b.declinedAt,
    completedAt: b.completedAt,
  };
}

function recordReservationEvent(
  db: DatabaseSync,
  input: {
    reservationId: string;
    eventType: string;
    fromStatus: string | null;
    toStatus: string | null;
    actorUserId: string | null;
    actorRole: string;
    summary: string;
  },
): void {
  db.prepare(`
    INSERT INTO reservation_events (
      id, reservation_id, event_type, from_status, to_status,
      actor_user_id, actor_role, summary, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    crypto.randomUUID(),
    input.reservationId,
    input.eventType,
    input.fromStatus,
    input.toStatus,
    input.actorUserId,
    input.actorRole,
    input.summary.slice(0, 300),
    new Date().toISOString(),
  );
}

export function listReservationEvents(reservationId: string): ReservationEventRecord[] {
  const db = getDb();
  const rows = db
    .prepare(
      'SELECT * FROM reservation_events WHERE reservation_id = ? ORDER BY created_at DESC LIMIT 100',
    )
    .all(reservationId) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    reservationId: String(r.reservation_id),
    eventType: String(r.event_type),
    fromStatus: r.from_status ? String(r.from_status) : null,
    toStatus: r.to_status ? String(r.to_status) : null,
    actorRole: String(r.actor_role),
    summary: String(r.summary),
    createdAt: String(r.created_at),
  }));
}

interface AllocationCandidate {
  type: 'table' | 'combination';
  tableIds: string[];
  label: string;
  minCapacity: number;
  maxCapacity: number;
  seatingArea: SeatingArea;
}

function hasUnreconciledFutureConfirmed(
  db: DatabaseSync,
  dateStr: string,
): boolean {
  const row = db
    .prepare(`
      SELECT COUNT(*) AS c
      FROM reservations r
      WHERE r.reservation_date = ?
        AND r.status = 'confirmed'
        AND NOT EXISTS (
          SELECT 1 FROM reservation_allocations a
          WHERE a.reservation_id = r.id AND a.status = 'active'
        )
    `)
    .get(dateStr) as { c: number };
  return Number(row.c) > 0;
}

// Read a day once when rendering the slot grid. Writes still recheck under BEGIN IMMEDIATE.
function loadServiceDay(db: DatabaseSync, date: string) {
  const nextDate = addDaysKolkata(date, 1);
  const busy = db.prepare(`
    SELECT reservation_id, table_id, start_utc, end_utc FROM reservation_allocations
    WHERE status = 'active' AND start_utc < ? AND end_utc > ?
  `).all(istLocalToUtcIso(nextDate, '00:00'), istLocalToUtcIso(date, '00:00')) as Array<{
    reservation_id: string; table_id: string; start_utc: string; end_utc: string;
  }>;
  return {
    busy, schedule: resolveEffectiveScheduleForDate(date, db),
    activeTables: listDiningTables(db).filter(t => t.isActive),
    combinations: listTableCombinations(db),
  };
}

function findAvailableAllocation(
  db: DatabaseSync,
  params: {
    dateStr: string;
    startUtc: string;
    endUtc: string;
    guests: number;
    seatingArea: SeatingArea;
    excludeReservationId?: string;
    preferredTableIds?: string[];
  },
  day = loadServiceDay(db, params.dateStr),
): AllocationCandidate | null {
  const { schedule, activeTables } = day;
  if (!schedule.isOpen) return null;
  if (activeTables.length === 0) return null;
  const activeTableMap = new Map(activeTables.map((t) => [t.id, t]));

  // Check cafe-wide or per-table time_block exceptions for interval overlap
  const startMs = Date.parse(params.startUtc);
  const endMs = Date.parse(params.endUtc);
  const blockedTableIds = new Set<string>();
  for (const blk of schedule.timeBlocks) {
    const blkStartMs = Date.parse(istLocalToUtcIso(params.dateStr, blk.startLocal));
    const blkEndMs = Date.parse(istLocalToUtcIso(params.dateStr, blk.endLocal));
    if (startMs < blkEndMs && endMs > blkStartMs) {
      if (!blk.tableId) {
        return null; // Cafe-wide block overlaps interval
      }
      blockedTableIds.add(blk.tableId);
    }
  }

  const busyTableIds = new Set(day.busy.filter(row =>
    row.reservation_id !== params.excludeReservationId &&
    row.start_utc < params.endUtc && row.end_utc > params.startUtc
  ).map(row => row.table_id));
  const isFree = (tableId: string) =>
    activeTableMap.has(tableId) &&
    !blockedTableIds.has(tableId) &&
    !busyTableIds.has(tableId);

  // Explicit selection must meet the same capacity and combination rules.
  const requested = new Set(params.preferredTableIds);
  const selected = (ids: string[]) =>
    !requested.size || (ids.length === requested.size && ids.every(id => requested.has(id)));

  const areaMatches = (area: SeatingArea) =>
    params.seatingArea === 'any' || area === 'any' || area === params.seatingArea;

  // Single tables first, sorted smallest appropriate fit
  const singleCandidates = activeTables
    .filter(
      (t) =>
        selected([t.id]) && isFree(t.id) &&
        params.guests >= t.minCapacity &&
        params.guests <= t.maxCapacity &&
        areaMatches(t.seatingArea),
    )
    .sort((a, b) => a.maxCapacity - b.maxCapacity || a.sortOrder - b.sortOrder);

  if (singleCandidates.length > 0) {
    const chosen = singleCandidates[0];
    return {
      type: 'table',
      tableIds: [chosen.id],
      label: chosen.code,
      minCapacity: chosen.minCapacity,
      maxCapacity: chosen.maxCapacity,
      seatingArea: chosen.seatingArea,
    };
  }

  // Permitted table combinations second (block if ANY member is busy/inactive/blocked)
  const combos = day.combinations
    .filter(
      (c) =>
        c.isActive &&
        params.guests >= c.minCapacity &&
        params.guests <= c.maxCapacity &&
        areaMatches(c.seatingArea) &&
        c.memberTableIds.length >= 2 &&
        selected(c.memberTableIds) && c.memberTableIds.every(isFree),
    )
    .sort((a, b) => a.maxCapacity - b.maxCapacity || a.sortOrder - b.sortOrder);

  if (combos.length > 0) {
    const chosen = combos[0];
    return {
      type: 'combination',
      tableIds: chosen.memberTableIds,
      label: chosen.code,
      minCapacity: chosen.minCapacity,
      maxCapacity: chosen.maxCapacity,
      seatingArea: chosen.seatingArea,
    };
  }

  return null;
}

export interface AvailabilitySlotResult {
  time: string; // HH:mm IST
  label: string;
  startUtc: string;
  endUtc: string;
  status: 'available' | 'request_only' | 'unavailable' | 'past';
  mode: 'instant' | 'request' | 'none';
}

export interface AvailabilityResponse {
  date: string;
  timezone: 'Asia/Kolkata';
  guests: number;
  kind: ReservationKind;
  isOpen: boolean;
  closedReason: string | null;
  inventoryConfigured: boolean;
  instantConfirmationAvailable: boolean;
  pendingConsumesInventory: boolean;
  unreconciledLegacyConfirmed: boolean;
  bookingMode: 'instant' | 'request_only' | 'closed';
  opensLocal: string;
  closesLocal: string;
  policy: {
    version: number;
    diningDurationMin: number;
    turnoverBufferMin: number;
    slotIntervalMin: number;
    advanceHorizonDays: number;
    minNoticeMin: number;
    maxOnlinePartySize: number;
    cancellationCutoffMin: number;
  };
  slots: AvailabilitySlotResult[];
  alternatives: Array<{ date: string; time: string; label: string }>;
}

/**
 * Returns fresh slot availability with zero guest details or PII.
 */
export function getAvailability(
  params: {
    date: string;
    guests: number;
    kind?: ReservationKind;
    seating?: string;
    hasCustomArrangements?: boolean;
    now?: Date;
  },
  db: DatabaseSync = getDb(),
): AvailabilityResponse {
  const now = params.now ?? new Date();
  const kind: ReservationKind = params.kind === 'celebration' ? 'celebration' : 'reservation';
  const settings = getCafeSettings();
  const policy = getActiveBookingPolicy(db);
  const activeTables = listDiningTables(db).filter((t) => t.isActive);
  const inventoryConfigured = settings.inventoryEnabled && activeTables.length > 0;
  const seatingArea = seatingToArea(params.seating ?? 'No Preference');

  if (!isValidDateFormat(params.date)) {
    throw new BookingError(400, 'invalid_date', 'Provide a valid YYYY-MM-DD date.');
  }

  const todayIst = getTodayKolkataDateString(now);
  const maxDateIst = addDaysKolkata(todayIst, policy.advanceHorizonDays);

  const policySummary = {
    version: policy.version,
    diningDurationMin: policy.diningDurationMin,
    turnoverBufferMin: policy.turnoverBufferMin,
    slotIntervalMin: policy.slotIntervalMin,
    advanceHorizonDays: policy.advanceHorizonDays,
    minNoticeMin: policy.minNoticeMin,
    maxOnlinePartySize: policy.maxOnlinePartySize,
    cancellationCutoffMin: policy.cancellationCutoffMin,
  };

  if (params.date < todayIst || params.date > maxDateIst) {
    return {
      date: params.date,
      timezone: 'Asia/Kolkata',
      guests: params.guests,
      kind,
      isOpen: false,
      closedReason:
        params.date < todayIst
          ? 'This date has already passed.'
          : `Online bookings are open up to ${policy.advanceHorizonDays} days ahead.`,
      inventoryConfigured,
      instantConfirmationAvailable: false,
      pendingConsumesInventory: policy.pendingConsumesInventory,
      unreconciledLegacyConfirmed: false,
      bookingMode: 'closed',
      opensLocal: settings.hoursOpens,
      closesLocal: settings.hoursCloses,
      policy: policySummary,
      slots: [],
      alternatives: [],
    };
  }

  const schedule = resolveEffectiveScheduleForDate(params.date, db);
  if (!schedule.isOpen) {
    return {
      date: params.date,
      timezone: 'Asia/Kolkata',
      guests: params.guests,
      kind,
      isOpen: false,
      closedReason: 'Closed on this date.',
      inventoryConfigured,
      instantConfirmationAvailable: false,
      pendingConsumesInventory: policy.pendingConsumesInventory,
      unreconciledLegacyConfirmed: false,
      bookingMode: 'closed',
      opensLocal: schedule.opensLocal,
      closesLocal: schedule.closesLocal,
      policy: policySummary,
      slots: [],
      alternatives: findAlternativeDaySlots(params.date, params.guests, kind, seatingArea, now, db),
    };
  }

  const unreconciled = inventoryConfigured
    ? hasUnreconciledFutureConfirmed(db, params.date)
    : false;

  const eligibleForInstant =
    inventoryConfigured &&
    !unreconciled &&
    policy.allowInstantConfirmation &&
    params.guests >= policy.minPartySize &&
    params.guests <= policy.maxOnlinePartySize &&
    (kind === 'reservation' || policy.allowCelebrationInstant) &&
    !params.hasCustomArrangements;

  const openMin = parseTimeToMinutes(schedule.opensLocal);
  const closeMin = parseTimeToMinutes(schedule.closesLocal);
  const lastArrMin = parseTimeToMinutes(schedule.lastArrivalLocal);
  const occupiedMinutes =
    policy.diningDurationMin +
    (policy.enforceBufferInClosing ? policy.turnoverBufferMin : 0);
  const cutoffMs = now.getTime() + policy.minNoticeMin * 60_000;

  const day = loadServiceDay(db, params.date);
  const slots: AvailabilitySlotResult[] = [];
  for (let m = openMin; m <= lastArrMin; m += policy.slotIntervalMin) {
    if (m + occupiedMinutes > closeMin) {
      break;
    }
    const time = formatMinutes24Hour(m);
    const label = formatMinutes12Hour(m);
    const startUtc = istLocalToUtcIso(params.date, time);
    const endUtc = addMinutesToUtcIso(
      startUtc,
      policy.diningDurationMin + policy.turnoverBufferMin,
    );
    const startMs = Date.parse(startUtc);

    if (isPastKolkataDate(params.date, now) || startMs <= cutoffMs) {
      slots.push({ time, label, startUtc, endUtc, status: 'past', mode: 'none' });
      continue;
    }

    if (!eligibleForInstant && !(inventoryConfigured && !unreconciled && policy.pendingConsumesInventory)) {
      // Check cafe-wide blocks even in request-only mode
      const startBlk = schedule.timeBlocks.some((blk) => {
        if (blk.tableId) return false;
        const bs = Date.parse(istLocalToUtcIso(params.date, blk.startLocal));
        const be = Date.parse(istLocalToUtcIso(params.date, blk.endLocal));
        return startMs < be && Date.parse(endUtc) > bs;
      });
      slots.push({
        time,
        label,
        startUtc,
        endUtc,
        status: startBlk ? 'unavailable' : 'request_only',
        mode: startBlk ? 'none' : 'request',
      });
      continue;
    }

    const fit = findAvailableAllocation(db, {
      dateStr: params.date,
      startUtc,
      endUtc,
      guests: params.guests,
      seatingArea,
    }, day);
    slots.push({
      time,
      label,
      startUtc,
      endUtc,
      status: !fit ? 'unavailable' : eligibleForInstant ? 'available' : 'request_only',
      mode: !fit ? 'none' : eligibleForInstant ? 'instant' : 'request',
    });
  }

  const hasAnyAvailable = slots.some(
    (s) => s.status === 'available' || s.status === 'request_only',
  );
  const alternatives = hasAnyAvailable
    ? []
    : findAlternativeDaySlots(params.date, params.guests, kind, seatingArea, now, db);

  return {
    date: params.date,
    timezone: 'Asia/Kolkata',
    guests: params.guests,
    kind,
    isOpen: true,
    closedReason: null,
    inventoryConfigured,
    instantConfirmationAvailable: eligibleForInstant,
    pendingConsumesInventory: policy.pendingConsumesInventory,
    unreconciledLegacyConfirmed: unreconciled,
    bookingMode: eligibleForInstant ? 'instant' : 'request_only',
    opensLocal: schedule.opensLocal,
    closesLocal: schedule.closesLocal,
    policy: policySummary,
    slots,
    alternatives,
  };
}

function findAlternativeDaySlots(
  fromDate: string,
  guests: number,
  kind: ReservationKind,
  seatingArea: SeatingArea,
  now: Date,
  db: DatabaseSync,
): Array<{ date: string; time: string; label: string }> {
  const results: Array<{ date: string; time: string; label: string }> = [];
  const policy = getActiveBookingPolicy(db);
  for (let delta = 1; delta <= 3; delta += 1) {
    const candidateDate = addDaysKolkata(fromDate, delta);
    const maxDate = addDaysKolkata(getTodayKolkataDateString(now), policy.advanceHorizonDays);
    if (candidateDate > maxDate) break;
    const day = loadServiceDay(db, candidateDate);
    const sched = day.schedule;
    const inventory = getCafeSettings().inventoryEnabled && day.activeTables.length > 0;
    const needsFit = inventory && (policy.pendingConsumesInventory || (policy.allowInstantConfirmation &&
      (kind === 'reservation' || policy.allowCelebrationInstant) &&
      guests >= policy.minPartySize && guests <= policy.maxOnlinePartySize));
    if (!sched.isOpen) continue;
    const openMin = parseTimeToMinutes(sched.opensLocal);
    const closeMin = parseTimeToMinutes(sched.closesLocal);
    const lastArrMin = parseTimeToMinutes(sched.lastArrivalLocal);
    const occMin =
      policy.diningDurationMin +
      (policy.enforceBufferInClosing ? policy.turnoverBufferMin : 0);

    for (let m = openMin; m <= lastArrMin && results.length < 4; m += policy.slotIntervalMin) {
      if (m + occMin > closeMin) break;
      const time = formatMinutes24Hour(m);
      const startUtc = istLocalToUtcIso(candidateDate, time);
      if (Date.parse(startUtc) <= now.getTime() + policy.minNoticeMin * 60_000) continue;
      const endUtc = addMinutesToUtcIso(
        startUtc,
        policy.diningDurationMin + policy.turnoverBufferMin,
      );
      const fit = needsFit
        ? findAvailableAllocation(db, { dateStr: candidateDate, startUtc, endUtc, guests, seatingArea }, day)
        : !sched.timeBlocks.some(b => !b.tableId && startUtc < istLocalToUtcIso(candidateDate, b.endLocal) &&
            endUtc > istLocalToUtcIso(candidateDate, b.startLocal));
      if (fit) {
        results.push({ date: candidateDate, time, label: formatMinutes12Hour(m) });
      }
    }
    if (results.length >= 4) break;
  }
  return results;
}

export interface CreateReservationCommand {
  userId: string | null;
  actorRole: 'guest' | 'customer' | 'staff' | 'admin';
  kind: ReservationKind;
  sourceChannel: ReservationSource;
  name: string;
  phoneE164: string;
  email: string | null;
  date: string;
  time: string;
  guests: number;
  occasion: string;
  seating: string;
  arrangements?: string | null;
  notes?: string | null;
  internalNote?: string | null;
  confirmImmediatelyByStaff?: boolean;
  preferredTableIds?: string[];
  idempotencyScope?: string | null;
  idempotencyKey?: string | null;
  now?: Date;
}

function validateInterval(
  db: DatabaseSync, cmd: { date: string; time: string; sourceChannel?: string },
  policy: BookingPolicyRecord, now: Date, staff: boolean,
) {
  const isWalkIn = staff && cmd.sourceChannel === 'walk_in';
  const todayIst = getTodayKolkataDateString(now);
  const maxDateIst = addDaysKolkata(todayIst, policy.advanceHorizonDays);

  if (!isValidDateFormat(cmd.date) || !isValidTimeFormat(cmd.time)) {
    throw new BookingError(400, 'invalid_date', 'Please choose a valid booking date.');
  }
  if (cmd.date < todayIst || cmd.date > maxDateIst) {
    throw new BookingError(
      400,
      'date_out_of_range',
      `Choose a date between today and ${policy.advanceHorizonDays} days ahead.`,
    );
  }

  const schedule = resolveEffectiveScheduleForDate(cmd.date, db);
  if (!schedule.isOpen) {
    throw new BookingError(
      409,
      'cafe_closed',
      'The cafe is closed on the selected date.',
    );
  }

  const startUtc = istLocalToUtcIso(cmd.date, cmd.time);
  const endUtc = addMinutesToUtcIso(
    startUtc,
    policy.diningDurationMin + policy.turnoverBufferMin,
  );
  const startMs = Date.parse(startUtc);

  const openMin = parseTimeToMinutes(schedule.opensLocal);
  const closeMin = parseTimeToMinutes(schedule.closesLocal);
  const lastArrMin = parseTimeToMinutes(schedule.lastArrivalLocal);
  const arrivalMin = parseTimeToMinutes(cmd.time);
  const occupiedMin =
    policy.diningDurationMin +
    (policy.enforceBufferInClosing ? policy.turnoverBufferMin : 0);

  if ((!isWalkIn && (arrivalMin - openMin) % policy.slotIntervalMin !== 0) ||
      arrivalMin < openMin || arrivalMin > lastArrMin || arrivalMin + occupiedMin > closeMin) {
    throw new BookingError(
      400,
      'slot_outside_hours',
      'That time falls outside service hours or dining duration before closing.',
    );
  }
  if (startMs <= (staff ? Math.floor(now.getTime() / 60000) * 60000 - 1 : now.getTime() + policy.minNoticeMin * 60_000)) {
    throw new BookingError(
      409,
      'slot_elapsed',
      'That arrival time has passed or is too soon. Please pick a later time.',
    );
  }
  // Cafe-wide block guard for all customer/guest bookings
  for (const blk of schedule.timeBlocks) {
    if (blk.tableId) continue;
    const bs = Date.parse(istLocalToUtcIso(cmd.date, blk.startLocal));
    const be = Date.parse(istLocalToUtcIso(cmd.date, blk.endLocal));
    if (startMs < be && Date.parse(endUtc) > bs) {
      throw new BookingError(
        409,
        'slot_blocked',
        'That time slot is unavailable due to a cafe event or block.',
      );
    }
  }
  return { startUtc, endUtc };
}

function requireInventory(configured: boolean, unreconciled: boolean) {
  if (!configured || unreconciled) {
    throw new BookingError(409, 'inventory_required', 'Check table inventory and reconcile existing bookings before confirming or moving a table.');
  }
}

function insertAllocations(
  db: DatabaseSync,
  reservationId: string,
  tableIds: string[],
  startUtc: string,
  endUtc: string,
): void {
  const now = new Date().toISOString();
  const stmt = db.prepare(`
    INSERT INTO reservation_allocations (
      id, reservation_id, table_id, start_utc, end_utc, status, created_at, released_at
    ) VALUES (?, ?, ?, ?, ?, 'active', ?, NULL)
  `);
  for (const tid of Array.from(new Set(tableIds)).sort()) {
    stmt.run(crypto.randomUUID(), reservationId, tid, startUtc, endUtc, now);
  }
}

export function createReservationAtomically(
  cmd: CreateReservationCommand,
): {
  reservation: CustomerReservationView | StaffReservationView;
  replayed: boolean;
  instantConfirmed: boolean;
} {
  const now = cmd.now ?? new Date();
  const requestDigest = sha256Hex(
    JSON.stringify({
      kind: cmd.kind,
      sourceChannel: cmd.sourceChannel,
      name: cmd.name.trim(),
      phoneE164: cmd.phoneE164,
      email: cmd.email,
      date: cmd.date,
      time: cmd.time,
      guests: cmd.guests,
      occasion: cmd.occasion,
      seating: cmd.seating,
      arrangements: cmd.arrangements?.trim() || '',
      notes: cmd.notes?.trim() || '',
      ...(cmd.actorRole === 'staff' || cmd.actorRole === 'admin' ? {
        confirm: Boolean(cmd.confirmImmediatelyByStaff),
        tables: cmd.preferredTableIds ?? [],
        internal: cmd.internalNote?.trim() || '',
      } : {}),
    }),
  );

  return runInTransaction((db) => {
    // 1. Check scoped idempotency BEFORE creating anything
    if (cmd.idempotencyScope && cmd.idempotencyKey) {
      db.prepare('DELETE FROM idempotency_keys WHERE scope_key = ? AND idem_key = ? AND expires_at <= ?')
        .run(cmd.idempotencyScope, cmd.idempotencyKey, now.toISOString());
      const existingIdem = db
        .prepare(
          'SELECT request_digest, reservation_id FROM idempotency_keys WHERE scope_key = ? AND idem_key = ?',
        )
        .get(cmd.idempotencyScope, cmd.idempotencyKey) as
        | { request_digest: string; reservation_id: string }
        | undefined;

      if (existingIdem) {
        if (existingIdem.request_digest !== requestDigest) {
          throw new BookingError(
            409,
            'idempotency_conflict',
            'This submission key was already used with different booking details. Please refresh and start a new booking.',
          );
        }
        const savedRow = db
          .prepare('SELECT * FROM reservations WHERE id = ?')
          .get(existingIdem.reservation_id) as Record<string, unknown> | undefined;
        if (savedRow) {
          const isStaff = cmd.actorRole === 'staff' || cmd.actorRole === 'admin';
          return {
            reservation: isStaff
              ? toStaffView(savedRow, getActiveBookingPolicy(db), now)
              : toCustomerView(savedRow, getActiveBookingPolicy(db), now),
            replayed: true,
            instantConfirmed: String(savedRow.status) === 'confirmed',
          };
        }
      }
    }

    const policy = getActiveBookingPolicy(db);
    const settings = getCafeSettings();
    const isStaffActor = cmd.actorRole === 'staff' || cmd.actorRole === 'admin';
    const { startUtc, endUtc } = validateInterval(db, cmd, policy, now, isStaffActor);

    const activeTables = listDiningTables(db).filter((t) => t.isActive);
    const inventoryConfigured = settings.inventoryEnabled && activeTables.length > 0;
    const unreconciled = inventoryConfigured
      ? hasUnreconciledFutureConfirmed(db, cmd.date)
      : false;
    const seatingArea = seatingToArea(cmd.seating);
    const hasArrangements = Boolean(cmd.arrangements && cmd.arrangements.trim());

    let nextStatus: ReservationStatus = 'pending';
    let allocatedTableIds: string[] = [];

    const wantsStaffConfirm = isStaffActor && Boolean(cmd.confirmImmediatelyByStaff);
    const wantsOnlineInstant =
      !isStaffActor &&
      cmd.sourceChannel === 'online' &&
      inventoryConfigured &&
      !unreconciled &&
      policy.allowInstantConfirmation &&
      cmd.guests >= policy.minPartySize &&
      cmd.guests <= policy.maxOnlinePartySize &&
      (cmd.kind === 'reservation' || policy.allowCelebrationInstant) &&
      !hasArrangements;

    const holdPending = policy.pendingConsumesInventory && inventoryConfigured && !unreconciled;
    if (wantsStaffConfirm || wantsOnlineInstant || holdPending) {
      requireInventory(inventoryConfigured, unreconciled);
      const fit = findAvailableAllocation(db, {
        dateStr: cmd.date, startUtc, endUtc, guests: cmd.guests, seatingArea,
        preferredTableIds: isStaffActor ? cmd.preferredTableIds : undefined,
      });
      if (!fit) {
        throw new BookingError(409, 'slot_sold_out', 'That slot was just taken. Please pick a nearby time or another date.');
      }
      allocatedTableIds = fit.tableIds;
      if (wantsStaffConfirm || wantsOnlineInstant) nextStatus = 'confirmed';
    }

    const arrivalTimeLabel = formatMinutes12Hour(parseTimeToMinutes(cmd.time));
    const id = crypto.randomUUID();
    const nowIso = now.toISOString();
    let referenceCode = '';

    // Retry safely on rare reference_code UNIQUE collisions
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const candidate = generateReferenceCode(
        cmd.kind === 'celebration' ? 'PCC' : 'PCT',
      );
      try {
        db.prepare(`
          INSERT INTO reservations (
            id, reference_code, user_id, kind, source_channel, name, phone_e164, email,
            reservation_date, arrival_time, arrival_time_label,
            start_utc, end_utc, dining_duration_min, buffer_min, policy_version,
            guests, occasion, seating, arrangements, notes, status, version,
            admin_note, internal_note, assigned_table_ids_json,
            confirmed_at, declined_at, cancelled_at, completed_at, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, NULL, ?, ?, ?, NULL, NULL, NULL, ?, ?)
        `).run(
          id,
          candidate,
          cmd.userId,
          cmd.kind,
          cmd.sourceChannel,
          cmd.name.trim(),
          cmd.phoneE164,
          cmd.email,
          cmd.date,
          cmd.time,
          arrivalTimeLabel,
          startUtc,
          endUtc,
          policy.diningDurationMin,
          policy.turnoverBufferMin,
          policy.version,
          cmd.guests,
          cmd.occasion,
          cmd.seating,
          cmd.arrangements?.trim() || null,
          cmd.notes?.trim() || null,
          nextStatus,
          isStaffActor ? cmd.internalNote?.trim().slice(0, 500) || null : null,
          allocatedTableIds.length > 0 ? JSON.stringify(allocatedTableIds) : null,
          nextStatus === 'confirmed' ? nowIso : null,
          nowIso,
          nowIso,
        );
        referenceCode = candidate;
        break;
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (!msg.includes('UNIQUE') || attempt === 4) {
          throw err;
        }
      }
    }

    if (allocatedTableIds.length > 0) {
      insertAllocations(db, id, allocatedTableIds, startUtc, endUtc);
    }

    if (cmd.idempotencyScope && cmd.idempotencyKey) {
      db.prepare(`
        INSERT INTO idempotency_keys (
          scope_key, idem_key, request_digest, reservation_id, response_status, created_at, expires_at
        ) VALUES (?, ?, ?, ?, 201, ?, ?)
      `).run(
        cmd.idempotencyScope,
        cmd.idempotencyKey,
        requestDigest,
        id,
        nowIso,
        new Date(now.getTime() + 24 * 60 * 60_000).toISOString(),
      );
    }

    recordReservationEvent(db, {
      reservationId: id,
      eventType: nextStatus === 'confirmed' ? 'created_confirmed' : 'created_pending',
      fromStatus: null,
      toStatus: nextStatus,
      actorUserId: cmd.userId,
      actorRole: cmd.actorRole,
      summary:
        allocatedTableIds.length > 0
          ? `Created via ${cmd.sourceChannel} and allocated ${allocatedTableIds.length} table(s).`
          : `Created via ${cmd.sourceChannel} as ${nextStatus}.`,
    });

    enqueueReservationNotification(db, {
      eventKey: `res:${id}:v1:${nextStatus}`,
      reservationId: id,
      recipientEmail: cmd.email,
      referenceCode,
      guestName: cmd.name.trim(),
      status: nextStatus,
      reservationDate: cmd.date,
      arrivalTimeLabel,
      guests: cmd.guests,
      template: nextStatus === 'confirmed' ? 'booking_confirmed' : 'booking_received',
    });

    const row = db
      .prepare('SELECT * FROM reservations WHERE id = ?')
      .get(id) as Record<string, unknown>;

    return {
      reservation: isStaffActor
        ? toStaffView(row, policy, now)
        : toCustomerView(row, policy, now),
      replayed: false,
      instantConfirmed: nextStatus === 'confirmed',
    };
  });
}

export function transitionReservationStatus(input: {
  reservationId: string;
  targetStatus: ReservationStatus;
  expectedVersion?: number;
  actorUserId: string | null;
  actorRole: 'customer' | 'staff' | 'admin' | 'guest';
  adminNote?: string | null;
  internalNote?: string | null;
  preferredTableIds?: string[];
  enforceCutoff?: boolean;
  now?: Date;
}): StaffReservationView {
  const now = input.now ?? new Date();
  return runInTransaction((db) => {
    const row = db
      .prepare('SELECT * FROM reservations WHERE id = ?')
      .get(input.reservationId) as Record<string, unknown> | undefined;
    if (!row) {
      throw new BookingError(404, 'not_found', 'Reservation not found.');
    }

    const currentVersion = Number(row.version);
    const currentStatus = String(row.status) as ReservationStatus;

    // Repeated cancellation is safe and idempotent (unless staff is updating notes)
    const isStaffNoteUpdate =
      (input.actorRole === 'staff' || input.actorRole === 'admin') &&
      (input.adminNote !== undefined || input.internalNote !== undefined);
    if (
      input.targetStatus === 'cancelled' &&
      currentStatus === 'cancelled' &&
      !isStaffNoteUpdate
    ) {
      return toStaffView(row, getActiveBookingPolicy(db), now);
    }

    if (input.expectedVersion !== undefined && input.expectedVersion !== currentVersion) {
      throw new BookingError(
        409,
        'version_conflict',
        'This reservation was updated by someone else. Refresh and try again.',
      );
    }

    const allowed = ALLOWED_STATUS_TRANSITIONS[currentStatus] ?? [];
    const statusChanged = input.targetStatus !== currentStatus;

    if (statusChanged && !allowed.includes(input.targetStatus)) {
      throw new BookingError(
        409,
        'invalid_transition',
        `Cannot move a ${currentStatus} reservation to ${input.targetStatus}.`,
      );
    }

    const policy = getActiveBookingPolicy(db);
    if (
      input.enforceCutoff &&
      input.targetStatus === 'cancelled' &&
      currentStatus === 'confirmed'
    ) {
      const startMs = Date.parse(String(row.start_utc));
      if (startMs <= now.getTime() + policy.cancellationCutoffMin * 60_000) {
        throw new BookingError(
          409,
          'cutoff_passed',
          `Confirmed bookings cannot be cancelled online within ${policy.cancellationCutoffMin} minutes of arrival. Please call the cafe.`,
        );
      }
    }

    const settings = getCafeSettings();
    const activeTables = listDiningTables(db).filter((t) => t.isActive);
    const inventoryConfigured = settings.inventoryEnabled && activeTables.length > 0;

    let assignedJson = row.assigned_table_ids_json ? String(row.assigned_table_ids_json) : null;

    const reassigned = input.preferredTableIds?.length &&
      JSON.stringify([...new Set(input.preferredTableIds)].sort()) !== assignedJson;
    if ((statusChanged || reassigned) && input.targetStatus === 'confirmed') {
      const date = String(row.reservation_date);
      // A migrated confirmation may itself be blocking sales. Allow only its explicit
      // staff assignment while other unassigned confirmations still lock this day.
      const reconciling = currentStatus === 'confirmed' &&
        (input.actorRole === 'staff' || input.actorRole === 'admin') &&
        Boolean(input.preferredTableIds?.length) &&
        !db.prepare("SELECT 1 FROM reservation_allocations WHERE reservation_id=? AND status='active'")
          .get(input.reservationId);
      requireInventory(inventoryConfigured, !reconciling && hasUnreconciledFutureConfirmed(db, date));
      const turnoverBufferMin = reconciling
        ? Math.max(Number(row.buffer_min), policy.turnoverBufferMin)
        : Number(row.buffer_min);
      const interval = validateInterval(db, { date, time: String(row.arrival_time), sourceChannel: String(row.source_channel) }, {
        ...policy, diningDurationMin: Number(row.dining_duration_min), turnoverBufferMin,
      }, now, true);
      if (reconciling) {
        row.end_utc = interval.endUtc;
        db.prepare('UPDATE reservations SET buffer_min=?, end_utc=? WHERE id=?')
          .run(turnoverBufferMin, interval.endUtc, input.reservationId);
      }
      const fit = findAvailableAllocation(db, {
        dateStr: String(row.reservation_date),
        startUtc: String(row.start_utc),
        endUtc: String(row.end_utc),
        guests: Number(row.guests),
        seatingArea: seatingToArea(String(row.seating)),
        excludeReservationId: input.reservationId,
        preferredTableIds: input.preferredTableIds,
      });
      if (!fit) {
        throw new BookingError(
          409,
          'no_table_available',
          'No physical table is free for this interval. Choose another table or time.',
        );
      }
      db.prepare(
        "UPDATE reservation_allocations SET status = 'released', released_at = ? WHERE reservation_id = ? AND status = 'active'",
      ).run(now.toISOString(), input.reservationId);
      insertAllocations(
        db,
        input.reservationId,
        fit.tableIds,
        String(row.start_utc),
        String(row.end_utc),
      );
      assignedJson = JSON.stringify(fit.tableIds);
    } else if (
      statusChanged &&
      (input.targetStatus === 'cancelled' || input.targetStatus === 'declined')
    ) {
      db.prepare(
        "UPDATE reservation_allocations SET status = 'released', released_at = ? WHERE reservation_id = ? AND status = 'active'",
      ).run(now.toISOString(), input.reservationId);
    }

    const isStaff = input.actorRole === 'staff' || input.actorRole === 'admin';
    const nextAdminNote =
      isStaff && input.adminNote !== undefined
        ? input.adminNote?.trim().slice(0, 400) || null
        : row.admin_note
          ? String(row.admin_note)
          : null;
    const nextInternalNote =
      isStaff && input.internalNote !== undefined
        ? input.internalNote?.trim().slice(0, 500) || null
        : row.internal_note
          ? String(row.internal_note)
          : null;

    const nowIso = now.toISOString();
    const nextVersion = currentVersion + 1;
    db.prepare(`
      UPDATE reservations
      SET status = ?, version = ?, admin_note = ?, internal_note = ?,
          assigned_table_ids_json = ?,
          confirmed_at = CASE WHEN ? = 'confirmed' THEN ? ELSE confirmed_at END,
          declined_at = CASE WHEN ? = 'declined' THEN ? ELSE declined_at END,
          cancelled_at = CASE WHEN ? = 'cancelled' THEN ? ELSE cancelled_at END,
          completed_at = CASE WHEN ? = 'completed' THEN ? ELSE completed_at END,
          updated_at = ?
      WHERE id = ? AND version = ?
    `).run(
      input.targetStatus,
      nextVersion,
      nextAdminNote,
      nextInternalNote,
      assignedJson,
      statusChanged ? input.targetStatus : null, nowIso,
      statusChanged ? input.targetStatus : null, nowIso,
      statusChanged ? input.targetStatus : null, nowIso,
      statusChanged ? input.targetStatus : null, nowIso,
      nowIso,
      input.reservationId,
      currentVersion,
    );

    if (statusChanged) {
      recordReservationEvent(db, {
        reservationId: input.reservationId,
        eventType: 'status_changed',
        fromStatus: currentStatus,
        toStatus: input.targetStatus,
        actorUserId: input.actorUserId,
        actorRole: input.actorRole,
        summary: `Status changed from ${currentStatus} to ${input.targetStatus}.`,
      });

      cancelStaleReservationNotifications(db, input.reservationId);

      const template =
        input.targetStatus === 'confirmed'
          ? 'booking_confirmed'
          : input.targetStatus === 'declined'
            ? 'booking_declined'
            : input.targetStatus === 'cancelled'
              ? 'booking_cancelled'
              : null;

      if (template) {
        enqueueReservationNotification(db, {
          eventKey: `res:${input.reservationId}:v${nextVersion}:${input.targetStatus}`,
          reservationId: input.reservationId,
          recipientEmail: row.email ? String(row.email) : null,
          referenceCode: String(row.reference_code),
          guestName: String(row.name),
          status: input.targetStatus,
          reservationDate: String(row.reservation_date),
          arrivalTimeLabel: String(row.arrival_time_label),
          guests: Number(row.guests),
          template,
          publicNote: nextAdminNote,
        });
      }
    } else if (isStaff) {
      recordReservationEvent(db, {
        reservationId: input.reservationId,
        eventType: reassigned ? 'tables_updated' : 'notes_updated',
        fromStatus: currentStatus,
        toStatus: currentStatus,
        actorUserId: input.actorUserId,
        actorRole: input.actorRole,
        summary: reassigned ? 'Updated table assignment and notes.' : 'Updated reservation notes.',
      });
    }

    const updated = db
      .prepare('SELECT * FROM reservations WHERE id = ?')
      .get(input.reservationId) as Record<string, unknown>;
    return toStaffView(updated, policy, now);
  });
}

/**
 * Atomically reschedules a booking: acquires the new table interval BEFORE
 * releasing the old allocation. Any conflict rolls back cleanly, leaving the
 * original booking and its allocation untouched.
 */
export function rescheduleReservationAtomically(input: {
  reservationId: string;
  newDate: string;
  newTime: string;
  newGuests?: number;
  expectedVersion?: number;
  actorUserId: string | null;
  actorRole: 'customer' | 'staff' | 'admin' | 'guest';
  preferredTableIds?: string[];
  now?: Date;
}): StaffReservationView {
  const now = input.now ?? new Date();
  return runInTransaction((db) => {
    const row = db
      .prepare('SELECT * FROM reservations WHERE id = ?')
      .get(input.reservationId) as Record<string, unknown> | undefined;
    if (!row) {
      throw new BookingError(404, 'not_found', 'Reservation not found.');
    }

    const currentStatus = String(row.status) as ReservationStatus;
    const currentVersion = Number(row.version);
    if (input.expectedVersion !== undefined && input.expectedVersion !== currentVersion) {
      throw new BookingError(
        409,
        'version_conflict',
        'This reservation was updated by someone else. Please refresh.',
      );
    }
    if (currentStatus !== 'pending' && currentStatus !== 'confirmed') {
      throw new BookingError(
        409,
        'cannot_reschedule',
        `Cannot reschedule a ${currentStatus} booking.`,
      );
    }

    const policy = getActiveBookingPolicy(db);
    const isStaff = input.actorRole === 'staff' || input.actorRole === 'admin';
    if (!isStaff && currentStatus === 'confirmed') {
      const startMs = Date.parse(String(row.start_utc));
      if (startMs <= now.getTime() + policy.cancellationCutoffMin * 60_000) {
        throw new BookingError(
          409,
          'cutoff_passed',
          `Bookings cannot be rescheduled online within ${policy.cancellationCutoffMin} minutes of arrival.`,
        );
      }
    }

    const nextGuests = input.newGuests ?? Number(row.guests);
    if (!Number.isSafeInteger(nextGuests) || nextGuests < 1 || nextGuests > 100 ||
        (!isStaff && currentStatus === 'confirmed' && nextGuests !== Number(row.guests) &&
         (nextGuests < policy.minPartySize || nextGuests > policy.maxOnlinePartySize))) {
      throw new BookingError(400, 'invalid_party', 'Contact the café for this party size.');
    }
    const { startUtc: newStartUtc, endUtc: newEndUtc } = validateInterval(db, {
      date: input.newDate, time: input.newTime, sourceChannel: String(row.source_channel),
    }, policy, now, isStaff);

    let nextAssignedJson = row.assigned_table_ids_json
      ? String(row.assigned_table_ids_json)
      : null;

    const settings = getCafeSettings();
    const activeTables = listDiningTables(db).filter((t) => t.isActive);
    const configured = settings.inventoryEnabled && activeTables.length > 0;
    if (currentStatus === 'confirmed' || nextAssignedJson || (configured && policy.pendingConsumesInventory)) {
      requireInventory(configured, hasUnreconciledFutureConfirmed(db, input.newDate));
      const fit = findAvailableAllocation(db, {
        dateStr: input.newDate,
        startUtc: newStartUtc,
        endUtc: newEndUtc,
        guests: nextGuests,
        seatingArea: seatingToArea(String(row.seating)),
        excludeReservationId: input.reservationId,
        preferredTableIds: input.preferredTableIds,
      });
      if (!fit) {
        throw new BookingError(
          409,
          'slot_sold_out',
          'Requested new slot is unavailable. Your original booking remains unchanged.',
        );
      }
      // Release old allocations and insert new ones inside the SAME transaction
      db.prepare(
        "UPDATE reservation_allocations SET status = 'released', released_at = ? WHERE reservation_id = ? AND status = 'active'",
      ).run(now.toISOString(), input.reservationId);
      insertAllocations(db, input.reservationId, fit.tableIds, newStartUtc, newEndUtc);
      nextAssignedJson = JSON.stringify(fit.tableIds);
    }

    const nextLabel = formatMinutes12Hour(parseTimeToMinutes(input.newTime));
    const nextVersion = currentVersion + 1;
    const nowIso = now.toISOString();
    db.prepare(`
      UPDATE reservations
      SET reservation_date = ?, arrival_time = ?, arrival_time_label = ?,
          start_utc = ?, end_utc = ?, guests = ?, version = ?,
          dining_duration_min = ?, buffer_min = ?, policy_version = ?,
          assigned_table_ids_json = ?, updated_at = ?
      WHERE id = ? AND version = ?
    `).run(
      input.newDate,
      input.newTime,
      nextLabel,
      newStartUtc,
      newEndUtc,
      nextGuests,
      nextVersion,
      policy.diningDurationMin, policy.turnoverBufferMin, policy.version,
      nextAssignedJson,
      nowIso,
      input.reservationId,
      currentVersion,
    );

    recordReservationEvent(db, {
      reservationId: input.reservationId,
      eventType: 'rescheduled',
      fromStatus: currentStatus,
      toStatus: currentStatus,
      actorUserId: input.actorUserId,
      actorRole: input.actorRole,
      summary: `Rescheduled from ${String(row.reservation_date)} ${String(row.arrival_time)} to ${input.newDate} ${input.newTime} (${nextGuests} guests).`,
    });

    cancelStaleReservationNotifications(db, input.reservationId);
    enqueueReservationNotification(db, {
      eventKey: `res:${input.reservationId}:v${nextVersion}:rescheduled`,
      reservationId: input.reservationId,
      recipientEmail: row.email ? String(row.email) : null,
      referenceCode: String(row.reference_code),
      guestName: String(row.name),
      status: currentStatus,
      reservationDate: input.newDate,
      arrivalTimeLabel: nextLabel,
      guests: nextGuests,
      template: 'booking_rescheduled',
    });

    const updated = db
      .prepare('SELECT * FROM reservations WHERE id = ?')
      .get(input.reservationId) as Record<string, unknown>;
    return toStaffView(updated, policy, now);
  });
}

export function listReservationsPaginated(filter: {
  page?: number;
  pageSize?: number;
  date?: string;
  status?: string;
  kind?: string;
  source?: string;
  search?: string;
}): { items: StaffReservationView[]; total: number; page: number; pageSize: number } {
  const db = getDb();
  const page = Math.max(1, Number.isSafeInteger(filter.page) ? (filter.page as number) : 1);
  const pageSize = Math.min(
    100,
    Math.max(1, Number.isSafeInteger(filter.pageSize) ? (filter.pageSize as number) : 25),
  );
  const offset = (page - 1) * pageSize;

  const clauses: string[] = [];
  const params: Array<string | number> = [];

  if (filter.date && isValidDateFormat(filter.date)) {
    clauses.push('reservation_date = ?');
    params.push(filter.date);
  }
  if (
    filter.status &&
    filter.status !== 'all' &&
    RESERVATION_STATUSES.includes(filter.status as ReservationStatus)
  ) {
    clauses.push('status = ?');
    params.push(filter.status);
  }
  if (filter.kind === 'reservation' || filter.kind === 'celebration') {
    clauses.push('kind = ?');
    params.push(filter.kind);
  }
  if (
    filter.source &&
    filter.source !== 'all' &&
    ['online', 'whatsapp', 'phone', 'walk_in', 'admin_manual', 'legacy_unknown'].includes(
      filter.source,
    )
  ) {
    clauses.push('source_channel = ?');
    params.push(filter.source);
  }
  if (filter.search && filter.search.trim()) {
    const q = `%${filter.search.trim().toLowerCase()}%`;
    clauses.push(
      '(LOWER(reference_code) LIKE ? OR LOWER(name) LIKE ? OR LOWER(phone_e164) LIKE ? OR LOWER(occasion) LIKE ?)',
    );
    params.push(q, q, q, q);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const totalRow = db
    .prepare(`SELECT COUNT(*) AS c FROM reservations ${where}`)
    .get(...params) as { c: number };
  const rows = db
    .prepare(
      `SELECT * FROM reservations ${where} ORDER BY reservation_date ASC, start_utc ASC, created_at DESC LIMIT ? OFFSET ?`,
    )
    .all(...params, pageSize, offset) as Array<Record<string, unknown>>;

  const policy = getActiveBookingPolicy(db);
  return {
    items: rows.map((r) => toStaffView(r, policy)),
    total: Number(totalRow.c),
    page,
    pageSize,
  };
}

export function findAffectedConfirmedBookings(params: {
  date?: string;
  tableId?: string;
  startLocal?: string | null;
  endLocal?: string | null;
}): StaffReservationView[] {
  const db = getDb();
  const clauses = ["r.status = 'confirmed'"];
  const args: string[] = [];

  if (params.date && isValidDateFormat(params.date)) {
    clauses.push('r.reservation_date = ?');
    args.push(params.date);
    if (params.startLocal && params.endLocal) {
      const startUtc = istLocalToUtcIso(params.date, params.startLocal);
      const endUtc = istLocalToUtcIso(params.date, params.endLocal);
      clauses.push('r.start_utc < ? AND r.end_utc > ?');
      args.push(endUtc, startUtc);
    }
  } else {
    clauses.push('r.reservation_date >= ?');
    args.push(getTodayKolkataDateString());
  }

  if (params.tableId) {
    clauses.push(`EXISTS (
      SELECT 1 FROM reservation_allocations a
      WHERE a.reservation_id = r.id AND a.status = 'active' AND a.table_id = ?
    )`);
    args.push(params.tableId);
  }

  const rows = db
    .prepare(`SELECT r.* FROM reservations r WHERE ${clauses.join(' AND ')} ORDER BY r.start_utc ASC`)
    .all(...args) as Array<Record<string, unknown>>;
  const policy = getActiveBookingPolicy(db);
  return rows.map((r) => toStaffView(r, policy));
}
