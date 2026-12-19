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

export const ALLOWED_LOCAL_IMAGES: readonly string[] = [
  '/images/hero-cafe-spread.webp',
  '/images/menu-wrap.webp',
  '/images/menu-pasta.webp',
  '/images/menu-fries.webp',
  '/images/menu-iced-coffee.webp',
  '/images/menu-cappuccino.webp',
  '/images/menu-paneer.webp',
  '/images/menu-sandwich.webp',
  '/images/lifestyle-hangout.webp',
  '/images/celebration-table.webp',
] as const;
