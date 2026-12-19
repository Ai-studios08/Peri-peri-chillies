import React from 'react';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Clock, MapPin, Phone, ShieldAlert } from 'lucide-react';
import { ReservationForm } from '@/components/booking/ReservationForm';
import { businessConfig } from '@/config/business';
import { getCurrentSession } from '@/lib/auth/session';
import { getCafeSettings } from '@/lib/repositories/content';
import { buildPageMetadata } from '@/lib/seo';
import { resolveOccasionFromParam } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  title: 'Table Reservation',
  description:
    'Request a table reservation at Perii Chillies – Ashiyana, Lucknow via WhatsApp. Quick booking for coffee dates, friends hangouts and celebrations.',
  path: '/reservation',
});

interface ReservationPageProps {
  searchParams: Promise<{ occasion?: string | string[] }>;
}

export default async function ReservationPage({
  searchParams,
}: ReservationPageProps) {
  const params = await searchParams;
  const initialOccasion = resolveOccasionFromParam(params.occasion);
  const session = await getCurrentSession();
  const settings = getCafeSettings();
  const prefill = session
    ? {
        name: session.user.name,
        phoneDigits: session.user.phoneE164?.replace(/^\+91/, '') ?? '',
        isSignedIn: true,
      }
    : undefined;

  return (
    <div className="py-8 sm:py-12">
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-10">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-start lg:gap-x-12 lg:gap-y-6">
          {/* Single semantic H1 header: top on mobile, top-left on desktop */}
          <header className="lg:col-span-5 lg:col-start-1 lg:row-start-1">
            <p className="text-xs font-bold tracking-[0.16em] text-chilli uppercase">
              WhatsApp Table Request
            </p>
            <h1 className="font-display mt-1.5 text-3xl font-extrabold tracking-tight text-charcoal sm:text-4xl lg:text-5xl">
              Your table awaits.
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-muted sm:text-base">
              Planning a coffee date, a catch-up or a celebration? Send us your details and we&apos;ll confirm availability.
            </p>
          </header>

          {/* Form: immediately after intro on mobile; right column spanning rows on desktop */}
          <div className="lg:col-span-7 lg:col-start-6 lg:row-span-2 lg:row-start-1">
            <ReservationForm
              initialOccasion={initialOccasion}
              prefill={prefill}
              schedule={{
                opens: settings.hoursOpens,
                lastArrival: settings.lastArrival,
                intervalMinutes: settings.intervalMinutes,
              }}
              cafeInfo={{
                phoneDisplay: settings.phoneDisplay,
                phoneE164: settings.phoneE164,
                whatsappNumber: settings.whatsappNumber,
                whatsappConfirmed: settings.whatsappConfirmed,
                demoMode: settings.demoMode,
              }}
            />
          </div>

          {/* Guidance & Visual column: below form on mobile, bottom-left on desktop */}
          <aside className="space-y-6 lg:col-span-5 lg:col-start-1 lg:row-start-2">

            <div className="relative overflow-hidden rounded-2xl border border-border bg-warm-white shadow-xs">
              <Image
                src="/images/lifestyle-hangout.webp"
                alt="Illustrative cafe hangout scene for Perii Chillies Ashiyana"
                width={1264}
                height={848}
                sizes="(max-width: 1024px) 100vw, 42vw"
                className="aspect-[3/2] w-full object-cover"
              />
              <span className="absolute bottom-3 left-3 rounded-md bg-charcoal/80 px-2.5 py-1 text-[11px] font-medium text-warm-white">
                Illustrative cafe atmosphere visual
              </span>
            </div>

            <div className="space-y-4 rounded-2xl border border-border bg-warm-white p-5 sm:p-6">
              <h2 className="font-display text-lg font-bold text-charcoal">
                Booking Guidance
              </h2>

              <ul className="space-y-3 text-sm text-muted">
                <li className="flex items-start gap-2.5">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-chilli" aria-hidden="true" />
                  <span>
                    <strong className="text-charcoal">Cafe hours:</strong>{' '}
                    {settings.hoursDisplay} (IST)
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-chilli" aria-hidden="true" />
                  <span>{businessConfig.address}</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-chilli" aria-hidden="true" />
                  <span>
                    Prefer calling?{' '}
                    <a
                      href={`tel:${businessConfig.phoneE164}`}
                      className="font-semibold text-chilli hover:underline"
                    >
                      {businessConfig.phoneDisplay}
                    </a>
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <ShieldAlert
                    className="mt-0.5 h-4 w-4 shrink-0 text-coffee"
                    aria-hidden="true"
                  />
                  <span>
                    Requests are not live inventory. Table availability and open-air seating depend on cafe confirmation. Read{' '}
                    <Link
                      href="/reservation-terms"
                      className="font-medium text-chilli underline"
                    >
                      Reservation Terms
                    </Link>
                    .
                  </span>
                </li>
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
