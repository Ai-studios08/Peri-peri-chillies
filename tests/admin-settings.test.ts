import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PATCH as editContent } from '@/app/api/admin/content/route';
import { PATCH as editSchedule } from '@/app/api/admin/policies/route';
import { PATCH as editSettings, PUT as saveAll } from '@/app/api/admin/settings/route';
import { listAuditLogs } from '@/lib/audit';
import { createSessionRecord, SESSION_COOKIE_NAME } from '@/lib/auth/session';
import { getActiveBookingPolicy, listServiceHours } from '@/lib/booking/inventory';
import { getCafeSettings, getSiteContent } from '@/lib/repositories/content';
import { closeDbForTests, getSqliteDb as getDb } from '@/lib/db';
import { bootstrapDatabase } from '../db/seed.mjs';

describe('Admin settings and policy saves', () => {
  let dir: string;
  let cookie: string;

  beforeEach(async () => {
    dir = mkdtempSync(join(tmpdir(), 'pc-settings-'));
    vi.stubEnv('DATABASE_PATH', join(dir, 'settings.sqlite'));
    const db = getDb();
    bootstrapDatabase(db);
    db.exec(`
      INSERT INTO users (id, email, name, password_hash, role, is_active, session_version, created_at, updated_at)
      VALUES ('editor', 'editor@example.test', 'Editor', 'unused', 'admin', 1, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
    `);
    cookie = `${SESSION_COOKIE_NAME}=${(await createSessionRecord('editor', 1)).token}`;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    closeDbForTests();
    vi.unstubAllEnvs();
    rmSync(dir, { recursive: true, force: true });
  });

  function request(data: object, method = 'PATCH') {
    return new NextRequest('http://localhost/api/admin/settings', {
      method, headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify(data),
    });
  }

  async function state() {
    return {
      settings: await getCafeSettings(), policy: await getActiveBookingPolicy(),
      serviceHours: await listServiceHours(), content: await getSiteContent(),
    };
  }

  async function form() {
    const data = await state();
    data.settings.hoursDisplay = 'Updated hours';
    data.policy.slotIntervalMin = 15;
    data.serviceHours[0].opensLocal = '08:45';
    data.content.hero_headline = 'New heading';
    return data;
  }

  it('leaves hours and audit history unchanged if any policy or weekday is invalid', async () => {
    const before = await state();
    const serviceHours = (await form()).serviceHours;
    for (const policy of [
      { diningDurationMin: 5 }, { minNoticeMin: -1 }, { cancellationCutoffMin: 2881 },
      { minPartySize: 21 }, { maxOnlinePartySize: 1.5 }, { enforceBufferInClosing: 'false' },
      { turnoverBufferMin: null }, { advanceHorizonDays: 'oops' }, [], null,
    ]) {
      expect((await editSchedule(request({ serviceHours, policy }))).status).toBe(400);
    }
    const day = serviceHours[0];
    for (const hours of [[day, day], [{ ...day, isOpen: 'false' }], [day, null], [{ ...day, closesLocal: '07:00' }]]) {
      expect((await editSchedule(request({ serviceHours: hours, policy: { slotIntervalMin: 15 } }))).status).toBe(400);
    }
    expect(await state()).toEqual(before);
    expect(await listAuditLogs()).toEqual([]);
  });

  it('preserves omitted flags on partial edits, accepts explicit false and avoids duplicate versions', async () => {
    const flags = {
      allowInstantConfirmation: true, allowCelebrationInstant: true,
      enforceBufferInClosing: true, pendingConsumesInventory: true,
    };
    const patch = (policy: object) => editSchedule(request({ policy }));
    expect((await patch(flags)).status).toBe(200);
    expect((await patch({ slotIntervalMin: 15 })).status).toBe(200);
    const current = await getActiveBookingPolicy();
    expect(current).toMatchObject({ ...flags, slotIntervalMin: 15 });
    await patch({ slotIntervalMin: 15 });
    expect(await getActiveBookingPolicy()).toEqual(current);
    await patch({ allowInstantConfirmation: false });
    expect(await getActiveBookingPolicy()).toMatchObject({ ...flags, allowInstantConfirmation: false });
  });

  it('saves all four sections and returns the exact persisted values', async () => {
    const data = await form();
    const res = await saveAll(request(data, 'PUT'));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(await state());
    expect(await state()).toMatchObject({
      settings: { hoursDisplay: data.settings.hoursDisplay }, policy: { version: 2, slotIntervalMin: 15 },
      serviceHours: data.serviceHours, content: data.content,
    });
    expect((await listAuditLogs()).map(entry => entry.action).sort()).toEqual([
      'admin.content.update', 'admin.policies.update', 'admin.settings.update',
    ]);
  });

  it('rejects invalid copy or a malformed approval before applying any section', async () => {
    const before = await state();
    const data = await form();
    for (const invalid of [
      { content: { hero_body: '   ' } }, { settings: { publicLaunchApproved: 'false' } },
      { policy: { turnoverBufferMin: 150 } }, { serviceHours: null },
    ]) {
      expect((await saveAll(request({ ...data, ...invalid }, 'PUT'))).status).toBe(400);
    }
    expect(await state()).toEqual(before);
    expect(await listAuditLogs()).toEqual([]);
  });

  it('rolls back settings, hours, policy versions and audit logs on a late database failure', async () => {
    const before = await state();
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    getDb().exec(`CREATE TRIGGER fail_copy BEFORE UPDATE ON site_content
      BEGIN SELECT RAISE(ABORT, 'fixture write failure'); END;`);
    const res = await saveAll(request(await form(), 'PUT'));
    expect(res.status).toBe(500);
    expect(log).toHaveBeenCalledWith('admin.settings.save_failed', 'all');
    expect(await res.text()).not.toContain('fixture write failure');
    expect(await state()).toEqual(before);
    expect(await listAuditLogs()).toEqual([]);
  });

  it('retains the individual endpoints and does not reset omitted settings', async () => {
    expect((await editSettings(request({ menuApproved: true }))).status).toBe(200);
    const saved = await getCafeSettings();
    expect(saved.menuApproved).toBe(true);
    expect((await editSettings(request({ hoursDisplay: 'New hours' }))).status).toBe(200);
    expect(await getCafeSettings()).toMatchObject({ menuApproved: true, hoursDisplay: 'New hours' });
    expect((await editContent(request({ hero_body: 'New copy' }))).status).toBe(200);
    expect((await editContent(request({ hero_body: 'x'.repeat(401) }))).status).toBe(400);
    expect((await getSiteContent()).hero_body).toBe('New copy');
    const day = (await form()).serviceHours[0];
    expect((await editSchedule(request({ serviceHours: [day] }))).status).toBe(200);
    expect((await listServiceHours())[0]).toEqual(day);
    expect((await getActiveBookingPolicy()).version).toBe(1);
  });

  it('keeps the combined save restricted to authenticated admins', async () => {
    const before = await state();
    getDb().exec("UPDATE users SET role = 'staff' WHERE id = 'editor'");
    expect((await saveAll(request(await form(), 'PUT'))).status).toBe(403);
    cookie = '';
    expect((await saveAll(request(await form(), 'PUT'))).status).toBe(401);
    expect(await state()).toEqual(before);
  });
});
