import { getActiveBookingPolicy } from '@/lib/booking/inventory';
import { getDb } from '@/lib/db';
import {
  RESERVATION_STATUSES,
  type ReservationKind,
  type ReservationStatus,
} from '@/lib/constants';
import {
  createReservationAtomically,
  listReservationsPaginated,
  toCustomerView,
  toStaffView,
  transitionReservationStatus,
  type CustomerReservationView,
  type StaffReservationView,
} from '@/lib/booking/service';

export { RESERVATION_STATUSES, type ReservationKind, type ReservationStatus };
export type ReservationRecord = CustomerReservationView;
export type { StaffReservationView };

export function getReservationByIdForStaff(id: string): StaffReservationView | null {
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM reservations WHERE id = ?')
    .get(id) as Record<string, unknown> | undefined;
  return row ? toStaffView(row) : null;
}

export function getReservationByIdForCustomer(id: string): CustomerReservationView | null {
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM reservations WHERE id = ?')
    .get(id) as Record<string, unknown> | undefined;
  return row ? toCustomerView(row) : null;
}

export function getReservationById(id: string): CustomerReservationView | null {
  return getReservationByIdForCustomer(id);
}

export function listReservationsForUser(userId: string, page = 1): CustomerReservationView[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM reservations WHERE user_id = ? ORDER BY created_at DESC, id LIMIT 26 OFFSET ?')
    .all(userId, (page - 1) * 25) as Array<Record<string, unknown>>;
  const policy = getActiveBookingPolicy(db);
  return rows.map((r) => toCustomerView(r, policy));
}

export function listAllReservations(filter?: {
  status?: string;
  search?: string;
  date?: string;
  kind?: string;
  source?: string;
  page?: number;
  pageSize?: number;
}): StaffReservationView[] {
  return listReservationsPaginated(filter ?? {}).items;
}

export function createReservationRecord(input: {
  userId: string | null;
  kind: ReservationKind;
  name: string;
  phoneE164: string;
  email?: string | null;
  reservationDate: string;
  arrivalTime: string;
  arrivalTimeLabel?: string;
  guests: number;
  occasion: string;
  seating: string;
  arrangements?: string | null;
  notes?: string | null;
}): CustomerReservationView {
  return createReservationAtomically({
    userId: input.userId,
    actorRole: input.userId ? 'customer' : 'guest',
    kind: input.kind,
    sourceChannel: 'online',
    name: input.name,
    phoneE164: input.phoneE164,
    email: input.email ?? null,
    date: input.reservationDate,
    time: input.arrivalTime,
    guests: input.guests,
    occasion: input.occasion,
    seating: input.seating,
    arrangements: input.arrangements,
    notes: input.notes,
  }).reservation;
}

export function cancelReservationForUser(
  id: string,
  userId: string,
): { ok: true; record: CustomerReservationView } | { ok: false; reason: 'not_found' | 'cannot_cancel' } {
  const existing = getReservationByIdForCustomer(id);
  if (!existing || existing.userId !== userId) {
    return { ok: false, reason: 'not_found' };
  }
  try {
    const updated = transitionReservationStatus({
      reservationId: id,
      targetStatus: 'cancelled',
      actorUserId: userId,
      actorRole: 'customer',
      enforceCutoff: true,
    });
    return { ok: true, record: getReservationByIdForCustomer(updated.id)! };
  } catch {
    return { ok: false, reason: 'cannot_cancel' };
  }
}

export function getAdminOverviewStats(todayIST: string): {
  pendingReservations: number;
  todayReservations: number;
  upcomingGuests: number;
  activeTables: number;
  totalMenuItems: number;
  approvedMenuItems: number;
  totalGalleryPhotos: number;
  publishedFaqs: number;
  activeUsers: number;
  failedNotifications: number;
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
    activeTables: num('SELECT COUNT(*) AS val FROM dining_tables WHERE is_active = 1'),
    totalMenuItems: num('SELECT COUNT(*) AS val FROM menu_items'),
    approvedMenuItems: num(
      'SELECT COUNT(*) AS val FROM menu_items WHERE approved = 1 AND price_inr IS NOT NULL AND is_available = 1',
    ),
    totalGalleryPhotos: num(
      "SELECT COUNT(*) AS val FROM gallery_photos g JOIN media_assets m ON m.id=g.asset_id WHERE g.source_status = 'owner-approved' AND m.approval_status='approved'",
    ),
    publishedFaqs: num('SELECT COUNT(*) AS val FROM faqs WHERE is_published = 1'),
    activeUsers: num('SELECT COUNT(*) AS val FROM users WHERE is_active = 1'),
    failedNotifications: num(
      "SELECT COUNT(*) AS val FROM notification_outbox WHERE status = 'failed'",
    ),
  };
}
