import { businessConfig } from '@/config/business';

export interface TimeSlot {
  value: string; // HH:mm 24-hour
  label: string; // e.g., 9:00 AM
  disabled: boolean;
}

export interface CafeOpenStatus {
  isOpen: boolean;
  label: 'Open Now' | 'Closed';
  detail: string;
}

const IST_TZ = businessConfig.timezone;

/**
 * Extracts calendar components in Asia/Kolkata regardless of browser/server timezone.
 */
export function getKolkataParts(now: Date = new Date()): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  dateStr: string;
} {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes): number => {
    const found = parts.find((p) => p.type === type)?.value ?? '0';
    return Number.parseInt(found, 10);
  };

  const year = get('year');
  const month = get('month');
  const day = get('day');
  let hour = get('hour');
  if (hour === 24) hour = 0;
  const minute = get('minute');

  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    year,
    month,
    day,
    hour,
    minute,
    dateStr: `${year}-${pad(month)}-${pad(day)}`,
  };
}

export function getTodayKolkataDateString(now: Date = new Date()): string {
  return getKolkataParts(now).dateStr;
}

export function isValidDateFormat(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function isPastKolkataDate(dateStr: string, now: Date = new Date()): boolean {
  if (!isValidDateFormat(dateStr)) return true;
  return dateStr < getTodayKolkataDateString(now);
}

export function parseTimeToMinutes(hhmm: string): number {
  const match = /^(\d{2}):(\d{2})$/.exec(hhmm);
  if (!match) {
    throw new Error(`Invalid time string: ${hhmm}`);
  }
  const h = Number(match[1]);
  const m = Number(match[2]);
  return h * 60 + m;
}

export function formatMinutes12Hour(totalMinutes: number): string {
  const hour24 = Math.floor(totalMinutes / 60) % 24;
  const minute = totalMinutes % 60;
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(minute).padStart(2, '0')} ${period}`;
}

export function formatMinutes24Hour(totalMinutes: number): string {
  const hour24 = Math.floor(totalMinutes / 60) % 24;
  const minute = totalMinutes % 60;
  return `${String(hour24).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/**
 * Formats YYYY-MM-DD cleanly for WhatsApp message readability (e.g., Sat, 28 Nov 2026).
 */
export function formatDateForDisplay(dateStr: string): string {
  if (!isValidDateFormat(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const utcDate = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TZ,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(utcDate);
}

/**
 * Generates arrival time slots in configurable intervals from opening time
 * up to lastArrival, disabling elapsed slots for today in Asia/Kolkata.
 */
export function generateArrivalTimeSlots(options: {
  selectedDateStr: string;
  opens?: string;
  lastArrival?: string;
  intervalMinutes?: number;
  now?: Date;
}): TimeSlot[] {
  const {
    selectedDateStr,
    opens = businessConfig.hours.opens,
    lastArrival = businessConfig.booking.demoLastArrival,
    intervalMinutes = businessConfig.booking.intervalMinutes,
    now = new Date(),
  } = options;

  const openMinutes = parseTimeToMinutes(opens);
  const lastMinutes = parseTimeToMinutes(lastArrival);
  const kolkataNow = getKolkataParts(now);
  const isToday = selectedDateStr === kolkataNow.dateStr;
  const isPast = isPastKolkataDate(selectedDateStr, now);
  const currentMinutes = kolkataNow.hour * 60 + kolkataNow.minute;

  const slots: TimeSlot[] = [];
  for (let m = openMinutes; m <= lastMinutes; m += intervalMinutes) {
    slots.push({
      value: formatMinutes24Hour(m),
      label: formatMinutes12Hour(m),
      disabled: isPast || (isToday && m <= currentMinutes),
    });
  }
  return slots;
}

/**
 * Computes current Open / Closed state based on configured hours in Asia/Kolkata.
 */
export function getCafeOpenStatus(
  now: Date = new Date(),
  schedule?: { opens?: string; closes?: string; display?: string },
): CafeOpenStatus {
  const opens = schedule?.opens ?? businessConfig.hours.opens;
  const closes = schedule?.closes ?? businessConfig.hours.closes;
  const display = schedule?.display ?? businessConfig.hours.display;
  const kolkata = getKolkataParts(now);
  const currentMinutes = kolkata.hour * 60 + kolkata.minute;
  const openMinutes = parseTimeToMinutes(opens);
  const closeMinutes = parseTimeToMinutes(closes);

  const isOpen = currentMinutes >= openMinutes && currentMinutes < closeMinutes;
  return {
    isOpen,
    label: isOpen ? 'Open Now' : 'Closed',
    detail: isOpen
      ? `Open today until ${formatMinutes12Hour(closeMinutes)} IST`
      : `Opens at ${formatMinutes12Hour(openMinutes)} IST (${display})`,
  };
}
