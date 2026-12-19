export type ReservationKind = 'reservation' | 'celebration';

export type ReservationStatus =
  | 'pending'
  | 'confirmed'
  | 'declined'
  | 'cancelled'
  | 'completed';

export const RESERVATION_STATUSES: readonly ReservationStatus[] = [
  'pending',
  'confirmed',
  'declined',
  'cancelled',
  'completed',
] as const;

export type ReservationSource =
  | 'online'
  | 'whatsapp'
  | 'phone'
  | 'walk_in'
  | 'admin_manual'
  | 'legacy_unknown';

export const RESERVATION_SOURCES: readonly ReservationSource[] = [
  'online',
  'whatsapp',
  'phone',
  'walk_in',
  'admin_manual',
  'legacy_unknown',
] as const;

export const SOURCE_LABELS: Readonly<Record<ReservationSource, string>> = {
  online: 'Online',
  whatsapp: 'WhatsApp',
  phone: 'Phone',
  walk_in: 'Walk-in',
  admin_manual: 'Staff entry',
  legacy_unknown: 'Legacy (unknown)',
};

export type SeatingArea = 'indoor' | 'open-air' | 'any';

export const SEATING_AREAS: readonly SeatingArea[] = [
  'open-air',
  'indoor',
  'any',
] as const;

export type ServiceExceptionKind =
  | 'closed'
  | 'holiday'
  | 'private_event'
  | 'override_hours'
  | 'time_block';

export const SERVICE_EXCEPTION_KINDS: readonly ServiceExceptionKind[] = [
  'closed',
  'holiday',
  'private_event',
  'override_hours',
  'time_block',
] as const;

export type MediaApprovalStatus = 'draft' | 'approved' | 'archived';
export type GallerySourceStatus = 'draft' | 'owner-approved';

export const MEDIA_SURFACES = [
  'menu',
  'gallery',
  'hero',
  'about',
  'celebrations',
  'auth',
] as const;
export type MediaSurface = (typeof MEDIA_SURFACES)[number];

export const ALLOWED_STATUS_TRANSITIONS: Readonly<
  Record<ReservationStatus, readonly ReservationStatus[]>
> = {
  pending: ['confirmed', 'declined', 'cancelled'],
  confirmed: ['completed', 'cancelled'],
  declined: [],
  cancelled: [],
  completed: [],
};

export const DAY_NAMES_SHORT = [
  'Sun',
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
] as const;

export const DAY_NAMES_LONG = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;
