import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { DemoBanner } from '@/components/sections/DemoBanner';
import { businessConfig } from '@/config/business';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Reservation Terms',
  description:
    'Terms for WhatsApp table reservation and group celebration requests at Perii Chillies – Ashiyana, Lucknow.',
  path: '/reservation-terms',
});

export default function ReservationTermsPage() {
  return (
    <div className="py-10 sm:py-14">
      <article className="mx-auto max-w-[780px] space-y-6 px-4 sm:px-6">
        <header>
          <p className="text-xs font-bold tracking-[0.16em] text-chilli uppercase">
            Booking Guidance
          </p>
          <h1 className="font-display mt-2 text-3xl font-extrabold tracking-tight text-charcoal sm:text-4xl">
            Reservation Terms (Draft)
          </h1>
          <p className="mt-2 text-sm text-muted">
            {businessConfig.fullName} · {businessConfig.hours.display}
          </p>
        </header>

        <DemoBanner message="Draft terms matching the WhatsApp request workflow. Requires owner confirmation before public launch." />

        <div className="space-y-5 rounded-2xl border border-border bg-warm-white p-6 text-sm leading-relaxed text-charcoal/90 sm:p-8 sm:text-base">
          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-charcoal">
              1. Requests are not confirmed bookings
            </h2>
            <p>
              Submitting details through our table reservation or celebrations form prepares a WhatsApp message for the cafe. This website is not connected to a live table inventory system. A reservation is confirmed only after {businessConfig.fullName} replies to confirm availability.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-charcoal">
              2. Seating & special arrangements
            </h2>
            <p>
              Preferences such as open-air seating or group celebration arrangements (birthdays, anniversaries, kitty parties or reunions) are subject to cafe availability and approval at the time of your request.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-charcoal">
              3. No online payment required
            </h2>
            <p>
              No booking fee, deposit or payment is collected through this initial website.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-charcoal">
              4. Changes or cancellations
            </h2>
            <p>
              If your timing or guest count changes, please reply in the same WhatsApp thread or call the cafe directly on{' '}
              <a
                href={`tel:${businessConfig.phoneE164}`}
                className="font-semibold text-chilli underline"
              >
                {businessConfig.phoneDisplay}
              </a>
              .
            </p>
          </section>

          <div className="pt-2">
            <Link
              href="/reservation"
              className="inline-flex min-h-[44px] items-center rounded-xl bg-chilli px-5 py-2.5 text-sm font-semibold text-warm-white hover:bg-chilli-dark"
            >
              Go to Table Reservation
            </Link>
          </div>
        </div>
      </article>
    </div>
  );
}
