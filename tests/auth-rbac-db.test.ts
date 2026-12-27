import { addDaysKolkata, getTodayKolkataDateString } from '@/lib/date-time';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeDbForTests, getSqliteDb as getDb } from '@/lib/db';
import { openDatabase, runMigrations } from '../db/migrate.mjs';
import { bootstrapDatabase } from '../db/seed.mjs';
import { hashPassword, verifyPassword } from '@/lib/auth/crypto';
import { canAccessReservation, hasPermission } from '@/lib/auth/permissions';
import { safeNextPath } from '@/lib/auth/redirect';
import { checkRateLimit } from '@/lib/auth/rate-limit';
import {
  createSessionRecord,
  resolveSessionByToken,
  revokeSessionByToken,
} from '@/lib/auth/session';
import {
  adminUpdateUserAccess,
  changeOwnPassword,
  consumePasswordResetToken,
  createPasswordResetToken,
  findAuthUserByEmail,
  registerCustomerAccount,
} from '@/lib/repositories/users';
import { transitionReservationStatus } from '@/lib/booking/service';
import {
  cancelReservationForUser,
  createReservationRecord,
  listAllReservations,
  listReservationsForUser,
} from '@/lib/repositories/reservations';
import {
  createFaq,
  createGalleryPhoto,
  createMenuItem,
  deleteFaq,
  deleteGalleryPhoto,
  deleteMenuItem,
  getCafeSettings,
  listAllGalleryPhotos,
  listPublicGalleryPhotos,
  listFaqs,
  listPublicMenuItems,
  updateCafeSettings,
  updateMenuItem,
  validateCafeSettingsInput,
  validateMenuItemInput,
} from '@/lib/repositories/content';
import { listAuditLogs, recordAuditEvent } from '@/lib/audit';

let tmpDir: string;
let dbFile: string;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'perii-test-'));
  dbFile = path.join(tmpDir, 'test.sqlite');
  process.env.DATABASE_PATH = dbFile;
  closeDbForTests();
});

