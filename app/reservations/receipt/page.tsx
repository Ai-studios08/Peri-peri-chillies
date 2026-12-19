import React from 'react';
import type { Metadata } from 'next';
import { getGuestAccessFromCookies } from '@/lib/auth/guest-access';
import { getCafeSettings } from '@/lib/repositories/content';
import { getReservationByIdForCustomer } from '@/lib/repositories/reservations';
import {
  buildWhatsAppUrl,
  formatCelebrationMessage,
  formatReservationMessage,
} from '@/lib/whatsapp';
import { GuestReceiptView } from '@/components/booking/GuestReceiptView';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Booking Receipt',
  robots: { index: false, follow: false },
};

export default async function GuestReceiptPage() {
  const settings = getCafeSettings();
  const cap = await getGuestAccessFromCookies();
  const reservation = cap ? getReservationByIdForCustomer(cap.reservationId) : null;

  let message = '';
  let whatsappUrl: string | null = null;
  if (reservation) {
    message =
      reservation.kind === 'celebration'
        ? formatCelebrationMessage({
            name: reservation.name,
            phoneE164: reservation.phoneE164,
            occasion: reservation.occasion,
            date: reservation.reservationDate,
            timeLabel: reservation.arrivalTimeLabel,
            guests: reservation.guests,
            arrangements: reservation.arrangements ?? undefined,
            referenceCode: reservation.referenceCode,
          })
        : formatReservationMessage({
            name: reservation.name,
            phoneE164: reservation.phoneE164,
            date: reservation.reservationDate,
            timeLabel: reservation.arrivalTimeLabel,
            guests: reservation.guests,
            occasion: reservation.occasion,
            seating: reservation.seating,
            referenceCode: reservation.referenceCode,
          });
    whatsappUrl = buildWhatsAppUrl(message, {
      whatsappNumber: settings.whatsappNumber,
      whatsappConfirmed: settings.whatsappConfirmed,
    });
  }

  return (
    <div className="py-10 sm:py-14">
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-10">
        <GuestReceiptView
          initialData={{ reservation, whatsappUrl, message }}
          phoneDisplay={settings.phoneDisplay}
          phoneE164={settings.phoneE164}
        />
      </div>
    </div>
  );
}
