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

export async function getReservationByIdForStaff(id: string): Promise<StaffReservationView | null> {
  const db = getDb();
  const row = await db
    .prepare('SELECT * FROM reservations WHERE id = ?')
    .get(id) as Record<string, unknown> | undefined;
  return row ? await toStaffView(row) : null;
}

export async function getReservationByIdForCustomer(id: string): Promise<CustomerReservationView | null> {
  const db = getDb();
  const row = await db
    .prepare('SELECT * FROM reservations WHERE id = ?')
    .get(id) as Record<string, unknown> | undefined;
  return row ? await toCustomerView(row) : null;
}

export async function getReservationById(id: string): Promise<CustomerReservationView | null> {
  return await getReservationByIdForCustomer(id);
}

export async function listReservationsForUser(userId: string, page = 1): Promise<CustomerReservationView[]> {
  const db = getDb();
  const rows = await db
    .prepare('SELECT * FROM reservations WHERE user_id = ? ORDER BY created_at DESC, id LIMIT 26 OFFSET ?')
    .all(userId, (page - 1) * 25) as Array<Record<string, unknown>>;
  const policy = await getActiveBookingPolicy(db);
  return (await Promise.all(rows.map(async (r) => await toCustomerView(r, policy))));
}

export async function listAllReservations(filter?: {
  status?: string;
  search?: string;
  date?: string;
  kind?: string;
  source?: string;
  page?: number;
  pageSize?: number;
}): Promise<StaffReservationView[]> {
  return (await listReservationsPaginated(filter ?? {})).items;
}

export async function createReservationRecord(input: {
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
}): Promise<CustomerReservationView> {
  return (await createReservationAtomically({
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
  })).reservation;
}

export async function cancelReservationForUser(
  id: string,
  userId: string,
): Promise<{ ok: true; record: CustomerReservationView } | { ok: false; reason: 'not_found' | 'cannot_cancel' }> {
  const existing = await getReservationByIdForCustomer(id);
  if (!existing || existing.userId !== userId) {
    return { ok: false, reason: 'not_found' };
  }
  try {
    const updated = await transitionReservationStatus({
      reservationId: id,
      targetStatus: 'cancelled',
      actorUserId: userId,
      actorRole: 'customer',
      enforceCutoff: true,
    });
    return { ok: true, record: (await getReservationByIdForCustomer(updated.id))! };
  } catch {
    return { ok: false, reason: 'cannot_cancel' };
  }
}

export async function getAdminOverviewStats(todayIST: string): Promise<{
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
}> {
  const db = getDb();
  const num = async (sql: string, ...args: string[]) => {
    const row = await db.prepare(sql).get(...args) as { val: number } | undefined;
    return Number(row?.val ?? 0);
  };

  return {
    pendingReservations: await num(
      "SELECT COUNT(*) AS val FROM reservations WHERE status = 'pending'",
    ),
    todayReservations: await num(
      "SELECT COUNT(*) AS val FROM reservations WHERE reservation_date = ? AND status IN ('pending','confirmed')",
      todayIST,
    ),
    upcomingGuests: await num(
      "SELECT COALESCE(SUM(guests), 0) AS val FROM reservations WHERE reservation_date >= ? AND status IN ('pending','confirmed')",
      todayIST,
    ),
    activeTables: await num('SELECT COUNT(*) AS val FROM dining_tables WHERE is_active = 1'),
    totalMenuItems: await num('SELECT COUNT(*) AS val FROM menu_items'),
    approvedMenuItems: await num(
      'SELECT COUNT(*) AS val FROM menu_items WHERE approved = 1 AND price_inr IS NOT NULL AND is_available = 1',
    ),
    totalGalleryPhotos: await num(
      "SELECT COUNT(*) AS val FROM gallery_photos g JOIN media_assets m ON m.id=g.asset_id WHERE g.source_status = 'owner-approved' AND m.approval_status='approved'",
    ),
    publishedFaqs: await num('SELECT COUNT(*) AS val FROM faqs WHERE is_published = 1'),
    activeUsers: await num('SELECT COUNT(*) AS val FROM users WHERE is_active = 1'),
    failedNotifications: await num(
      "SELECT COUNT(*) AS val FROM notification_outbox WHERE status = 'failed'",
    ),
  };
}
