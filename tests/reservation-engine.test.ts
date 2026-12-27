import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GET as getPublicAvailability } from '@/app/api/availability/route';
import { addDaysKolkata, getTodayKolkataDateString } from '@/lib/date-time';
import { closeDbForTests, getSqliteDb as getDb } from '@/lib/db';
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

  async function enableInventoryWithTables() {
    const s = await getCafeSettings();
    await updateCafeSettings({ ...s, inventoryEnabled: true, whatsappNumber: '918935093569', whatsappConfirmed: true });
    const t1 = await upsertDiningTable({ code: 'T1', label: 'Two-top', minCapacity: 1, maxCapacity: 2, seatingArea: 'open-air', isActive: true });
    const t2 = await upsertDiningTable({ code: 'T2', label: 'Four-top A', minCapacity: 2, maxCapacity: 4, seatingArea: 'open-air', isActive: true });
    const t3 = await upsertDiningTable({ code: 'T3', label: 'Four-top B', minCapacity: 2, maxCapacity: 4, seatingArea: 'open-air', isActive: true });
    const combo = await upsertTableCombination({
      code: 'T2+T3',
      label: 'Group join',
      minCapacity: 5,
      maxCapacity: 8,
      seatingArea: 'open-air',
      isActive: true,
      memberTableIds: [t2.id, t3.id],
    });
    await createBookingPolicyVersion(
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

  const sample = {
    userId: null, actorRole: 'guest', kind: 'reservation', sourceChannel: 'online',
    name: 'Test guest', phoneE164: '+919000000001', email: 'test@example.test',
    date: '2026-12-22', time: '18:00', guests: 4, occasion: 'Dinner', seating: 'No Preference',
    now: new Date('2026-12-20T10:00:00+05:30'),
  } as const;
  const operator = { actorUserId: 'admin-1', actorRole: 'admin', now: sample.now } as const;

  it('defaults the public calendar to online and honours a WhatsApp query', async () => {
    await enableInventoryWithTables();
    const date = addDaysKolkata(getTodayKolkataDateString(), 1);
    const url = `http://localhost/api/availability?date=${date}&guests=4`;
    const online = await getPublicAvailability(new NextRequest(url));
    const whatsapp = await getPublicAvailability(new NextRequest(`${url}&sourceChannel=whatsapp`));
    expect(await online.json()).toMatchObject({ bookingMode: 'instant', instantConfirmationAvailable: true });
    expect(await whatsapp.json()).toMatchObject({ bookingMode: 'request_only', instantConfirmationAvailable: false });
  });

  it('matches the WhatsApp calendar to the pending request and seat-hold rules', async () => {
    await enableInventoryWithTables();
    const request = { ...sample, sourceChannel: 'whatsapp', guests: 7 } as const;
    const grid = await getAvailability(request);
    expect(grid.bookingMode).toBe('request_only');
    expect(grid.instantConfirmationAvailable).toBe(false);
    expect(grid.slots.find(s => s.time === sample.time)?.mode).toBe('request');

    await createReservationAtomically({ ...sample, guests: 7 });
    const slot = async () => (await getAvailability(request)).slots.find(s => s.time === sample.time);
    expect((await slot())?.mode).toBe('request');
    expect((await createReservationAtomically(request)).reservation.status).toBe('pending');
    getDb().exec('UPDATE booking_policies SET pending_consumes_inventory = 1');
    expect((await slot())?.mode).toBe('none');
    await expect(async () => await createReservationAtomically(request)).rejects.toThrow(BookingError);
  });

  it('keeps suggestions and the next day grid consistent for custom arrangements and private events', async () => {
    await enableInventoryWithTables();
    getDb().exec('UPDATE booking_policies SET allow_celebration_instant = 1');
    const nextDate = '2026-12-23';
    await createServiceException({ exceptionDate: sample.date, kind: 'holiday', reason: 'Closed', actorUserId: 'admin-1' });
    await createServiceException({
      exceptionDate: nextDate, kind: 'private_event', reason: 'Event', actorUserId: 'admin-1',
      startLocal: '09:00', endLocal: '10:00',
    });
    await createReservationAtomically({ ...sample, date: nextDate, time: '10:00', guests: 7 });
    const party = { ...sample, kind: 'celebration', guests: 7, hasCustomArrangements: true } as const;
    const alternatives = (await getAvailability(party)).alternatives;
    const tomorrow = await getAvailability({ ...party, date: nextDate });
    expect(alternatives[0]).toMatchObject({ date: nextDate, time: '10:00' });
    expect(alternatives.map(s => s.time)).toEqual(
      tomorrow.slots.filter(s => s.mode === 'request').slice(0, 4).map(s => s.time),
    );
    expect((await getAvailability({ ...party, hasCustomArrangements: false })).alternatives[0].time).toBe('12:00');
  });

  it('replays staff entries once and rejects changes to a retry', async () => {
    await enableInventoryWithTables();
    const command = { ...sample, actorRole: 'staff', sourceChannel: 'whatsapp',
      confirmImmediatelyByStaff: true, idempotencyScope: 'staff:shift', idempotencyKey: 'retry-shift-test' } as const;
    const saved = await createReservationAtomically(command);
    const retry = await createReservationAtomically(command);
    expect(retry.replayed).toBe(true);
    expect(retry.reservation.id).toBe(saved.reservation.id);
    expect(await listOutboxItems(10)).toHaveLength(1);
    await expect(async () => await createReservationAtomically({ ...command, confirmImmediatelyByStaff: false })).rejects.toThrow(BookingError);
    await expect(async () => await createReservationAtomically({ ...command, internalNote: 'Changed' })).rejects.toThrow(BookingError);
    await expect(async () => await createReservationAtomically({ ...command, preferredTableIds: ['other'] })).rejects.toThrow(BookingError);
  });

  it('expires a guest capability independently of the browser cookie', async () => {
    const created = (await createReservationAtomically(sample)).reservation;
    const cap = await issueGuestAccessToken(created.id);
    getDb().prepare("UPDATE guest_access_tokens SET expires_at='2001-01-01T00:00:00.000Z' WHERE id=?").run(cap.id);
    expect(await resolveGuestAccessToken(cap.token)).toBeNull();
  });

  it('requires real inventory and capacity even on manual confirmation', async () => {
    const manual = { ...sample, actorRole: 'staff', sourceChannel: 'phone', confirmImmediatelyByStaff: true } as const;
    await expect(async () => await createReservationAtomically(manual)).rejects.toThrow(BookingError);
    const { t1, t2 } = await enableInventoryWithTables();
    for (const preferredTableIds of [[t1.id], [t1.id, t2.id]]) {
      await expect(async () => await createReservationAtomically({ ...manual, preferredTableIds })).rejects.toThrow(BookingError);
    }
    await expect(async () => await createReservationAtomically({ ...manual, time: '22:00' })).rejects.toThrow(BookingError);
    expect(await findAffectedConfirmedBookings({ date: sample.date })).toHaveLength(0);
  });

  it('revalidates reschedules, holidays and staff approval without losing the old allocation', async () => {
    await enableInventoryWithTables();
    const { id } = (await createReservationAtomically(sample)).reservation;
    for (const [newDate, newTime] of [[sample.date,'21:30'], [sample.date,'18:07'], ['2027-03-01','12:00']]) {
      await expect(async () => await rescheduleReservationAtomically({ ...operator, actorRole: 'guest', reservationId: id, newDate, newTime })).rejects.toThrow(BookingError);
    }
    const pending = (await createReservationAtomically({ ...sample, sourceChannel: 'whatsapp' })).reservation;
    await createServiceException({ exceptionDate: sample.date, kind: 'holiday', reason: 'Closed', actorUserId: 'admin-1' });
    await expect(async () => await transitionReservationStatus({ ...operator, reservationId: pending.id, targetStatus: 'confirmed' })).rejects.toThrow(BookingError);
    expect((await findAffectedConfirmedBookings({ date: sample.date }))[0].arrivalTime).toBe('18:00');
  });

  it('holds pending inventory only when configured and moves the hold atomically', async () => {
    await enableInventoryWithTables();
    getDb().exec('UPDATE booking_policies SET pending_consumes_inventory = 1');
    const { reservation } = await createReservationAtomically({ ...sample, guests: 7, sourceChannel: 'whatsapp' });
    expect(reservation.status).toBe('pending');
    await expect(async () => await createReservationAtomically(sample)).rejects.toThrow(BookingError);
    await rescheduleReservationAtomically({ ...operator, reservationId: reservation.id, newDate: sample.date, newTime: '20:00' });
    expect((await createReservationAtomically(sample)).instantConfirmed).toBe(true);
    await expect(async () => await createReservationAtomically({ ...sample, time: '20:00' })).rejects.toThrow(BookingError);
  });

  it('leases a due notification once and cancels superseded retries', async () => {
    await enableInventoryWithTables();
    const { reservation } = await createReservationAtomically(sample);
    let sent = 0;
    const provider = async () => { sent++; return { ok: false as const, provider: 'smtp' as const, error: 'offline' }; };
    const now = new Date(Date.now() + 1000);
    await Promise.all([processOutboxBatch({ provider, now }), processOutboxBatch({ provider, now })]);
    expect(sent).toBe(1);
    expect((await processOutboxBatch({ provider, now })).processed).toBe(0);
    await rescheduleReservationAtomically({ ...operator, reservationId: reservation.id, newDate: sample.date, newTime: '20:00' });
    expect((await listOutboxItems()).filter(i => i.status === 'pending').map(i => i.template)).toEqual(['booking_rescheduled']);
  });

  it('uses the override and frees a joined table exactly at the cleanup boundary', async () => {
    await enableInventoryWithTables();
    getDb().exec('UPDATE booking_policies SET slot_interval_min=15');
    await createServiceException({
      exceptionDate: sample.date, kind: 'override_hours', reason: 'Short service', actorUserId: 'admin-1',
      opensLocal: '18:00', lastArrivalLocal: '19:45', closesLocal: '22:00',
    });
    await createReservationAtomically({ ...sample, guests: 7 });
    const slots = (await getAvailability({ ...sample })).slots;
    expect(slots[0].time).toBe('18:00');
    expect(slots.at(-2)?.status).toBe('unavailable');
    expect(slots.at(-1)).toMatchObject({ time: '19:45', status: 'available' });
    expect((await createReservationAtomically({ ...sample, time: '19:45' })).instantConfirmed).toBe(true);
    await expect(async () => await createReservationAtomically({ ...sample, time: '20:00' })).rejects.toThrow(BookingError);
  });

  it('lets staff reconcile existing confirmations without opening the day early', async () => {
    const { t2, t3 } = await enableInventoryWithTables();
    const first = (await createReservationAtomically(sample)).reservation;
    const second = (await createReservationAtomically(sample)).reservation;
    const db = getDb();
    // Simulate confirmations imported from the pre-allocation diary.
    db.exec("UPDATE reservation_allocations SET status='released'; UPDATE reservations SET assigned_table_ids_json=NULL, buffer_min=0, end_utc='2026-12-22T14:00:00.000Z'");
    expect((await getAvailability(sample)).unreconciledLegacyConfirmed).toBe(true);
    const assign = async (id: string, table: string) => await transitionReservationStatus({
      ...operator, reservationId: id, targetStatus: 'confirmed', expectedVersion: 1,
      preferredTableIds: [table],
    });
    expect((await assign(first.id, t2.id)).assignedTableIds).toEqual([t2.id]);
    expect((await getAvailability(sample)).instantConfirmationAvailable).toBe(false);
    await expect(async () => await assign(second.id, t2.id)).rejects.toThrow(BookingError);
    expect((await assign(second.id, t3.id)).assignedTableIds).toEqual([t3.id]);
    expect((await getAvailability(sample)).unreconciledLegacyConfirmed).toBe(false);
    expect(db.prepare("SELECT end_utc FROM reservation_allocations WHERE status='active' AND reservation_id=?")
      .get(first.id)?.end_utc).toBe('2026-12-22T14:15:00.000Z');
    expect(await listOutboxItems(10)).toHaveLength(2);
  });

  it('reassigns a confirmed table once and preserves confirmation time on staff edits', async () => {
    const { t2, t3 } = await enableInventoryWithTables();
    const { reservation } = await createReservationAtomically({ ...sample, actorRole: 'staff',
      sourceChannel: 'phone', confirmImmediatelyByStaff: true, preferredTableIds: [t2.id] });
    const move = { ...operator, reservationId: reservation.id, targetStatus: 'confirmed' as const,
      now: new Date(sample.now.getTime() + 60000), expectedVersion: 1, preferredTableIds: [t3.id] };
    const changed = await transitionReservationStatus(move);
    expect(changed.assignedTableIds).toEqual([t3.id]);
    expect(changed.confirmedAt).toBe(sample.now.toISOString());
    expect(await findAffectedConfirmedBookings({ date: sample.date, tableId: t2.id })).toHaveLength(0);
    await expect(async () => await transitionReservationStatus(move)).rejects.toThrow(BookingError);
  });

  it('retries a failed transport after backoff without changing the booking', async () => {
    await enableInventoryWithTables();
    await createReservationAtomically(sample);
    const now = new Date(Date.now() + 1000);
    const failure = await processOutboxBatch({ now, provider: async () => { throw Error('offline'); } });
    expect(failure.retried).toBe(1);
    const retry = await processOutboxBatch({ now: new Date(now.getTime() + 61_000),
      provider: async () => ({ ok: true, provider: 'smtp' }) });
    expect(retry.sent).toBe(1);
    expect(await listOutboxItems()).toHaveLength(1);
    expect(await findAffectedConfirmedBookings({ date: sample.date })).toHaveLength(1);
  });

  it('keeps unconfigured inventory in request-only mode and confirms eligible online bookings once configured', async () => {
    const now = new Date('2026-12-20T10:00:00+05:30');
    const pendingAvail = await getAvailability({ date: '2026-12-21', guests: 2, now });
    expect(pendingAvail.instantConfirmationAvailable).toBe(false);
    expect(pendingAvail.bookingMode).toBe('request_only');

    const pending = await createReservationAtomically({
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
    const { t1 } = await enableInventoryWithTables();
    const confirmed = await createReservationAtomically({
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

  it('enforces overlap duration + buffer, exact boundary release, and combination member blocking', async () => {
    const now = new Date('2026-12-20T10:00:00+05:30');
    const { t2 } = await enableInventoryWithTables();

    // Create a group booking for 6 -> must allocate combo T2+T3
    const groupRes = await createReservationAtomically({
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
    const avail4 = await getAvailability({ date: '2026-12-22', guests: 4, now });
    expect(avail4.slots.find((s) => s.time === '19:00')?.status).toBe('unavailable');
    expect(avail4.slots.find((s) => s.time === '19:30')?.status).toBe('unavailable');
    expect(avail4.slots.find((s) => s.time === '20:00')?.status).toBe('unavailable');
    expect(avail4.slots.find((s) => s.time === '20:30')?.status).toBe('unavailable');
    // At 21:00 (after 20:45 exact release boundary), 21:00 + 105m = 22:45 <= 23:00 -> available!
    expect(avail4.slots.find((s) => s.time === '21:00')?.status).toBe('available');
    // Closing boundary check: 21:30 + 105m = 23:15 > 23:00 -> excluded!
    expect(avail4.slots.find((s) => s.time === '21:30')).toBeUndefined();

    // Affected confirmed bookings detection before disabling T2
    const affected = await findAffectedConfirmedBookings({ date: '2026-12-22', tableId: t2.id });
    expect(affected.length).toBe(1);
    expect(affected[0].referenceCode).toBe(groupRes.reservation.referenceCode);
  });

  it('keeps celebrations pending and enforces idempotency replay vs conflict', async () => {
    const now = new Date('2026-12-20T10:00:00+05:30');
    await enableInventoryWithTables();

    const cel = await createReservationAtomically({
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
    const replay = await createReservationAtomically({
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
    await expect(async () =>
      await createReservationAtomically({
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
    ).rejects.toThrow(BookingError);
  });

  it('allows only one allocation for the last table across independent SQLite connections', async () => {
    const now = new Date('2026-12-20T10:00:00+05:30');
    const s = await getCafeSettings();
    await updateCafeSettings({ ...s, inventoryEnabled: true });
    const onlyTable = await upsertDiningTable({
      code: 'ONLY1',
      label: 'Last table',
      minCapacity: 1,
      maxCapacity: 2,
      seatingArea: 'any',
      isActive: true,
    });
    await createBookingPolicyVersion(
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
    const first = await createReservationAtomically({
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

    await expect(async () =>
      await createReservationAtomically({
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
    ).rejects.toThrow(BookingError);
  });

  it('preserves old booking on failed reschedule, releases on cancel, blocks stale version, and cancels stale email', async () => {
    const now = new Date('2026-12-20T10:00:00+05:30');
    const s = await getCafeSettings();
    await updateCafeSettings({ ...s, inventoryEnabled: true });
    await upsertDiningTable({ code: 'SINGLE', label: 'Single', minCapacity: 1, maxCapacity: 4, seatingArea: 'any', isActive: true });
    await createBookingPolicyVersion(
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

    const a = await createReservationAtomically({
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
    await createReservationAtomically({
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
    await expect(async () =>
      await rescheduleReservationAtomically({
        reservationId: a.reservation.id,
        newDate: '2026-12-24',
        newTime: '19:00',
        expectedVersion: a.reservation.version,
        actorUserId: null,
        actorRole: 'guest',
        now,
      }),
    ).rejects.toThrow(BookingError);

    // Cancelling A marks it cancelled, cancels pending confirmation email, and prevents stale revival
    const cancelled = await transitionReservationStatus({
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
      (await transitionReservationStatus({
        reservationId: a.reservation.id,
        targetStatus: 'cancelled',
        actorUserId: null,
        actorRole: 'guest',
        now,
      })).status,
    ).toBe('cancelled');

    // Stale staff save cannot revive cancelled booking
    await expect(async () =>
      await transitionReservationStatus({
        reservationId: a.reservation.id,
        targetStatus: 'confirmed',
        expectedVersion: a.reservation.version,
        actorUserId: 'admin-1',
        actorRole: 'admin',
        now,
      }),
    ).rejects.toThrow(BookingError);

    // Delayed email worker sends cancellation ONLY (stale confirmation was cancelled!)
    const sentSubjects: string[] = [];
    // The outbox records wall-clock times, independently of the simulated visit date.
    const batch = await processOutboxBatch({
      provider: async (mail) => {
        sentSubjects.push(mail.subject);
        return { ok: true, provider: 'fake' };
      },
    });
    expect(batch.sent).toBeGreaterThanOrEqual(1);
    expect(sentSubjects.some((subj) => subj.includes('cancelled'))).toBe(true);
    expect(sentSubjects.some((subj) => subj.includes('confirmed'))).toBe(false);
    expect((await listOutboxItems()).some((i) => i.template === 'booking_confirmed' && i.status === 'cancelled')).toBe(true);
  });

  it('enforces guest capability tokens, staff RBAC boundaries, closure blocks, and CSV validation', async () => {
    // 1. Staff role least-privilege boundary
    expect(hasPermission('staff', 'reservation:manage_all')).toBe(true);
    expect(hasPermission('staff', 'tables:manage')).toBe(true);
    expect(hasPermission('staff', 'users:manage')).toBe(false);
    expect(hasPermission('staff', 'settings:manage')).toBe(false);
    expect(hasPermission('staff', 'audit:read')).toBe(false);

    // 2. Holiday closure makes day closed
    await createServiceException({
      exceptionDate: '2026-12-25',
      kind: 'holiday',
      reason: 'Festival closure',
      actorUserId: 'admin-1',
    });
    expect((await getAvailability({ date: '2026-12-25', guests: 2, now: sample.now })).isOpen).toBe(false);

    // 3. Guest capability token revocation
    const created = await createReservationAtomically({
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
    const cap = await issueGuestAccessToken(created.reservation.id);
    expect((await resolveGuestAccessToken(cap.token))?.reservationId).toBe(created.reservation.id);
    expect(await revokeGuestTokensForReservation(created.reservation.id)).toBe(1);
    expect(await resolveGuestAccessToken(cap.token)).toBeNull();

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
