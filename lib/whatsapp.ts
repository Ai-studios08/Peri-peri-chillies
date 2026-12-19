import { formatDateForDisplay } from '@/lib/date-time';

export interface BookingPayload {
  name: string;
  phoneE164: string;
  date: string;
  timeLabel: string;
  guests: number;
  occasion?: string;
  seating?: string;
  referenceCode?: string;
}

/**
 * Formats a minimal WhatsApp reservation message including the saved reference code.
 * Intentionally excludes private/internal notes, capability links, and credentials.
 */
export function formatReservationMessage(booking: BookingPayload): string {
  const cleanName = booking.name.trim();
  if (
    !cleanName ||
    !/^\+91[6-9]\d{9}$/.test(booking.phoneE164) ||
    !booking.date.trim() ||
    !booking.timeLabel.trim() ||
    !Number.isSafeInteger(booking.guests) ||
    booking.guests < 1
  ) {
    throw new Error('Invalid booking details provided for WhatsApp message.');
  }

  const formattedDate = formatDateForDisplay(booking.date);

  return [
    'Hello Perii Chillies!',
    '',
    'I would like to follow up on a table booking.',
    ...(booking.referenceCode ? ['', `Reference: ${booking.referenceCode}`] : []),
    '',
    `Name: ${cleanName}`,
    `Contact Number: ${booking.phoneE164}`,
    `Date: ${formattedDate}`,
    `Arrival Time: ${booking.timeLabel} IST`,
    `Number of Guests: ${booking.guests}`,
    `Occasion: ${booking.occasion?.trim() || 'Casual Visit'}`,
    `Seating Preference: ${booking.seating?.trim() || 'No Preference'}`,
    '',
    'Please confirm availability.',
    '',
    'Thank you!',
  ].join('\n');
}

export interface CelebrationPayload {
  name: string;
  phoneE164: string;
  occasion: string;
  date: string;
  timeLabel: string;
  guests: number;
  arrangements?: string;
  referenceCode?: string;
}

/**
 * Formats a minimal WhatsApp celebration enquiry message with the saved PCC reference code.
 * Excludes private/internal notes, access tokens, and credentials.
 */
export function formatCelebrationMessage(enquiry: CelebrationPayload): string {
  const cleanName = enquiry.name.trim();
  if (
    !cleanName ||
    !/^\+91[6-9]\d{9}$/.test(enquiry.phoneE164) ||
    !enquiry.date.trim() ||
    !enquiry.timeLabel.trim() ||
    !Number.isSafeInteger(enquiry.guests) ||
    enquiry.guests < 1
  ) {
    throw new Error('Invalid celebration details provided for WhatsApp message.');
  }

  const formattedDate = formatDateForDisplay(enquiry.date);

  return [
    'Hello Perii Chillies!',
    '',
    'I would like to enquire about a group celebration.',
    ...(enquiry.referenceCode ? ['', `Reference: ${enquiry.referenceCode}`] : []),
    '',
    `Name: ${cleanName}`,
    `Contact Number: ${enquiry.phoneE164}`,
    `Occasion: ${enquiry.occasion.trim() || 'Celebration'}`,
    `Preferred Date: ${formattedDate}`,
    `Preferred Arrival Time: ${enquiry.timeLabel} IST`,
    `Number of Guests: ${enquiry.guests}`,
    `Arrangements Requested: ${enquiry.arrangements?.trim() || 'To be discussed'}`,
    '',
    'Please confirm what can be arranged and availability.',
    '',
    'Thank you!',
  ].join('\n');
}

export interface WhatsAppConfigInput {
  whatsappNumber?: string | null;
  whatsappConfirmed?: boolean;
}

/**
 * Builds an encoded https://wa.me/<number>?text=... URL strictly from a
 * validated, owner-confirmed destination number. Returns null when unconfigured.
 */
export function buildWhatsAppUrl(
  message: string,
  options: WhatsAppConfigInput,
): string | null {
  const clean = (options.whatsappNumber ?? '').replace(/\D/g, '');
  if (!options.whatsappConfirmed || !/^91[6-9]\d{9}$/.test(clean)) {
    return null;
  }
  return `https://wa.me/${clean}?text=${encodeURIComponent(message)}`;
}

export function buildGeneralWhatsAppEnquiryUrl(
  options: WhatsAppConfigInput,
): string | null {
  return buildWhatsAppUrl(
    'Hello Perii Chillies! I had a quick question about visiting or booking a table at Ashiyana.',
    options,
  );
}
