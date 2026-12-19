import crypto from 'node:crypto';
import { getDb } from '@/lib/db';
import { generateReferenceCode } from '@/lib/auth/crypto';
import {
  RESERVATION_STATUSES,
  type ReservationKind,
  type ReservationStatus,
} from '@/lib/constants';

export { RESERVATION_STATUSES, type ReservationKind, type ReservationStatus };

export interface ReservationRecord {
  id: string;
  referenceCode: string;
  userId: string | null;
  kind: ReservationKind;
  name: string;
  phoneE164: string;
  reservationDate: string;
  arrivalTime: string;
  arrivalTimeLabel: string;
  guests: number;
  occasion: string;
  seating: string;
  arrangements: string | null;
  notes: string | null;
  status: ReservationStatus;
  adminNote: string | null;
  createdAt: string;
  updatedAt: string;
}

function mapReservationRow(row: Record<string, unknown>): ReservationRecord {
  return {
    id: String(row.id),
    referenceCode: String(row.reference_code),
    userId: row.user_id ? String(row.user_id) : null,
    kind: row.kind as ReservationKind,
    name: String(row.name),
    phoneE164: String(row.phone_e164),
    reservationDate: String(row.reservation_date),
    arrivalTime: String(row.arrival_time),
    arrivalTimeLabel: String(row.arrival_time_label),
    guests: Number(row.guests),
    occasion: String(row.occasion),
    seating: String(row.seating),
    arrangements: row.arrangements ? String(row.arrangements) : null,
    notes: row.notes ? String(row.notes) : null,
    status: row.status as ReservationStatus,
    adminNote: row.admin_note ? String(row.admin_note) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function createReservationRecord(input: {
  userId: string | null;
  kind: ReservationKind;
  name: string;
  phoneE164: string;
  reservationDate: string;
  arrivalTime: string;
  arrivalTimeLabel: string;
  guests: number;
  occasion: string;
  seating: string;
  arrangements?: string | null;
  notes?: string | null;
}): ReservationRecord {
  const db = getDb();
  const id = crypto.randomUUID();
  const referenceCode = generateReferenceCode(
    input.kind === 'celebration' ? 'PCC' : 'PCT',
  );
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO reservations (
      id, reference_code, user_id, kind, name, phone_e164,
      reservation_date, arrival_time, arrival_time_label, guests,
      occasion, seating, arrangements, notes, status, admin_note,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', NULL, ?, ?)
  `).run(
    id,
    referenceCode,
    input.userId,
    input.kind,
    input.name,
    input.phoneE164,
    input.reservationDate,
    input.arrivalTime,
    input.arrivalTimeLabel,
    input.guests,
    input.occasion,
    input.seating,
    input.arrangements?.trim() || null,
    input.notes?.trim() || null,
    now,
    now,
  );

  return getReservationById(id)!;
}

export function getReservationById(id: string): ReservationRecord | null {
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM reservations WHERE id = ?')
    .get(id) as Record<string, unknown> | undefined;
  return row ? mapReservationRow(row) : null;
}

export function listReservationsForUser(userId: string): ReservationRecord[] {
  const db = getDb();
  const rows = db
    .prepare(`
      SELECT * FROM reservations
      WHERE user_id = ?
      ORDER BY created_at DESC
    `)
    .all(userId) as Array<Record<string, unknown>>;
  return rows.map(mapReservationRow);
}

export function cancelReservationForUser(
  id: string,
  userId: string,
): { ok: true; record: ReservationRecord } | { ok: false; reason: 'not_found' | 'cannot_cancel' } {
  const db = getDb();
  const existing = db
    .prepare('SELECT * FROM reservations WHERE id = ? AND user_id = ?')
    .get(id, userId) as Record<string, unknown> | undefined;

  if (!existing) {
    return { ok: false, reason: 'not_found' };
  }

  const currentStatus = String(existing.status) as ReservationStatus;
  if (currentStatus !== 'pending' && currentStatus !== 'confirmed') {
    return { ok: false, reason: 'cannot_cancel' };
  }

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE reservations
    SET status = 'cancelled', updated_at = ?
    WHERE id = ? AND user_id = ?
  `).run(now, id, userId);

  return { ok: true, record: getReservationById(id)! };
}

export function listAllReservations(filter?: {
  status?: string;
  search?: string;
}): ReservationRecord[] {
  const db = getDb();
  const clauses: string[] = [];
  const params: Array<string> = [];

  if (
    filter?.status &&
    filter.status !== 'all' &&
    RESERVATION_STATUSES.includes(filter.status as ReservationStatus)
  ) {
    clauses.push('status = ?');
    params.push(filter.status);
  }

  if (filter?.search && filter.search.trim()) {
    const q = `%${filter.search.trim().toLowerCase()}%`;
    clauses.push(
      '(LOWER(name) LIKE ? OR LOWER(reference_code) LIKE ? OR LOWER(phone_e164) LIKE ? OR LOWER(occasion) LIKE ?)',
    );
    params.push(q, q, q, q);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT * FROM reservations ${where} ORDER BY created_at DESC LIMIT 250`)
    .all(...params) as Array<Record<string, unknown>>;
  return rows.map(mapReservationRow);
}

export function adminUpdateReservation(
  id: string,
  update: { status: ReservationStatus; adminNote?: string | null },
): ReservationRecord | null {
  const db = getDb();
  const existing = getReservationById(id);
  if (!existing) return null;

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE reservations
    SET status = ?, admin_note = ?, updated_at = ?
    WHERE id = ?
  `).run(
    update.status,
    update.adminNote !== undefined
      ? update.adminNote?.trim().slice(0, 400) || null
      : existing.adminNote,
    now,
    id,
  );
  return getReservationById(id);
}

export function getAdminOverviewStats(todayIST: string): {
  pendingReservations: number;
  todayReservations: number;
  upcomingGuests: number;
  totalMenuItems: number;
  approvedMenuItems: number;
  totalGalleryPhotos: number;
  publishedFaqs: number;
  activeUsers: number;
} {
  const db = getDb();
  const num = (sql: string, ...args: string[]) => {
    const row = db.prepare(sql).get(...args) as { val: number } | undefined;
    return Number(row?.val ?? 0);
  };

  return {
    pendingReservations: num(
      "SELECT COUNT(*) AS val FROM reservations WHERE status = 'pending'",
    ),
    todayReservations: num(
      "SELECT COUNT(*) AS val FROM reservations WHERE reservation_date = ? AND status IN ('pending','confirmed')",
      todayIST,
    ),
    upcomingGuests: num(
      "SELECT COALESCE(SUM(guests), 0) AS val FROM reservations WHERE reservation_date >= ? AND status IN ('pending','confirmed')",
      todayIST,
    ),
    totalMenuItems: num('SELECT COUNT(*) AS val FROM menu_items'),
    approvedMenuItems: num('SELECT COUNT(*) AS val FROM menu_items WHERE approved = 1'),
    totalGalleryPhotos: num('SELECT COUNT(*) AS val FROM gallery_photos'),
    publishedFaqs: num('SELECT COUNT(*) AS val FROM faqs WHERE is_published = 1'),
    activeUsers: num('SELECT COUNT(*) AS val FROM users WHERE is_active = 1'),
  };
}
