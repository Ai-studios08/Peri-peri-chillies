import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import {
  CalendarCheck,
  ExternalLink,
  Instagram,
  MapPin,
  MessageCircle,
  Phone,
} from 'lucide-react';
import { CafeLiveStatus } from '@/components/contact/CafeLiveStatus';
import { businessConfig } from '@/config/business';
import { getCafeSettings, listFaqs } from '@/lib/repositories/content';
import { buildPageMetadata } from '@/lib/seo';
import { buildGeneralWhatsAppEnquiryUrl } from '@/lib/whatsapp';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  title: 'Contact & Location',
  description:
    'Find Perii Chillies – Ashiyana inside Food Park Ashiyana, opposite NABARD, Sector H, LDA Colony, Lucknow. Call +91 89350 93569 or get Google Maps directions.',
  path: '/contact',
});

import { listServiceHours, resolveEffectiveScheduleForDate } from '@/lib/booking/inventory';
import { getTodayKolkataDateString } from '@/lib/date-time';

const weeklyHours = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export default function ContactPage() {
  const settings = getCafeSettings();
  const today = resolveEffectiveScheduleForDate(getTodayKolkataDateString());
  const weekly = listServiceHours();
  const contactFaqs = listFaqs(true);
  const whatsappUrl = buildGeneralWhatsAppEnquiryUrl({
    whatsappNumber: settings.whatsappNumber,
    whatsappConfirmed: settings.whatsappConfirmed,
  });
  const displayPhone = settings.phoneDisplay || businessConfig.phoneDisplay;
  const telHref = `tel:${settings.phoneE164 || businessConfig.phoneE164}`;

  return (
    <div className="py-10 sm:py-14">
      <div className="mx-auto max-w-[1240px] space-y-12 px-4 sm:px-6 lg:px-10">
        {/* Header */}
        <header className="max-w-2xl space-y-4">
          <p className="text-xs font-bold tracking-[0.16em] text-chilli uppercase">
            Find Us in Ashiyana, Lucknow
          </p>
          <h1 className="font-display text-4xl font-extrabold tracking-tight text-charcoal sm:text-5xl">
            Your next hangout is just around the corner.
          </h1>
          <CafeLiveStatus
            schedule={{
              isOpen: today.isOpen, opens: today.opensLocal, closes: today.closesLocal,
              display: today.isOpen ? today.opensLocal + '–' + today.closesLocal + ' IST' : 'Closed today',
            }}
          />
        </header>

        {/* Contact Card + Google Map */}
        <section className="grid gap-8 lg:grid-cols-12">
          <div className="space-y-6 rounded-2xl border border-border bg-warm-white p-6 shadow-xs lg:col-span-5">
            <div>
              <h2 className="font-display text-2xl font-bold text-charcoal">
                {businessConfig.fullName}
              </h2>
              <p className="mt-2 flex items-start gap-2.5 text-sm leading-relaxed text-muted">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-chilli" aria-hidden="true" />
                <span>{businessConfig.address}</span>
              </p>
            </div>

            <div className="space-y-2 border-t border-border pt-4 text-sm">
              <p className="flex items-center justify-between">
                <span className="text-muted">Phone</span>
                <a
                  href={telHref}
                  className="font-semibold text-charcoal hover:text-chilli"
                >
                  {displayPhone}
                </a>
              </p>
              <p className="flex items-center justify-between">
                <span className="text-muted">Instagram</span>
                <a
                  href={businessConfig.instagram.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-chilli hover:underline"
                >
                  <Instagram className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{businessConfig.instagram.handle}</span>
                </a>
              </p>
            </div>

            {/* Action buttons */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <a
                href={businessConfig.maps.directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-chilli px-4 py-2.5 text-sm font-semibold text-warm-white hover:bg-chilli-dark"
              >
                <MapPin className="h-4 w-4" aria-hidden="true" />
                <span>Get Directions</span>
              </a>

              <a
                href={telHref}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-border bg-cream px-4 py-2.5 text-sm font-semibold text-charcoal hover:bg-cream-deep"
              >
                <Phone className="h-4 w-4 text-chilli" aria-hidden="true" />
                <span>Call Cafe</span>
              </a>

              <Link
                href="/reservation"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-charcoal px-4 py-2.5 text-sm font-semibold text-warm-white hover:bg-coffee"
              >
                <CalendarCheck className="h-4 w-4" aria-hidden="true" />
                <span>Book online</span>
              </Link>

              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-whatsapp px-4 py-2.5 text-sm font-semibold text-warm-white hover:bg-whatsapp-dark"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Book via WhatsApp</span>
                </a>
              )}
            </div>

            {/* Opening Hours Table */}
            <div className="border-t border-border pt-4">
              <h3 className="font-display text-base font-bold text-charcoal">
                Recorded Opening Hours
              </h3>
              <p className="mt-0.5 text-xs text-muted">
                Time zone: Asia/Kolkata (IST) · Confirm holidays directly with cafe
              </p>
              <table className="mt-3 w-full text-sm">
                <caption className="sr-only">
                  Weekly opening hours for Perii Chillies Ashiyana
                </caption>
                <tbody className="divide-y divide-border/70">
                  {weeklyHours.map((day, index) => {
                    const hours = weekly.find(h => h.dayOfWeek === (index + 1) % 7);
                    return (
                    <tr key={day}>
                      <th
                        scope="row"
                        className="py-1.5 text-left font-medium text-charcoal"
                      >
                        {day}
                      </th>
                      <td className="py-1.5 text-right text-muted">
                        {hours?.isOpen ? hours.opensLocal + '–' + hours.closesLocal : 'Closed'}
                      </td>
                    </tr>
                  ); })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Responsive Lazy-loaded Google Map */}
          <div className="flex flex-col overflow-hidden rounded-2xl border border-border bg-warm-white shadow-xs lg:col-span-7">
            <div className="relative min-h-[340px] flex-1 bg-cream-deep">
              <iframe
                title="Map showing Perii Chillies – Ashiyana inside Food Park Ashiyana, Lucknow"
                src={businessConfig.maps.embedUrl}
                width="600"
                height="450"
                loading="lazy"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
                className="h-full min-h-[340px] w-full border-0 lg:min-h-[520px]"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3 text-xs text-muted">
              <span>
                Coordinates: {businessConfig.maps.latitude},{' '}
                {businessConfig.maps.longitude}
              </span>
              <a
                href={businessConfig.maps.directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-chilli hover:underline"
              >
                <span>Open in Google Maps App</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        </section>

        {/* FAQs */}
        <section className="max-w-3xl">
          <h2 className="font-display text-2xl font-extrabold text-charcoal sm:text-3xl">
            Frequently Asked Questions
          </h2>
          <div className="mt-5 divide-y divide-border rounded-2xl border border-border bg-warm-white">
            {contactFaqs.map((faq) => (
              <details key={faq.id} className="group p-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-base font-bold text-charcoal">
                  <span>{faq.question}</span>
                  <span
                    aria-hidden="true"
                    className="text-xl font-normal text-chilli transition group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-muted">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
