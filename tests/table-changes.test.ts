import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '@/app/api/admin/tables/route';
import { DELETE } from '@/app/api/admin/tables/[id]/route';
import { createSessionRecord, SESSION_COOKIE_NAME } from '@/lib/auth/session';
import { listDiningTables, listTableCombinations, upsertDiningTable, upsertTableCombination } from '@/lib/booking/inventory';
import { createReservationAtomically, findAffectedConfirmedBookings, getAvailability, transitionReservationStatus } from '@/lib/booking/service';
import { addDaysKolkata, getTodayKolkataDateString } from '@/lib/date-time';
import { closeDbForTests, getSqliteDb as getDb } from '@/lib/db';
import { bootstrapDatabase } from '../db/seed.mjs';

describe('Table edits with existing reservations', () => {
  let dir: string;
  let cookie: string;
  let date: string;

  beforeEach(async () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pc-tables-'));
    vi.stubEnv('DATABASE_PATH', path.join(dir, 'tables.sqlite'));
    const db = getDb();
    bootstrapDatabase(db);
    db.exec(`
      UPDATE cafe_settings SET inventory_enabled = 1;
      INSERT INTO users (id, email, name, password_hash, role, is_active, session_version, created_at, updated_at)
      VALUES ('operator', 'operator@example.test', 'Operator', 'unused', 'staff', 1, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
    `);
    cookie = `${SESSION_COOKIE_NAME}=${(await createSessionRecord('operator', 1)).token}`;
    date = addDaysKolkata(getTodayKolkataDateString(), 2);
  });

  afterEach(() => {
    closeDbForTests();
    vi.unstubAllEnvs();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  function save(data: object) {
    return POST(new NextRequest('http://localhost/api/admin/tables', {
      method: 'POST',
      headers: { cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }));
  }

  function remove(id: string, type = 'table') {
    return DELETE(new NextRequest(`http://localhost/api/admin/tables/${id}?type=${type}`, {
      method: 'DELETE',
      headers: { cookie },
    }), { params: Promise.resolve({ id }) });
  }

  async function addTable(code: string, maxCapacity: number) {
    return await upsertDiningTable({ code, label: code, minCapacity: 1, maxCapacity, seatingArea: 'any', isActive: true });
  }

  async function addJoinedTables() {
    const a = await addTable('T1', 4);
    const b = await addTable('T2', 4);
    const combo = await upsertTableCombination({
      code: 'T1+T2', label: 'Group', minCapacity: 5, maxCapacity: 8, seatingArea: 'any',
      isActive: true, memberTableIds: [a.id, b.id],
    });
    return { a, b, combo };
  }

  async function book(guests: number, time = '14:00', confirmImmediatelyByStaff = true) {
    return (await createReservationAtomically({
      userId: null, actorRole: 'staff', sourceChannel: 'phone', kind: 'reservation',
      name: 'Test guest', phoneE164: '+919000000001', email: null, date, time, guests,
      occasion: 'Dinner', seating: 'No Preference', confirmImmediatelyByStaff,
    })).reservation;
  }

  it('rejects capacity conflicts, identifies only the affected guests and preserves the allocation', async () => {
    const table = await addTable('T1', 6);
    const large = await book(6);
    const small = await book(2, '18:00');
    const response = await save({ ...table, maxCapacity: 2, acknowledgeAffected: true });
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ code: 'affected_bookings', affected: [{ id: large.id, guests: 6 }] });
    const raised = await save({ ...table, minCapacity: 3 });
    expect(raised.status).toBe(409);
    expect((await raised.json()).affected).toMatchObject([{ id: small.id }]);
    expect(await listDiningTables()).toEqual([table]);
    expect(await findAffectedConfirmedBookings({ tableId: table.id })).toHaveLength(2);
    expect((await save({ ...table, minCapacity: 2, maxCapacity: 7 })).status).toBe(200);
  });

  it('allows the edit once the conflicting booking has been released', async () => {
    const table = await addTable('T1', 6);
    const reservation = await book(6);
    expect((await save({ ...table, isActive: false })).status).toBe(409);
    await transitionReservationStatus({
      reservationId: reservation.id, actorRole: 'staff', actorUserId: 'operator', targetStatus: 'cancelled',
    });
    expect((await save({ ...table, maxCapacity: 2 })).status).toBe(200);
    expect((await listDiningTables())[0].maxCapacity).toBe(2);
  });

  it('protects pending requests only when they actually hold inventory', async () => {
    const table = await addTable('T1', 6);
    await book(6, '14:00', false);
    getDb().exec('UPDATE booking_policies SET pending_consumes_inventory = 1');
    const hold = await book(5, '18:00', false);
    expect(hold.status).toBe('pending');
    const result = await save({ ...table, maxCapacity: 4 });
    expect(result.status).toBe(409);
    expect((await result.json()).affected).toMatchObject([{ id: hold.id }]);
    expect((await save({ ...table, maxCapacity: 5 })).status).toBe(200);
  });

  it('prefers the smallest available table and never seats a party at an inactive member', async () => {
    const large = await addTable('A1', 6);
    const small = await addTable('B1', 2);
    await upsertTableCombination({
      code: 'A1+B1', label: 'Joined', minCapacity: 5, maxCapacity: 8, seatingArea: 'any',
      isActive: true, memberTableIds: [large.id, small.id],
    });
    expect(await book(2)).toMatchObject({ assignedTableIds: [small.id] });
    expect(await book(2)).toMatchObject({ assignedTableIds: [large.id] });
    const third = await addTable('C1', 2);
    await upsertTableCombination({
      code: 'A1+C1', label: 'Other', minCapacity: 5, maxCapacity: 8, seatingArea: 'any',
      isActive: true, memberTableIds: [large.id, third.id],
    });
    expect((await save({ ...third, isActive: false })).status).toBe(200);
    expect(await book(2, '18:00')).toMatchObject({ assignedTableIds: [small.id] });
    await expect(async () => await book(7, '18:00')).rejects.toThrow(/slot/i);
  });

  it('uses the joined capacity for parties seated across multiple physical tables', async () => {
    const { a, combo } = await addJoinedTables();
    const group = await book(7);
    expect((await save({ ...a, maxCapacity: 3 })).status).toBe(200);
    const tooSmall = await save({ ...a, maxCapacity: 2 });
    expect(tooSmall.status).toBe(409);
    expect((await tooSmall.json()).affected).toMatchObject([{ id: group.id }]);
    expect((await save({ ...combo, entity: 'combination', maxCapacity: 6 })).status).toBe(409);
    expect((await save({ ...combo, entity: 'combination', minCapacity: 8 })).status).toBe(409);
    expect(await listTableCombinations()).toEqual([combo]);
    getDb().exec('UPDATE booking_policies SET allow_instant_confirmation = 1');
    const atSix = async (guests: number) => (await getAvailability({ date, guests })).slots.find(slot => slot.time === '18:00');
    expect((await atSix(8))?.status).toBe('unavailable');
    expect((await atSix(7))?.status).toBe('available');
    await expect(async () => await book(8, '18:00')).rejects.toThrow(/slot/i);
    expect((await book(7, '18:00')).status).toBe('confirmed');
  });

  it('protects confirmed groups and held requests when removing a combination', async () => {
    const { a, b, combo } = await addJoinedTables();
    const group = await book(7);
    getDb().exec('UPDATE booking_policies SET pending_consumes_inventory = 1');
    const hold = await book(6, '18:00', false);

    const blocked = await remove(combo.id, 'combination');
    expect(blocked.status).toBe(409);
    expect(await blocked.json()).toMatchObject({
      code: 'affected_bookings', affected: [{ id: group.id }, { id: hold.id }],
    });
    expect(await listTableCombinations()).toEqual([combo]);

    // Another approved layout covers only the smaller group on the same tables.
    const alternative = await upsertTableCombination({
      code: 'T2+T1', label: 'Small group', minCapacity: 5, maxCapacity: 6, seatingArea: 'any',
      isActive: true, memberTableIds: [b.id, a.id],
    });
    const partial = await remove(combo.id, 'combination');
    expect(partial.status).toBe(409);
    expect(await partial.json()).toMatchObject({ affected: [{ id: group.id }] });
    await transitionReservationStatus({
      reservationId: group.id, actorRole: 'staff', actorUserId: 'operator', targetStatus: 'cancelled',
    });
    expect((await remove(combo.id, 'combination')).status).toBe(200);
    expect(await listTableCombinations()).toEqual([alternative]);
  });

  it('keeps the table and its allocation history after cancellation', async () => {
    const table = await addTable('T1', 4);
    const reservation = await book(3);
    await transitionReservationStatus({
      reservationId: reservation.id, actorRole: 'staff', actorUserId: 'operator', targetStatus: 'cancelled',
    });
    expect((await remove(table.id)).status).toBe(409);
    expect(await listDiningTables()).toEqual([table]);
    expect(getDb().prepare('SELECT status FROM reservation_allocations WHERE table_id = ?').get(table.id))
      .toMatchObject({ status: 'released' });
  });

  it('keeps per-table blocks linked to the physical table', async () => {
    const table = await addTable('T1', 4);
    const response = await save({
      entity: 'exception', exceptionDate: date, kind: 'closed', tableId: table.id, reason: 'Repairs',
    });
    expect(response.status).toBe(201);
    expect((await remove(table.id)).status).toBe(409);
    expect((await remove((await response.json()).exception.id, 'exception')).status).toBe(200);
    expect((await remove(table.id)).status).toBe(200);
  });

  it('does not silently break a combination or delete the wrong resource type', async () => {
    const { a, b, combo } = await addJoinedTables();
    expect((await remove(a.id)).status).toBe(409);
    expect(await listTableCombinations()).toEqual([combo]);
    expect((await remove(combo.id, 'combination')).status).toBe(200);
    expect((await remove(a.id, 'other')).status).toBe(400);
    expect((await remove(a.id)).status).toBe(200);
    expect((await remove(a.id)).status).toBe(404);
    expect(await listDiningTables()).toEqual([b]);
  });
});
