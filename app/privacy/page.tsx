import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { businessConfig } from '@/config/business';
import { getCafeSettings } from '@/lib/repositories/content';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  title: 'Privacy Policy',
  description:
    'How Perii Chillies – Ashiyana collects, stores, secures, and uses booking and account information.',
  path: '/privacy',
});

export default function PrivacyPolicyPage() {
  const settings = getCafeSettings();

  return (
    <div className="py-10 sm:py-14">
      <article className="mx-auto max-w-[780px] space-y-6 px-4 sm:px-6">
        <header>
          <p className="text-xs font-bold tracking-[0.16em] text-chilli uppercase">
            Legal & Data Handling
          </p>
          <h1 className="font-display mt-2 text-3xl font-extrabold tracking-tight text-charcoal sm:text-4xl">
            Privacy Policy
          </h1>
          <p className="mt-2 text-sm text-muted">
            Applies to {businessConfig.fullName} · {businessConfig.address}
          </p>
        </header>

        <div className="space-y-5 rounded-2xl border border-border bg-warm-white p-6 text-sm leading-relaxed text-charcoal/90 sm:p-8 sm:text-base">
          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-charcoal">
              1. Information we collect
            </h2>
            <p>
              When you book a table, submit a celebration enquiry, or create a customer account, we collect only the details needed to manage your booking: name, Indian mobile number, optional email address, preferred date/time, party size, occasion, seating preference, optional arrangements or notes, and account credentials (passwords are stored strictly as salted scrypt hashes, never in plain text).
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-charcoal">
              2. How details are stored and used
            </h2>
            <p>
              Reservations and enquiries submitted on this website are persisted in the cafe&apos;s server-side booking database so staff can manage availability, prevent double bookings, record status changes, and help you on arrival. Essential <code>HttpOnly</code> session cookies authenticate signed-in users (<code>pc_session</code>) and scope guest booking receipts (<code>pc_guest_receipt</code>). Guest access lasts up to 14 days in this browser and the latest booking replaces the previous receipt cookie. Reference codes and phone numbers alone cannot open another person&apos;s booking.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-charcoal">
              3. Optional WhatsApp & third-party services
            </h2>
            <p>
              Choosing &ldquo;Book via WhatsApp&rdquo; or &ldquo;Discuss on WhatsApp&rdquo; opens a pre-filled WhatsApp message containing minimal booking details (reference code, name, contact number, date, time, party size, occasion, seating preference and any requested celebration arrangements) only when you tap Open WhatsApp. Private notes and receipt access links are never included in WhatsApp links. WhatsApp, Google Maps embeds/directions, and Instagram operate under their own privacy policies.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-charcoal">
              4. Notifications & service providers
            </h2>
            <p>
              We use your email address to send password reset links and reservation updates through the cafe&apos;s email provider. Booking emails are queued and may be retried if delivery fails. We do not sell customer data or share it for advertising.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-charcoal">
              5. Retention, access & deletion requests
            </h2>
            <p>
              Signed-in customers can view, cancel, or reschedule eligible bookings from{' '}
              <Link href="/account" className="font-semibold text-chilli underline">
                My Account
              </Link>
              . Booking records are retained for operational and diary history unless removed upon verified request. To request correction or deletion of personal data, call{' '}
              <a href={`tel:${settings.phoneE164}`} className="font-semibold text-chilli underline">
                {settings.phoneDisplay}
              </a>
              . Owner confirmation of the final retention schedule is required prior to public launch.
            </p>
          </section>
        </div>
      </article>
    </div>
  );
}
