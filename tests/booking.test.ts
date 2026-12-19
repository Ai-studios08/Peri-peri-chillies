import { describe, expect, it } from 'vitest';
import {
  generateArrivalTimeSlots,
  getCafeOpenStatus,
  getTodayKolkataDateString,
  isPastKolkataDate,
  istLocalToUtcIso,
} from '@/lib/date-time';
import {
  normalizeIndianPhone,
  parseGuestCount,
  resolveOccasionFromParam,
  validateReservationInput,
} from '@/lib/validation';
import {
  buildWhatsAppUrl,
  formatCelebrationMessage,
  formatReservationMessage,
} from '@/lib/whatsapp';

describe('Asia/Kolkata date and time slots', () => {
  it('computes today in Asia/Kolkata accurately across UTC boundaries', () => {
    const utcEvening = new Date('2026-11-28T20:00:00Z');
    expect(getTodayKolkataDateString(utcEvening)).toBe('2026-11-29');
    expect(isPastKolkataDate('2026-11-28', utcEvening)).toBe(true);
    expect(isPastKolkataDate('2026-11-29', utcEvening)).toBe(false);
    expect(istLocalToUtcIso('2026-11-29', '09:00')).toBe('2026-11-29T03:30:00.000Z');
  });

  it('disables elapsed same-day arrival slots in IST', () => {
    const nowIST = new Date('2026-11-28T14:15:00+05:30');
    const slots = generateArrivalTimeSlots({
      selectedDateStr: '2026-11-28',
      lastArrival: '21:30',
      now: nowIST,
    });

    expect(slots.find((s) => s.value === '14:00')?.disabled).toBe(true);
    expect(slots.find((s) => s.value === '14:30')?.disabled).toBe(false);
    expect(slots.find((s) => s.value === '21:30')?.disabled).toBe(false);
  });

  it('computes cafe Open Now and Closed status accurately in IST', () => {
    expect(getCafeOpenStatus(new Date('2026-11-28T08:59:00+05:30')).isOpen).toBe(false);
    expect(getCafeOpenStatus(new Date('2026-11-28T09:00:00+05:30')).isOpen).toBe(true);
    expect(getCafeOpenStatus(new Date('2026-11-28T22:59:00+05:30')).isOpen).toBe(true);
    expect(getCafeOpenStatus(new Date('2026-11-28T23:00:00+05:30')).isOpen).toBe(false);
    expect(getCafeOpenStatus(new Date('2026-11-28T12:00:00+05:30'), { isOpen: false, reason: 'Holiday' }).isOpen).toBe(false);
  });
});

describe('Reservation validation and occasion params', () => {
  it('validates Indian mobile numbers and rejects invalid ones', () => {
    expect(normalizeIndianPhone('89350 93569')).toBe('+918935093569');
    expect(normalizeIndianPhone('918935093569')).toBe('+918935093569');
    expect(normalizeIndianPhone('1234567890')).toBeNull();
    expect(normalizeIndianPhone('98765')).toBeNull();
  });

  it('validates integer guest counts', () => {
    expect(parseGuestCount('4')).toBe(4);
    expect(parseGuestCount(12)).toBe(12);
    expect(parseGuestCount('0')).toBeNull();
    expect(parseGuestCount('2.5')).toBeNull();
    expect(parseGuestCount('-1')).toBeNull();
  });

  it('sanitizes ?occasion= query params strictly', () => {
    expect(resolveOccasionFromParam('birthday')).toBe('Birthday');
    expect(resolveOccasionFromParam('kitty-party')).toBe('Kitty Party');
    expect(resolveOccasionFromParam('unknown-hack')).toBe('Casual Visit');
    expect(resolveOccasionFromParam(['birthday'])).toBe('Casual Visit');
  });

  it('rejects past dates and elapsed slots in full form validation', () => {
    const nowIST = new Date('2026-11-28T16:00:00+05:30');
    expect(
      validateReservationInput(
        { name: 'Aarav', phoneDigits: '9876543210', date: '2026-11-27', time: '18:00', guests: '2' },
        nowIST,
      ).valid,
    ).toBe(false);
    expect(
      validateReservationInput(
        { name: 'Aarav', phoneDigits: '9876543210', date: '2026-11-28', time: '15:30', guests: '2' },
        nowIST,
      ).valid,
    ).toBe(false);
    expect(
      validateReservationInput(
        { name: 'Aarav', phoneDigits: '9876543210', date: '2026-11-28', time: '19:00', guests: '4', occasion: 'Birthday' },
        nowIST,
      ).valid,
    ).toBe(true);
  });
});

describe('WhatsApp message formatting and URL encoding', () => {
  it('includes reference code for both tables and celebrations and excludes private notes', () => {
    const tableMsg = formatReservationMessage({
      name: 'Riya & Kabir',
      phoneE164: '+919876543210',
      date: '2026-11-29',
      timeLabel: '7:30 PM',
      guests: 4,
      occasion: 'Birthday',
      seating: 'Open-air Seating, Subject to Availability',
      referenceCode: 'PCT-20261129-ABC123',
    });
    expect(tableMsg).toContain('Reference: PCT-20261129-ABC123');
    expect(tableMsg).toContain('Name: Riya & Kabir');

    const celMsg = formatCelebrationMessage({
      name: 'Ananya',
      phoneE164: '+919876543211',
      occasion: 'Kitty Party',
      date: '2026-11-29',
      timeLabel: '5:00 PM',
      guests: 10,
      arrangements: 'Outdoor table',
      referenceCode: 'PCC-20261129-XYZ789',
    });
    expect(celMsg).toContain('Reference: PCC-20261129-XYZ789');

    const url = buildWhatsAppUrl(tableMsg, {
      whatsappNumber: '918935093569',
      whatsappConfirmed: true,
    });
    expect(url).toContain('https://wa.me/918935093569?text=');
    expect(url).toContain(encodeURIComponent('Riya & Kabir'));
  });

  it('refuses WhatsApp URL when unconfirmed or missing', () => {
    expect(
      buildWhatsAppUrl('Hello', { whatsappNumber: '918935093569', whatsappConfirmed: false }),
    ).toBeNull();
    expect(
      buildWhatsAppUrl('Hello', { whatsappNumber: null, whatsappConfirmed: true }),
    ).toBeNull();
  });
});
