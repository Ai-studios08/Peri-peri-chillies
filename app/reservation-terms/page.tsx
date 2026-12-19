import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { businessConfig } from '@/config/business';
import { getActiveBookingPolicy } from '@/lib/booking/inventory';
import { getCafeSettings } from '@/lib/repositories/content';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  title: 'Reservation Terms',
  description:
    'Terms for online and WhatsApp table reservations and celebration enquiries at Perii Chillies – Ashiyana, Lucknow.',
  path: '/reservation-terms',
});

export default function ReservationTermsPage() {
  const settings = getCafeSettings();
  const policy = getActiveBookingPolicy();

  return (
    <div className="py-10 sm:py-14">
      <article className="mx-auto max-w-[780px] space-y-6 px-4 sm:px-6">
        <header>
          <p className="text-xs font-bold tracking-[0.16em] text-chilli uppercase">
            Booking Guidance
          </p>
          <h1 className="font-display mt-2 text-3xl font-extrabold tracking-tight text-charcoal sm:text-4xl">
            Reservation Terms
          </h1>
          <p className="mt-2 text-sm text-muted">
            {businessConfig.fullName} · {settings.hoursDisplay}
          </p>
        </header>

        <div className="space-y-5 rounded-2xl border border-border bg-warm-white p-6 text-sm leading-relaxed text-charcoal/90 sm:p-8 sm:text-base">
          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-charcoal">
              1. Instant confirmation vs. booking requests
            </h2>
            <p>
              Standard online table bookings up to {policy.maxOnlinePartySize} guests are confirmed automatically only when live table inventory and instant confirmation are enabled by the cafe. Otherwise — and for all celebrations, larger parties, WhatsApp enquiries, or custom arrangements — your submission is saved as a <strong>pending request</strong> until confirmed by {businessConfig.fullName}.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-charcoal">
              2. Seating duration & preferences
            </h2>
            <p>
              Standard table bookings are scheduled for {policy.diningDurationMin} minutes in Asia/Kolkata (IST) time. Preferences such as open-air seating or celebration arrangements are subject to availability and cafe confirmation.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-charcoal">
              3. Changes & cancellations
            </h2>
            <p>
              Eligible bookings can be cancelled or rescheduled from{' '}
              <Link href="/account" className="font-semibold text-chilli underline">
                My Account
              </Link>{' '}
              or your{' '}
              <Link href="/reservations/receipt" className="font-semibold text-chilli underline">
                guest receipt
              </Link>{' '}
              up to {policy.cancellationCutoffMin} minutes before arrival. After that window, please call{' '}
              <a href={`tel:${settings.phoneE164}`} className="font-semibold text-chilli underline">
                {settings.phoneDisplay}
              </a>
              .
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-charcoal">
              4. WhatsApp enquiries & no online fee
            </h2>
            <p>
              No online payment or deposit is collected through this website. Opening a WhatsApp link does not automatically send a message or confirm a booking; confirmation occurs only when reflected on your booking receipt or confirmed by cafe staff.
            </p>
          </section>

          <div className="pt-2">
            <Link
              href="/reservation"
              className="inline-flex min-h-[44px] items-center rounded-xl bg-chilli px-5 py-2.5 text-sm font-semibold text-warm-white hover:bg-chilli-dark"
            >
              Book a Table
            </Link>
          </div>
        </div>
      </article>
    </div>
  );
}
