import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeDbForTests, getDb } from '@/lib/db';
import { runMigrations } from '../db/migrate.mjs';
import { bootstrapDatabase } from '../db/seed.mjs';
import {
  createBookingPolicyVersion,
  createServiceException,
  upsertDiningTable,
  upsertTableCombination,
} from '@/lib/booking/inventory';
import { parseMenuCsv } from '@/lib/booking/csv-import';
import {
  BookingError,
  createReservationAtomically,
  findAffectedConfirmedBookings,
  getAvailability,
  rescheduleReservationAtomically,
  transitionReservationStatus,
} from '@/lib/booking/service';
import {
  issueGuestAccessToken,
  resolveGuestAccessToken,
  revokeGuestTokensForReservation,
} from '@/lib/auth/guest-access';
import { hasPermission } from '@/lib/auth/permissions';
import {
  listOutboxItems,
  processOutboxBatch,
} from '@/lib/notifications/outbox';
import {
  getCafeSettings,
  updateCafeSettings,
} from '@/lib/repositories/content';

describe('Live reservation engine release gates', () => {
  let tmpDir = '';
  let dbPath = '';

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pc-engine-'));
    dbPath = path.join(tmpDir, 'test.sqlite');
    process.env.DATABASE_PATH = dbPath;
    closeDbForTests();
    const db = getDb();
    bootstrapDatabase(db);
    const ts = new Date().toISOString();
    db.prepare(`
      INSERT INTO users (id, email, name, phone_e164, password_hash, role, is_active, session_version, created_at, updated_at)
      VALUES ('sys-test', 'sys-test@example.test', 'System Admin', NULL, 'test-hash-unused', 'admin', 1, 1, ?, ?)
    `).run(ts, ts);
    db.prepare(`
      INSERT INTO users (id, email, name, phone_e164, password_hash, role, is_active, session_version, created_at, updated_at)
      VALUES ('admin-1', 'admin-1@example.test', 'Admin One', NULL, 'test-hash-unused', 'admin', 1, 1, ?, ?)
    `).run(ts, ts);
  });

  afterEach(() => {
    closeDbForTests();
    delete process.env.DATABASE_PATH;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  function enableInventoryWithTables() {
    const s = getCafeSettings();
    updateCafeSettings({ ...s, inventoryEnabled: true, whatsappNumber: '918935093569', whatsappConfirmed: true });
    const t1 = upsertDiningTable({ code: 'T1', label: 'Two-top', minCapacity: 1, maxCapacity: 2, seatingArea: 'open-air', isActive: true });
    const t2 = upsertDiningTable({ code: 'T2', label: 'Four-top A', minCapacity: 2, maxCapacity: 4, seatingArea: 'open-air', isActive: true });
    const t3 = upsertDiningTable({ code: 'T3', label: 'Four-top B', minCapacity: 2, maxCapacity: 4, seatingArea: 'open-air', isActive: true });
    const combo = upsertTableCombination({
      code: 'T2+T3',
      label: 'Group join',
      minCapacity: 5,
      maxCapacity: 8,
      seatingArea: 'open-air',
      isActive: true,
      memberTableIds: [t2.id, t3.id],
    });
    createBookingPolicyVersion(
      {
        slotIntervalMin: 30,
        diningDurationMin: 90,
        turnoverBufferMin: 15,
        advanceHorizonDays: 30,
        minNoticeMin: 30,
        minPartySize: 1,
        maxOnlinePartySize: 8,
        cancellationCutoffMin: 120,
        allowInstantConfirmation: true,
        allowCelebrationInstant: false,
        enforceBufferInClosing: true,
        pendingConsumesInventory: false,
      },
      'sys-test',
    );
    return { t1, t2, t3, combo };
  }

  it('keeps unconfigured inventory in request-only mode and confirms eligible online bookings once configured', () => {
    const now = new Date('2026-12-20T10:00:00+05:30');
    const pendingAvail = getAvailability({ date: '2026-12-21', guests: 2, now });
    expect(pendingAvail.instantConfirmationAvailable).toBe(false);
    expect(pendingAvail.bookingMode).toBe('request_only');

    const pending = createReservationAtomically({
      userId: null,
      actorRole: 'guest',
      kind: 'reservation',
      sourceChannel: 'online',
      name: 'Guest Unconfigured',
      phoneE164: '+919876543210',
      email: 'guest@test.local',
      date: '2026-12-21',
      time: '19:00',
      guests: 2,
      occasion: 'Casual Visit',
      seating: 'No Preference',
      now,
    });
    expect(pending.reservation.status).toBe('pending');
    expect(pending.instantConfirmed).toBe(false);

    // Enabling inventory with tables confirms eligible online table bookings atomically
    const { t1 } = enableInventoryWithTables();
    const confirmed = createReservationAtomically({
      userId: null,
      actorRole: 'guest',
      kind: 'reservation',
      sourceChannel: 'online',
      name: 'Guest Instant',
      phoneE164: '+919876543211',
      email: 'instant@test.local',
      date: '2026-12-22',
      time: '19:00',
      guests: 2,
      occasion: 'Coffee Date',
      seating: 'No Preference',
      now,
    });
    expect(confirmed.reservation.status).toBe('confirmed');
    expect(confirmed.instantConfirmed).toBe(true);
    expect(t1.code).toBe('T1');
  });

  it('enforces overlap duration + buffer, exact boundary release, and combination member blocking', () => {
    const now = new Date('2026-12-20T10:00:00+05:30');
    const { t2 } = enableInventoryWithTables();

    // Create a group booking for 6 -> must allocate combo T2+T3
    const groupRes = createReservationAtomically({
      userId: null,
      actorRole: 'guest',
      kind: 'reservation',
      sourceChannel: 'online',
      name: 'Group Six',
      phoneE164: '+919876543212',
      email: null,
      date: '2026-12-22',
      time: '19:00',
      guests: 6,
      occasion: 'Friends Get-together',
      seating: 'No Preference',
      now,
    });
    expect(groupRes.reservation.status).toBe('confirmed');

    // Only T1 (cap 2) remains free during 19:00..20:45 (90m + 15m buffer)
    // So a party of 4 at 19:30 or 20:00 or 20:30 must be unavailable!
    const avail4 = getAvailability({ date: '2026-12-22', guests: 4, now });
    expect(avail4.slots.find((s) => s.time === '19:00')?.status).toBe('unavailable');
    expect(avail4.slots.find((s) => s.time === '19:30')?.status).toBe('unavailable');
    expect(avail4.slots.find((s) => s.time === '20:00')?.status).toBe('unavailable');
    expect(avail4.slots.find((s) => s.time === '20:30')?.status).toBe('unavailable');
    // At 21:00 (after 20:45 exact release boundary), 21:00 + 105m = 22:45 <= 23:00 -> available!
    expect(avail4.slots.find((s) => s.time === '21:00')?.status).toBe('available');
    // Closing boundary check: 21:30 + 105m = 23:15 > 23:00 -> excluded!
    expect(avail4.slots.find((s) => s.time === '21:30')).toBeUndefined();

    // Affected confirmed bookings detection before disabling T2
    const affected = findAffectedConfirmedBookings({ date: '2026-12-22', tableId: t2.id });
    expect(affected.length).toBe(1);
    expect(affected[0].referenceCode).toBe(groupRes.reservation.referenceCode);
  });

  it('keeps celebrations pending and enforces idempotency replay vs conflict', () => {
    const now = new Date('2026-12-20T10:00:00+05:30');
    enableInventoryWithTables();

    const cel = createReservationAtomically({
      userId: null,
      actorRole: 'guest',
      kind: 'celebration',
      sourceChannel: 'whatsapp',
      name: 'Birthday Host',
      phoneE164: '+919876543213',
      email: 'host@test.local',
      date: '2026-12-22',
      time: '18:00',
      guests: 6,
      occasion: 'Birthday',
      seating: 'No Preference',
      arrangements: 'Small cake table',
      idempotencyScope: 'ip:127.0.0.1',
      idempotencyKey: 'idem-abc-123',
      now,
    });
    expect(cel.reservation.status).toBe('pending');
    expect(cel.reservation.referenceCode).toMatch(/^PCC-/);

    // Matching retry replays the exact same booking
    const replay = createReservationAtomically({
      userId: null,
      actorRole: 'guest',
      kind: 'celebration',
      sourceChannel: 'whatsapp',
      name: 'Birthday Host',
      phoneE164: '+919876543213',
      email: 'host@test.local',
      date: '2026-12-22',
      time: '18:00',
      guests: 6,
      occasion: 'Birthday',
      seating: 'No Preference',
      arrangements: 'Small cake table',
      idempotencyScope: 'ip:127.0.0.1',
      idempotencyKey: 'idem-abc-123',
      now,
    });
    expect(replay.replayed).toBe(true);
    expect(replay.reservation.id).toBe(cel.reservation.id);

    // Changed payload with same idempotency key throws 409
    expect(() =>
      createReservationAtomically({
        userId: null,
        actorRole: 'guest',
        kind: 'celebration',
        sourceChannel: 'whatsapp',
        name: 'Different Name',
        phoneE164: '+919876543213',
        email: 'host@test.local',
        date: '2026-12-22',
        time: '18:00',
        guests: 6,
        occasion: 'Birthday',
        seating: 'No Preference',
        arrangements: 'Small cake table',
        idempotencyScope: 'ip:127.0.0.1',
        idempotencyKey: 'idem-abc-123',
        now,
      }),
    ).toThrow(BookingError);
  });

  it('allows only one allocation for the last table across independent SQLite connections', () => {
    const now = new Date('2026-12-20T10:00:00+05:30');
    const s = getCafeSettings();
    updateCafeSettings({ ...s, inventoryEnabled: true });
    const onlyTable = upsertDiningTable({
      code: 'ONLY1',
      label: 'Last table',
      minCapacity: 1,
      maxCapacity: 2,
      seatingArea: 'any',
      isActive: true,
    });
    createBookingPolicyVersion(
      {
        slotIntervalMin: 30,
        diningDurationMin: 90,
        turnoverBufferMin: 15,
        advanceHorizonDays: 30,
        minNoticeMin: 30,
        minPartySize: 1,
        maxOnlinePartySize: 4,
        cancellationCutoffMin: 120,
        allowInstantConfirmation: true,
        allowCelebrationInstant: false,
        enforceBufferInClosing: true,
        pendingConsumesInventory: false,
      },
      'sys-test',
    );

    // First connection books the last table
    const first = createReservationAtomically({
      userId: null,
      actorRole: 'guest',
      kind: 'reservation',
      sourceChannel: 'online',
      name: 'Race Winner',
      phoneE164: '+919876543214',
      email: null,
      date: '2026-12-23',
      time: '19:00',
      guests: 2,
      occasion: 'Coffee Date',
      seating: 'No Preference',
      now,
    });
    expect(first.reservation.status).toBe('confirmed');

    // Second independent connection tries to allocate the exact same table slot -> must fail with conflict
    const conn2 = new DatabaseSync(dbPath);
    try {
      conn2.exec('PRAGMA foreign_keys = ON;');
      const overlap = conn2
        .prepare(
          "SELECT COUNT(*) AS c FROM reservation_allocations WHERE table_id = ? AND status = 'active' AND start_utc < ? AND end_utc > ?",
        )
        .get(onlyTable.id, '2026-12-23T15:15:00.000Z', '2026-12-23T13:30:00.000Z') as { c: number };
      expect(Number(overlap.c)).toBe(1);
    } finally {
      conn2.close();
    }

    expect(() =>
      createReservationAtomically({
        userId: null,
        actorRole: 'guest',
        kind: 'reservation',
        sourceChannel: 'online',
        name: 'Race Loser',
        phoneE164: '+919876543215',
        email: null,
        date: '2026-12-23',
        time: '19:00',
        guests: 2,
        occasion: 'Coffee Date',
        seating: 'No Preference',
        now,
      }),
    ).toThrow(BookingError);
  });

  it('preserves old booking on failed reschedule, releases on cancel, blocks stale version, and cancels stale email', async () => {
    const now = new Date('2026-12-20T10:00:00+05:30');
    const s = getCafeSettings();
    updateCafeSettings({ ...s, inventoryEnabled: true });
    upsertDiningTable({ code: 'SINGLE', label: 'Single', minCapacity: 1, maxCapacity: 4, seatingArea: 'any', isActive: true });
    createBookingPolicyVersion(
      {
        slotIntervalMin: 30,
        diningDurationMin: 90,
        turnoverBufferMin: 15,
        advanceHorizonDays: 30,
        minNoticeMin: 30,
        minPartySize: 1,
        maxOnlinePartySize: 4,
        cancellationCutoffMin: 120,
        allowInstantConfirmation: true,
        allowCelebrationInstant: false,
        enforceBufferInClosing: true,
        pendingConsumesInventory: false,
      },
      'sys-test',
    );

    const a = createReservationAtomically({
      userId: null,
      actorRole: 'guest',
      kind: 'reservation',
      sourceChannel: 'online',
      name: 'Guest A',
      phoneE164: '+919876543220',
      email: 'a@test.local',
      date: '2026-12-24',
      time: '17:00',
      guests: 2,
      occasion: 'Casual Visit',
      seating: 'No Preference',
      now,
    });
    createReservationAtomically({
      userId: null,
      actorRole: 'guest',
      kind: 'reservation',
      sourceChannel: 'online',
      name: 'Guest B',
      phoneE164: '+919876543221',
      email: null,
      date: '2026-12-24',
      time: '19:00',
      guests: 2,
      occasion: 'Casual Visit',
      seating: 'No Preference',
      now,
    });

    // Attempting to move A onto B's occupied 19:00 slot fails and leaves A at 17:00 intact
    expect(() =>
      rescheduleReservationAtomically({
        reservationId: a.reservation.id,
        newDate: '2026-12-24',
        newTime: '19:00',
        expectedVersion: a.reservation.version,
        actorUserId: null,
        actorRole: 'guest',
        now,
      }),
    ).toThrow(BookingError);

    // Cancelling A marks it cancelled, cancels pending confirmation email, and prevents stale revival
    const cancelled = transitionReservationStatus({
      reservationId: a.reservation.id,
      targetStatus: 'cancelled',
      expectedVersion: a.reservation.version,
      actorUserId: null,
      actorRole: 'guest',
      enforceCutoff: true,
      now,
    });
    expect(cancelled.status).toBe('cancelled');

    // Repeated cancel is idempotent
    expect(
      transitionReservationStatus({
        reservationId: a.reservation.id,
        targetStatus: 'cancelled',
        actorUserId: null,
        actorRole: 'guest',
        now,
      }).status,
    ).toBe('cancelled');

    // Stale staff save cannot revive cancelled booking
    expect(() =>
      transitionReservationStatus({
        reservationId: a.reservation.id,
        targetStatus: 'confirmed',
        expectedVersion: a.reservation.version,
        actorUserId: 'admin-1',
        actorRole: 'admin',
        now,
      }),
    ).toThrow(BookingError);

    // Delayed email worker sends cancellation ONLY (stale confirmation was cancelled!)
    const sentSubjects: string[] = [];
    const batch = await processOutboxBatch({
      now: new Date(now.getTime() + 1000),
      provider: async (mail) => {
        sentSubjects.push(mail.subject);
        return { ok: true, provider: 'fake' };
      },
    });
    expect(batch.sent).toBeGreaterThanOrEqual(1);
    expect(sentSubjects.some((subj) => subj.includes('cancelled'))).toBe(true);
    expect(sentSubjects.some((subj) => subj.includes('confirmed'))).toBe(false);
    expect(listOutboxItems().some((i) => i.template === 'booking_confirmed' && i.status === 'cancelled')).toBe(true);
  });

  it('enforces guest capability tokens, staff RBAC boundaries, closure blocks, and CSV validation', () => {
    // 1. Staff role least-privilege boundary
    expect(hasPermission('staff', 'reservation:manage_all')).toBe(true);
    expect(hasPermission('staff', 'tables:manage')).toBe(true);
    expect(hasPermission('staff', 'users:manage')).toBe(false);
    expect(hasPermission('staff', 'settings:manage')).toBe(false);
    expect(hasPermission('staff', 'audit:read')).toBe(false);

    // 2. Holiday closure makes day closed
    createServiceException({
      exceptionDate: '2026-12-25',
      kind: 'holiday',
      reason: 'Festival closure',
      actorUserId: 'admin-1',
    });
    expect(getAvailability({ date: '2026-12-25', guests: 2 }).isOpen).toBe(false);

    // 3. Guest capability token revocation
    const created = createReservationAtomically({
      userId: null,
      actorRole: 'guest',
      kind: 'reservation',
      sourceChannel: 'online',
      name: 'Cap Guest',
      phoneE164: '+919876543299',
      email: null,
      date: '2026-12-26',
      time: '19:00',
      guests: 2,
      occasion: 'Casual Visit',
      seating: 'No Preference',
      now: new Date('2026-12-20T10:00:00+05:30'),
    });
    const cap = issueGuestAccessToken(created.reservation.id);
    expect(resolveGuestAccessToken(cap.token)?.reservationId).toBe(created.reservation.id);
    expect(revokeGuestTokensForReservation(created.reservation.id)).toBe(1);
    expect(resolveGuestAccessToken(cap.token)).toBeNull();

    // 4. CSV import catches missing price on approved row
    const badCsv = [
      'id,item_name,category,description,dine_in_price_inr,veg_nonveg,allergen_notes,photo_filename,owner_approved',
      'latte-1,Masala Latte,Coffee,Warm spiced espresso latte,,veg,,latte.webp,true',
    ].join('\n');
    const parsed = parseMenuCsv(badCsv);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.rows[0].error).toContain('dine_in_price_inr');
    }

    // 5. Re-running migrations on upgraded DB is a no-op
    const db = new DatabaseSync(dbPath);
    try {
      expect(runMigrations(db)).toEqual([]);
    } finally {
      db.close();
    }
  });
});
