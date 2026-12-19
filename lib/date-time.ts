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

export const IST_TZ = businessConfig.timezone;
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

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
  weekday: number;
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
  const dateStr = `${year}-${pad(month)}-${pad(day)}`;
  return {
    year,
    month,
    day,
    hour,
    minute,
    dateStr,
    weekday: getWeekdayInKolkata(dateStr),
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

/**
 * Returns 0 (Sunday) through 6 (Saturday) for a calendar date string in IST.
 */
export function getWeekdayInKolkata(dateStr: string): number {
  if (!isValidDateFormat(dateStr)) return 0;
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0)).getUTCDay();
}

export function addDaysKolkata(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days, 12, 0, 0));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

export function isPastKolkataDate(dateStr: string, now: Date = new Date()): boolean {
  if (!isValidDateFormat(dateStr)) return true;
  return dateStr < getTodayKolkataDateString(now);
}

export function parseTimeToMinutes(hhmm: string): number {
  const match = /^(?:([01]\d|2[0-3]):([0-5]\d)|24:00)$/.exec(hhmm);
  if (!match) {
    throw new Error(`Invalid time string: ${hhmm}`);
  }
  if (hhmm === '24:00') return 24 * 60;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function isValidTimeFormat(hhmm: string): boolean {
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(hhmm);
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
 * Converts a local Asia/Kolkata date + HH:mm time to an exact UTC ISO string.
 * India observes IST (UTC+05:30) year-round with no DST.
 */
export function istLocalToUtcIso(dateStr: string, hhmm: string): string {
  if (!isValidDateFormat(dateStr)) {
    throw new Error(`Invalid date string: ${dateStr}`);
  }
  const minutes = parseTimeToMinutes(hhmm);
  const [y, m, d] = dateStr.split('-').map(Number);
  const utcMs =
    Date.UTC(y, m - 1, d, Math.floor(minutes / 60), minutes % 60, 0, 0) -
    IST_OFFSET_MS;
  return new Date(utcMs).toISOString();
}

export function addMinutesToUtcIso(utcIso: string, minutes: number): string {
  return new Date(Date.parse(utcIso) + minutes * 60_000).toISOString();
}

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

export function formatUtcToIstLabel(utcIso: string): string {
  const date = new Date(utcIso);
  if (Number.isNaN(date.getTime())) return utcIso;
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TZ,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);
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
  minNoticeMinutes?: number;
  now?: Date;
}): TimeSlot[] {
  const {
    selectedDateStr,
    opens = businessConfig.hours.opens,
    lastArrival = businessConfig.booking.defaultLastArrival,
    intervalMinutes = businessConfig.booking.intervalMinutes,
    minNoticeMinutes = 0,
    now = new Date(),
  } = options;

  if (!isValidDateFormat(selectedDateStr)) return [];

  const openMinutes = parseTimeToMinutes(opens);
  const lastMinutes = parseTimeToMinutes(lastArrival);
  const isPast = isPastKolkataDate(selectedDateStr, now);
  const cutoffMs = now.getTime() + minNoticeMinutes * 60_000;

  const slots: TimeSlot[] = [];
  for (let m = openMinutes; m <= lastMinutes; m += intervalMinutes) {
    const value = formatMinutes24Hour(m);
    const slotUtcMs = Date.parse(istLocalToUtcIso(selectedDateStr, value));
    slots.push({
      value,
      label: formatMinutes12Hour(m),
      disabled: isPast || slotUtcMs <= cutoffMs,
    });
  }
  return slots;
}

/**
 * Computes current Open / Closed state based on configured hours in Asia/Kolkata.
 */
export function getCafeOpenStatus(
  now: Date = new Date(),
  schedule?: { isOpen?: boolean; opens?: string; closes?: string; display?: string; reason?: string },
): CafeOpenStatus {
  if (schedule?.isOpen === false) {
    return {
      isOpen: false,
      label: 'Closed',
      detail: schedule.reason || `Closed today (${schedule.display ?? businessConfig.hours.display})`,
    };
  }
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
      : currentMinutes >= closeMinutes ? 'Closed for today' : `Opens at ${formatMinutes12Hour(openMinutes)} IST (${display})`,
  };
}
