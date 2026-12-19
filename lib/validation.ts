import {
  generateArrivalTimeSlots,
  isPastKolkataDate,
  isValidDateFormat,
} from '@/lib/date-time';

export const OCCASION_OPTIONS = [
  { slug: 'casual-visit', label: 'Casual Visit' },
  { slug: 'coffee-date', label: 'Coffee Date' },
  { slug: 'birthday', label: 'Birthday' },
  { slug: 'anniversary', label: 'Anniversary' },
  { slug: 'friends-get-together', label: 'Friends Get-together' },
  { slug: 'kitty-party', label: 'Kitty Party' },
  { slug: 'other', label: 'Other' },
] as const;

export type OccasionLabel = (typeof OCCASION_OPTIONS)[number]['label'];
export type OccasionSlug = (typeof OCCASION_OPTIONS)[number]['slug'];

export const SEATING_OPTIONS = [
  'No Preference',
  'Open-air Seating, Subject to Availability',
] as const;

export type SeatingOption = (typeof SEATING_OPTIONS)[number];

/**
 * Validates `?occasion=` query parameter against supported occasions.
 * Never accepts arbitrary text or PII from URLs.
 */
export function resolveOccasionFromParam(
  rawParam: string | string[] | null | undefined,
): OccasionLabel {
  if (typeof rawParam !== 'string') return 'Casual Visit';
  const normalized = rawParam.trim().toLowerCase();
  const match = OCCASION_OPTIONS.find(
    (opt) => opt.slug === normalized || opt.label.toLowerCase() === normalized,
  );
  return match ? match.label : 'Casual Visit';
}

export function normalizeIndianPhone(rawDigits: string): string | null {
  const digits = rawDigits.replace(/\D/g, '');
  let local10 = digits;
  if (digits.length === 12 && digits.startsWith('91')) {
    local10 = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    local10 = digits.slice(1);
  }
  if (!/^[6-9]\d{9}$/.test(local10)) {
    return null;
  }
  return `+91${local10}`;
}

export function parseGuestCount(raw: string | number): number | null {
  if (typeof raw === 'number') {
    return Number.isSafeInteger(raw) && raw >= 1 && raw <= 100 ? raw : null;
  }
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isSafeInteger(parsed) && parsed >= 1 && parsed <= 100
    ? parsed
    : null;
}

export interface ReservationFormInput {
  name: string;
  phoneDigits: string;
  date: string;
  time: string;
  guests: number | string;
  occasion?: string;
  seating?: string;
  notes?: string;
}

export interface ValidationErrors {
  name?: string;
  phoneDigits?: string;
  date?: string;
  time?: string;
  guests?: string;
}

export interface ValidatedReservation {
  name: string;
  phoneE164: string;
  date: string;
  time: string;
  timeLabel: string;
  guests: number;
  occasion: string;
  seating: string;
  notes: string;
}

export function validateReservationInput(
  input: ReservationFormInput,
  now: Date = new Date(),
  schedule?: { opens?: string; lastArrival?: string; intervalMinutes?: number },
): { valid: true; data: ValidatedReservation } | { valid: false; errors: ValidationErrors } {
  const errors: ValidationErrors = {};

  const trimmedName = input.name.trim();
  if (trimmedName.length < 2) {
    errors.name = 'Please enter your full name (at least 2 characters).';
  }

  const phoneE164 = normalizeIndianPhone(input.phoneDigits);
  if (!phoneE164) {
    errors.phoneDigits =
      'Enter a valid 10-digit Indian mobile number starting with 6–9.';
  }

  if (!isValidDateFormat(input.date) || isPastKolkataDate(input.date, now)) {
    errors.date = 'Please select today or an upcoming date.';
  }

  const slots = isValidDateFormat(input.date)
    ? generateArrivalTimeSlots({
        selectedDateStr: input.date,
        opens: schedule?.opens,
        lastArrival: schedule?.lastArrival,
        intervalMinutes: schedule?.intervalMinutes,
        now,
      })
    : [];
  const selectedSlot = slots.find((s) => s.value === input.time && !s.disabled);
  if (!selectedSlot) {
    errors.time = 'Please choose an upcoming arrival time within cafe hours.';
  }

  const parsedGuests = parseGuestCount(input.guests);
  if (parsedGuests === null) {
    errors.guests = 'Enter a whole number of guests (1 to 100).';
  }

  if (Object.keys(errors).length > 0 || !phoneE164 || !selectedSlot || parsedGuests === null) {
    return { valid: false, errors };
  }

  const occasion = OCCASION_OPTIONS.some((o) => o.label === input.occasion)
    ? (input.occasion as string)
    : 'Casual Visit';

  const seating = SEATING_OPTIONS.includes(input.seating as SeatingOption)
    ? (input.seating as string)
    : 'No Preference';

  return {
    valid: true,
    data: {
      name: trimmedName,
      phoneE164,
      date: input.date,
      time: selectedSlot.value,
      timeLabel: selectedSlot.label,
      guests: parsedGuests,
      occasion,
      seating,
      notes: input.notes?.trim() ?? '',
    },
  };
}
