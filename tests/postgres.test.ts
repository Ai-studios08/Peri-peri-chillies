import { randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { Client } from 'pg';
import { NextRequest } from 'next/server';
import sharp from 'cafe-image-engine';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { GET as media } from '@/app/api/media/[id]/route';
import { closePostgresForTests, getDb, runInTransaction } from '@/lib/db';
import { createSessionRecord, resolveSessionByToken } from '@/lib/auth/session';
import { checkRateLimit } from '@/lib/auth/rate-limit';
import { getCafeSettings, updateCafeSettings } from '@/lib/repositories/content';
import { listUserPage, registerCustomerAccount } from '@/lib/repositories/users';
import { getActiveBookingPolicy, upsertDiningTable, createBookingPolicyVersion } from '@/lib/booking/inventory';
import { createReservationAtomically, getAvailability, BookingError } from '@/lib/booking/service';
import { ingestMediaUpload, listMediaAssets, updateMediaAssetApproval } from '@/lib/media/storage';
import { listOutboxItems } from '@/lib/notifications/outbox';
import { addDaysKolkata, getTodayKolkataDateString } from '@/lib/date-time';

const url = process.env.CAFE_TEST_POSTGRES;
const endpoint = process.env.CAFE_TEST_S3;
const testDb = 'pc_test_' + randomUUID().replaceAll('-', '');
const owner = new Client({ connectionString: url });
let created = false;

describe.skipIf(!url)('PostgreSQL migration and storage integration', () => {
  beforeAll(async () => {
    const local = new URL(url!);
    if (local.hostname !== '127.0.0.1') throw new Error('Only disposable loopback databases are supported');
    await owner.connect();
    await owner.query('CREATE DATABASE ' + testDb);
    created = true;
    local.pathname = '/' + testDb;
    vi.stubEnv('DATABASE_URL', local.href);
    const client = new Client({ connectionString: local.href });
    await client.connect();
    try {
      for (const file of readdirSync('migrations').filter(file => file.endsWith('.sql')).sort()) {
        await client.query('BEGIN');
        await client.query(readFileSync('migrations/' + file, 'utf8'));
        await client.query('COMMIT');
      }
    } finally { await client.end(); }
    await getDb().prepare(`INSERT INTO users
      (id,email,name,password_hash,role,created_at,updated_at)
      VALUES ('operator','operator@example.test','Operator','unused','admin',?,?)`)
      .run(new Date().toISOString(), new Date().toISOString());
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    if (created) {
      await closePostgresForTests();
      await owner.query('DROP DATABASE ' + testDb);
    }
    await owner.end();
  });

  it('serializes signups, resolves sessions and enforces rate limits', async () => {
    const input = { name: 'Customer', email: 'one@example.test', password: randomUUID(), phoneE164: null };
    const results = await Promise.all([registerCustomerAccount(input), registerCustomerAccount(input)]);
    expect(results.filter(r => r.ok)).toHaveLength(1);
    const { items } = await listUserPage(1, 'ONE@');
    expect(items).toHaveLength(1);
    const session = await createSessionRecord(items[0].id, 1);
    expect((await resolveSessionByToken(session.token))?.user.email).toBe(input.email);
    const opts = { key: 'test', limit: 1, windowMs: 60000 };
    expect((await checkRateLimit(opts)).allowed).toBe(true);
    expect((await checkRateLimit(opts)).allowed).toBe(false);
  });

  it('rolls back nested saves and prevents two simultaneous confirmations', async () => {
    const defaults = await getCafeSettings();
    expect(defaults.inventoryEnabled).toBe(false);
    await expect(runInTransaction(async () => {
      await updateCafeSettings({ ...defaults, inventoryEnabled: true });
      throw new Error('rollback');
    })).rejects.toThrow('rollback');
    expect((await getCafeSettings()).inventoryEnabled).toBe(false);
    await updateCafeSettings({ ...defaults, inventoryEnabled: true });
    const table = await upsertDiningTable({ code: 'T1', label: 'Only table', minCapacity: 1,
      maxCapacity: 4, seatingArea: 'open-air', isActive: true });
    await createBookingPolicyVersion({ ...await getActiveBookingPolicy(), allowInstantConfirmation: true }, 'operator');
    const request = { userId: null, actorRole: 'guest', kind: 'reservation', sourceChannel: 'online',
      name: 'Test guest', phoneE164: '+919000000001', email: 'test@example.test',
      date: addDaysKolkata(getTodayKolkataDateString(), 2), time: '18:00', guests: 4,
      occasion: 'Dinner', seating: 'No Preference' } as const;
    expect((await getAvailability(request)).instantConfirmationAvailable).toBe(true);
    const responses = await Promise.allSettled([createReservationAtomically(request),
      createReservationAtomically({ ...request, name: 'Another guest' })]);
    const confirmed = responses.filter(r => r.status === 'fulfilled' && r.value.reservation.status === 'confirmed');
    expect(confirmed).toHaveLength(1);
    expect(responses.filter(r => r.status === 'rejected')).toHaveLength(1);
    for (const response of responses) if (response.status === 'rejected') expect(response.reason).toBeInstanceOf(BookingError);
    expect((await listOutboxItems()).length).toBeGreaterThan(0);
    await expect(upsertDiningTable({ ...table, maxCapacity: 2 })).rejects.toMatchObject({ affected: [{ guests: 4 }] });
  });

  it.skipIf(!endpoint)('keeps S3 uploads private until approved and serves WebP and AVIF', async () => {
    if (new URL(endpoint!).hostname !== '127.0.0.1') throw new Error('Use a local S3 emulator');
    vi.stubEnv('AWS_ENDPOINT_URL_S3', endpoint);
    vi.stubEnv('BUCKET_NAME', 'local-cafe-test');
    vi.stubEnv('BUCKET_REGION', 'ap-south-1');
    vi.stubEnv('AWS_ACCESS_KEY_ID', 'S3RVER');
    vi.stubEnv('AWS_SECRET_ACCESS_KEY', 'S3RVER');
    const bytes = await sharp({ create: { width: 64, height: 32, channels: 3, background: 'red' } }).png().toBuffer();
    const result = await ingestMediaUpload({ bytes, filename: 'red.png', mimeType: 'image/png',
      altText: 'Test rectangle', sourceCredit: 'Test', actorUserId: 'operator' });
    if (!result.ok) throw new Error(result.error);
    const id = result.asset.id;
    const read = (format: string) => media(new NextRequest('http://localhost/api/media/' + id + '?f=' + format),
      { params: Promise.resolve({ id }) });
    expect((await read('webp')).status).toBe(404);
    expect(await listMediaAssets()).toHaveLength(1);
    await updateMediaAssetApproval(id, { approvalStatus: 'approved', actorUserId: 'operator' });
    for (const format of ['webp', 'avif']) {
      const response = await read(format);
      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toBe('image/' + format);
      expect((await sharp(Buffer.from(await response.arrayBuffer())).metadata()).width).toBe(64);
    }
    await updateMediaAssetApproval(id, { approvalStatus: 'draft', actorUserId: 'operator' });
    expect((await read('webp')).status).toBe(404);
  });
});
