import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { DemoBanner } from '@/components/sections/DemoBanner';
import { businessConfig } from '@/config/business';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Privacy Policy',
  description:
    'Draft privacy notice explaining how the Perii Chillies – Ashiyana website handles WhatsApp reservation requests and third-party services.',
  path: '/privacy',
});

export default function PrivacyPolicyPage() {
  return (
    <div className="py-10 sm:py-14">
      <article className="mx-auto max-w-[780px] space-y-6 px-4 sm:px-6">
        <header>
          <p className="text-xs font-bold tracking-[0.16em] text-chilli uppercase">
            Legal & Data Handling
          </p>
          <h1 className="font-display mt-2 text-3xl font-extrabold tracking-tight text-charcoal sm:text-4xl">
            Privacy Policy (Draft)
          </h1>
          <p className="mt-2 text-sm text-muted">
            Applies to {businessConfig.fullName} · {businessConfig.address}
          </p>
        </header>

        <DemoBanner message="This draft privacy policy accurately reflects the current static/client-side website implementation and requires owner review before public launch." />

        <div className="space-y-5 rounded-2xl border border-border bg-warm-white p-6 text-sm leading-relaxed text-charcoal/90 sm:p-8 sm:text-base">
          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-charcoal">
              1. Information you enter voluntarily
            </h2>
            <p>
              When you use our table reservation or group celebration enquiry forms, you voluntarily provide details such as your name, Indian mobile number, preferred date, arrival time, guest count, occasion, seating preference and optional notes.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-charcoal">
              2. How reservation requests are processed
            </h2>
            <p>
              This initial website constructs your formatted reservation or celebration message locally in your browser. Nothing is stored in a website database or sent automatically in the background. Your details are shared with {businessConfig.fullName} only when you choose to open WhatsApp and tap Send (or when you call {businessConfig.phoneDisplay} directly).
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-charcoal">
              3. No unnecessary storage or logging
            </h2>
            <p>
              The website code does not persist your form inputs to browser storage, analytics events or console logs.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-charcoal">
              4. Third-party services
            </h2>
            <p>
              When you tap WhatsApp links, Google Maps directions, Instagram links or interact with the embedded Google Map on our Contact page, those external services operate under their own privacy policies and technical behaviours (which may include cookies or server logs handled by those providers or your hosting provider).
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-charcoal">
              5. Questions
            </h2>
            <p>
              For any questions about reservation requests, contact {businessConfig.fullName} at{' '}
              <a
                href={`tel:${businessConfig.phoneE164}`}
                className="font-semibold text-chilli underline"
              >
                {businessConfig.phoneDisplay}
              </a>
              . You can also review our{' '}
              <Link
                href="/reservation-terms"
                className="font-semibold text-chilli underline"
              >
                Reservation Terms
              </Link>
              .
            </p>
          </section>
        </div>
      </article>
    </div>
  );
}
