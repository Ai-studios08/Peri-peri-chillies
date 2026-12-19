import { businessConfig } from '@/config/business';
import { formatDateForDisplay } from '@/lib/date-time';

export interface BookingPayload {
  name: string;
  phoneE164: string;
  date: string;
  timeLabel: string;
  guests: number;
  occasion?: string;
  seating?: string;
  notes?: string;
  referenceCode?: string;
}

/**
 * Formats the exact WhatsApp reservation request message specified for Perii Chillies.
 * Never logs PII or transmits data automatically.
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
    'Hello Perii Chillies! 🌶️',
    '',
    'I would like to request a table reservation.',
    ...(booking.referenceCode ? ['', `Reference: ${booking.referenceCode}`] : []),
    '',
    `Name: ${cleanName}`,
    `Contact Number: ${booking.phoneE164}`,
    `Date: ${formattedDate}`,
    `Arrival Time: ${booking.timeLabel}`,
    `Number of Guests: ${booking.guests}`,
    `Occasion: ${booking.occasion?.trim() || 'Casual Visit'}`,
    `Seating Preference: ${booking.seating?.trim() || 'No Preference'}`,
    `Special Requests: ${booking.notes?.trim() || 'None'}`,
    '',
    'Please confirm table availability.',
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
  notes?: string;
}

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
    'Hello Perii Chillies! 🌶️',
    '',
    'I would like to enquire about a group celebration.',
    '',
    `Name: ${cleanName}`,
    `Contact Number: ${enquiry.phoneE164}`,
    `Occasion: ${enquiry.occasion.trim() || 'Celebration'}`,
    `Preferred Date: ${formattedDate}`,
    `Preferred Arrival Time: ${enquiry.timeLabel}`,
    `Number of Guests: ${enquiry.guests}`,
    `Special Arrangements Requested: ${enquiry.arrangements?.trim() || 'To be discussed'}`,
    `Additional Notes: ${enquiry.notes?.trim() || 'None'}`,
    '',
    'Please let us know what can be arranged and confirm availability.',
    '',
    'Thank you!',
  ].join('\n');
}

/**
 * Builds the encoded https://wa.me/<number>?text=... URL.
 * Respects businessConfig approval flags unless explicit demo preview mode is enabled.
 */
export function buildWhatsAppUrl(
  message: string,
  options: {
    whatsappNumber?: string;
    demoMode?: boolean;
    whatsappConfirmed?: boolean;
    allowDemoPreview?: boolean;
  } = {},
): string | null {
  const {
    whatsappNumber = businessConfig.whatsappNumber,
    demoMode = businessConfig.demoMode,
    whatsappConfirmed = businessConfig.whatsappConfirmed,
    allowDemoPreview = businessConfig.allowDemoWhatsappPreview,
  } = options;

  if (!/^91[6-9]\d{9}$/.test(whatsappNumber)) {
    return null;
  }

  const canBuild = (!demoMode && whatsappConfirmed) || allowDemoPreview;
  if (!canBuild) {
    return null;
  }

  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
}

export function buildGeneralWhatsAppEnquiryUrl(): string | null {
  return buildWhatsAppUrl(
    'Hello Perii Chillies! 🌶️ I found your website and had a quick question about visiting Ashiyana.',
  );
}