afterEach(() => {
  closeDbForTests();
  delete process.env.DATABASE_PATH;
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('Database migrations and idempotent seeding', () => {
  it('applies clean migrations and bootstraps baseline settings idempotently without sample data', () => {
    const { db } = openDatabase(dbFile);
    try {
      const firstRun = runMigrations(db);
      expect(firstRun).toEqual([
        '001_initial_schema.sql',
        '002_add_rate_limits_and_indexes.sql',
        '003_live_reservation_service.sql',
        '004_media_and_diary.sql',
      ]);
      bootstrapDatabase(db);
      const secondRun = runMigrations(db);
      expect(secondRun).toEqual([]);
      bootstrapDatabase(db);

      const menuCount = db.prepare('SELECT COUNT(*) AS c FROM menu_items').get() as { c: number };
      const galleryCount = db.prepare('SELECT COUNT(*) AS c FROM gallery_photos').get() as { c: number };
      const faqCount = db.prepare('SELECT COUNT(*) AS c FROM faqs').get() as { c: number };
      const hoursCount = db.prepare('SELECT COUNT(*) AS c FROM service_hours').get() as { c: number };
      const policyCount = db.prepare('SELECT COUNT(*) AS c FROM booking_policies').get() as { c: number };
      expect(menuCount.c).toBe(0);
      expect(galleryCount.c).toBe(0);
      expect(faqCount.c).toBe(0);
      expect(hoursCount.c).toBe(7);
      expect(policyCount.c).toBe(1);
    } finally {
      db.close();
    }
  });

  it('upgrades from v001 through v004 while preserving pre-existing users and reservations', () => {
    const { db } = openDatabase(dbFile);
    expect(runMigrations(db, { maxVersion: 1 })).toEqual(['001_initial_schema.sql']);

    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO users (id, email, name, phone_e164, password_hash, role, is_active, session_version, created_at, updated_at)
      VALUES ('u-old', 'legacy@example.test', 'Legacy Guest', '+919876543210', ?, 'customer', 1, 1, ?, ?)
    `).run(hashPassword('OldPass123!'), now, now);

    db.prepare(`
      INSERT INTO reservations (
        id, reference_code, user_id, kind, name, phone_e164,
        reservation_date, arrival_time, arrival_time_label, guests,
        occasion, seating, status, created_at, updated_at
      ) VALUES ('r-old', 'PCT-LEGACY-01', 'u-old', 'reservation', 'Legacy Guest', '+919876543210', '2026-12-25', '19:00', '7:00 PM', 4, 'Birthday', 'No Preference', 'confirmed', ?, ?)
    `).run(now, now);

    expect(runMigrations(db)).toEqual([
      '002_add_rate_limits_and_indexes.sql',
      '003_live_reservation_service.sql',
      '004_media_and_diary.sql',
    ]);

    const preservedUser = db.prepare('SELECT email, role FROM users WHERE id = ?').get('u-old') as { email: string; role: string };
    const preservedRes = db.prepare('SELECT reference_code, status, source_channel FROM reservations WHERE id = ?').get('r-old') as { reference_code: string; status: string; source_channel: string };
    expect(preservedUser).toEqual({ email: 'legacy@example.test', role: 'customer' });
    expect(preservedRes).toEqual({
      reference_code: 'PCT-LEGACY-01',
      status: 'confirmed',
      source_channel: 'legacy_unknown',
    });
    db.close();
  });
});

describe('Auth crypto, redirects, permissions, and session lifecycle', () => {
  it('hashes and verifies passwords with per-user salt via scrypt', () => {
    const h1 = hashPassword('StrongPass!23');
    const h2 = hashPassword('StrongPass!23');
    expect(h1).not.toBe(h2);
    expect(verifyPassword('StrongPass!23', h1)).toBe(true);
    expect(verifyPassword('WrongPass!23', h1)).toBe(false);
    expect(verifyPassword('StrongPass!23', 'invalid-format')).toBe(false);
  });

  it('blocks open redirects and auth-page loops', () => {
    expect(safeNextPath('/account')).toBe('/account');
    expect(safeNextPath('/reservation?occasion=birthday')).toBe('/reservation?occasion=birthday');
    expect(safeNextPath('https://evil.test/phish')).toBe('/account');
    expect(safeNextPath('//evil.test/phish')).toBe('/account');
    expect(safeNextPath('/\\evil.test')).toBe('/account');
    expect(safeNextPath('/login')).toBe('/account');
  });

  it('enforces permission matrix strictly for guest, customer, staff, and admin', () => {
    expect(hasPermission('guest', 'public_content:read')).toBe(true);
    expect(hasPermission('guest', 'reservation:create')).toBe(true);
    expect(hasPermission('guest', 'reservation:read_own')).toBe(false);
    expect(hasPermission('guest', 'admin:access')).toBe(false);

    expect(hasPermission('customer', 'reservation:read_own')).toBe(true);
    expect(hasPermission('customer', 'reservation:cancel_own')).toBe(true);
    expect(hasPermission('customer', 'reservation:reschedule_own')).toBe(true);
    expect(hasPermission('customer', 'menu:manage')).toBe(false);
    expect(hasPermission('customer', 'users:manage')).toBe(false);

    expect(hasPermission('staff', 'admin:access')).toBe(true);
    expect(hasPermission('staff', 'reservation:manage_all')).toBe(true);
    expect(hasPermission('staff', 'tables:manage')).toBe(true);
    expect(hasPermission('staff', 'schedule:manage')).toBe(true);
    expect(hasPermission('staff', 'users:manage')).toBe(false);
    expect(hasPermission('staff', 'settings:manage')).toBe(false);
    expect(hasPermission('staff', 'audit:read')).toBe(false);

    expect(hasPermission('admin', 'admin:access')).toBe(true);
    expect(hasPermission('admin', 'menu:manage')).toBe(true);
    expect(hasPermission('admin', 'users:manage')).toBe(true);
    expect(hasPermission('admin', 'audit:read')).toBe(true);
  });

  it('handles duplicate registration, expiry, logout, password reset, and immediate revocation', async () => {
    const reg = await registerCustomerAccount({
      name: 'Riya Test',
      email: 'riya@example.test',
      phoneE164: '+919876543210',
      password: 'CustomerPass!1',
    });
    expect(reg.ok).toBe(true);
    if (!reg.ok) return;
    expect(reg.user.role).toBe('customer');

    const dup = await registerCustomerAccount({
      name: 'Duplicate',
      email: 'RIYA@example.test',
      phoneE164: null,
      password: 'CustomerPass!2',
    });
    expect(dup.ok).toBe(false);

    const created = await createSessionRecord(reg.user.id, reg.sessionVersion, 1000);
    expect((await resolveSessionByToken(created.token, 2000))?.user.email).toBe('riya@example.test');
    // Expired session resolves null and self-cleans
    expect(await resolveSessionByToken(created.token, Date.parse(created.expiresAt) + 1)).toBeNull();

    // Logout revokes token
    const sess2 = await createSessionRecord(reg.user.id, reg.sessionVersion);
    expect(await revokeSessionByToken(sess2.token)).toBe(true);
    expect(await resolveSessionByToken(sess2.token)).toBeNull();

    // Password reset revokes all active sessions and prevents reuse
    const sess3 = await createSessionRecord(reg.user.id, reg.sessionVersion);
    const resetIssued = await createPasswordResetToken('riya@example.test');
    expect(resetIssued).not.toBeNull();
    const consumed = await consumePasswordResetToken(resetIssued!.token, 'BrandNewPass!9');
    expect(consumed.ok).toBe(true);
    expect(await resolveSessionByToken(sess3.token)).toBeNull();
    expect((await consumePasswordResetToken(resetIssued!.token, 'ReuseAttempt!9')).ok).toBe(false);

    const updatedAuth = await findAuthUserByEmail('riya@example.test');
    expect(updatedAuth && verifyPassword('BrandNewPass!9', updatedAuth.passwordHash)).toBe(true);

    // Change password verifies current password and increments session_version
    expect((await changeOwnPassword(reg.user.id, 'WrongOldPass', 'AnotherPass!5')).ok).toBe(false);
    const changed = await changeOwnPassword(reg.user.id, 'BrandNewPass!9', 'AnotherPass!5');
    expect(changed.ok).toBe(true);
  });

  it('prevents last-admin lockout and immediately revokes sessions on role change or disable', async () => {
    const db = getDb();
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO users (id, email, name, phone_e164, password_hash, role, is_active, session_version, created_at, updated_at)
      VALUES ('admin-1', 'admin1@example.test', 'Admin One', NULL, ?, 'admin', 1, 1, ?, ?)
    `).run(hashPassword('AdminPass!123'), now, now);
    db.prepare(`
      INSERT INTO users (id, email, name, phone_e164, password_hash, role, is_active, session_version, created_at, updated_at)
      VALUES ('admin-2', 'admin2@example.test', 'Admin Two', NULL, ?, 'admin', 1, 1, ?, ?)
    `).run(hashPassword('AdminPass!456'), now, now);

    const selfLock = await adminUpdateUserAccess('admin-1', 'admin-1', { role: 'customer' });
    expect(selfLock).toEqual({ ok: false, code: 'self_lockout' });

    const admin2Session = await createSessionRecord('admin-2', 1);
    const demoted = await adminUpdateUserAccess('admin-2', 'admin-1', { role: 'customer' });
    expect(demoted.ok).toBe(true);
    if (demoted.ok) expect(demoted.revokedSessions).toBe(true);
    expect(await resolveSessionByToken(admin2Session.token)).toBeNull();
  });

  it('enforces SQLite rate limits accurately', async () => {
    const a = await checkRateLimit({ key: 'rl-test', limit: 2, windowMs: 60_000, nowMs: 1000 });
    const b = await checkRateLimit({ key: 'rl-test', limit: 2, windowMs: 60_000, nowMs: 1500 });
    const c = await checkRateLimit({ key: 'rl-test', limit: 2, windowMs: 60_000, nowMs: 2000 });
    expect(a.allowed).toBe(true);
    expect(b.allowed).toBe(true);
    expect(c.allowed).toBe(false);
    const d = await checkRateLimit({ key: 'rl-test', limit: 2, windowMs: 60_000, nowMs: 62_000 });
    expect(d.allowed).toBe(true);
  });
});

describe('Reservation ownership and admin CRUD persistence', () => {
  it('isolates customer reservations strictly and blocks cross-customer cancel', async () => {
    const custA = await registerCustomerAccount({
      name: 'Alice',
      email: 'alice@example.test',
      phoneE164: '+919876543211',
      password: 'Password!11',
    });
    const custB = await registerCustomerAccount({
      name: 'Bob',
      email: 'bob@example.test',
      phoneE164: '+919876543212',
      password: 'Password!22',
    });
    if (!custA.ok || !custB.ok) throw new Error('Seed customers failed');

    const resA = await createReservationRecord({
      userId: custA.user.id,
      kind: 'reservation',
      name: 'Alice',
      phoneE164: '+919876543211',
      reservationDate: addDaysKolkata(getTodayKolkataDateString(), 2),
      arrivalTime: '19:00',
      arrivalTimeLabel: '7:00 PM',
      guests: 2,
      occasion: 'Coffee Date',
      seating: 'No Preference',
    });
    await createReservationRecord({
      userId: null,
      kind: 'celebration',
      name: 'Guest Group',
      phoneE164: '+919876543213',
      reservationDate: addDaysKolkata(getTodayKolkataDateString(), 3),
      arrivalTime: '20:00',
      arrivalTimeLabel: '8:00 PM',
      guests: 10,
      occasion: 'Birthday',
      seating: 'No Preference',
    });

    expect(await listReservationsForUser(custA.user.id)).toHaveLength(1);
    expect(await listReservationsForUser(custB.user.id)).toHaveLength(0);
    expect(canAccessReservation({ id: custB.user.id, role: 'customer' }, resA.userId)).toBe(false);
    expect(canAccessReservation({ id: 'any-admin', role: 'admin' }, resA.userId)).toBe(true);

    const deniedCancel = await cancelReservationForUser(resA.id, custB.user.id);
    expect(deniedCancel).toEqual({ ok: false, reason: 'not_found' });

    const allowedCancel = await cancelReservationForUser(resA.id, custA.user.id);
    expect(allowedCancel.ok).toBe(true);

    // Cancelled bookings cannot be revived to confirmed by staff
    await expect(async () =>
      await transitionReservationStatus({
        reservationId: resA.id,
        targetStatus: 'confirmed',
        actorUserId: null,
        actorRole: 'admin',
      }),
    ).rejects.toThrow(/Cannot move a cancelled/);

    // Note update on cancelled booking works without changing status
    const noteUpdated = await transitionReservationStatus({
      reservationId: resA.id,
      targetStatus: 'cancelled',
      adminNote: 'Cancelled per guest request',
      internalNote: 'Operator logged reason',
      actorUserId: null,
      actorRole: 'admin',
    });
    expect(noteUpdated.adminNote).toBe('Cancelled per guest request');
    expect(noteUpdated.internalNote).toBe('Operator logged reason');
    expect(await listAllReservations()).toHaveLength(2);
  });

  it('persists menu, gallery, FAQ, settings, and audit log operations with validation', async () => {
    expect(
      (await validateMenuItemInput({
        name: 'Bad Img',
        category: 'Coffee',
        description: 'Attempting external unsafe image URL',
        priceINR: 100,
        diet: 'veg',
        image: 'https://evil.example/tracker.png',
        alt: 'Unsafe image',
      })).ok,
    ).toBe(false);

    const createdMenu = await createMenuItem({
      name: 'Masala Cold Brew',
      category: 'Cold Beverages',
      description: 'Slow-steeped coffee spiced with warm cinnamon and ice.',
      priceINR: 160,
      diet: 'veg',
      image: '/images/menu-iced-coffee.webp',
      alt: 'Illustrative glass of cold brew over ice',
      featuredOnHome: true,
      approved: true,
      isAvailable: true,
      sortOrder: 100,
    });
    expect((await listPublicMenuItems()).some((i) => i.id === createdMenu.id)).toBe(true);

    await updateMenuItem(createdMenu.id, { ...createdMenu, priceINR: 175 });
    expect(await deleteMenuItem(createdMenu.id)).toBe(true);

    const photo = await createGalleryPhoto({
      src: '/api/media/asset-menu-pasta',
      assetId: 'asset-menu-pasta',
      alt: 'Illustrative pasta plate',
      caption: 'Test gallery pasta',
      category: 'Food',
      width: 1200,
      height: 900,
      aspectClass: 'aspect-[4/3]',
      sourceStatus: 'owner-approved',
      featuredOnHome: false,
      sortOrder: 100,
    });
    expect((await listAllGalleryPhotos()).some((p) => p.id === photo.id)).toBe(true);
    expect(await listPublicGalleryPhotos()).toHaveLength(0);
    getDb().exec("UPDATE media_assets SET approval_status='approved' WHERE id='asset-menu-pasta'");
    expect((await listPublicGalleryPhotos())[0]).toMatchObject({ width: 1200, height: 896 });
    getDb().exec("UPDATE media_assets SET approval_status='draft' WHERE id='asset-menu-pasta'");
    expect(await listPublicGalleryPhotos()).toHaveLength(0);
    expect(await deleteGalleryPhoto(photo.id)).toBe(true);

    const faq = await createFaq({
      question: 'Do you accept walk-ins?',
      answer: 'Yes, walk-ins are welcome daily.',
      sortOrder: 90,
      isPublished: true,
    });
    expect((await listFaqs(true)).some((f) => f.id === faq.id)).toBe(true);
    expect(await deleteFaq(faq.id)).toBe(true);

    const currentSettings = await getCafeSettings();
    const invalidSettings = validateCafeSettingsInput({
      ...currentSettings,
      lastArrival: '23:30',
    });
    expect(invalidSettings.ok).toBe(false);

    const updatedSettings = await updateCafeSettings({
      ...currentSettings,
      hoursDisplay: 'Daily, 10:00 AM – 11:00 PM',
    });
    expect(updatedSettings.hoursDisplay).toBe('Daily, 10:00 AM – 11:00 PM');

    await recordAuditEvent({
      actorUserId: null,
      actorEmail: 'admin@example.test',
      action: 'test.event',
      entityType: 'menu_item',
      summary: 'Verified audit persistence',
    });
    expect((await listAuditLogs(5)).some((e) => e.action === 'test.event')).toBe(true);
  });
});
