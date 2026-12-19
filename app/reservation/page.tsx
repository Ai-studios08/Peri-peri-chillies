import React from 'react';
import type { Metadata } from 'next';
import Image from 'next/image';
import { Clock, MapPin, Phone } from 'lucide-react';
import { ReservationForm } from '@/components/booking/ReservationForm';
import { businessConfig } from '@/config/business';
import { getCurrentSession } from '@/lib/auth/session';
import { getCafeSettings } from '@/lib/repositories/content';
import { buildPageMetadata } from '@/lib/seo';
import { resolveOccasionFromParam } from '@/lib/validation';
import { buildGeneralWhatsAppEnquiryUrl } from '@/lib/whatsapp';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  title: 'Table Reservation',
  description:
    'Book a table online or via WhatsApp at Perii Chillies – Ashiyana, Lucknow. Real-time IST slots, durable booking receipts, and easy management.',
  path: '/reservation',
});

export default async function ReservationPage({
  searchParams,
}: {
  searchParams: Promise<{ occasion?: string | string[] }>;
}) {
  const sp = await searchParams;
  const initialOccasion = resolveOccasionFromParam(sp.occasion);
  const session = await getCurrentSession();
  const settings = getCafeSettings();

  const initialUser = session
    ? {
        name: session.user.name,
        phoneDigits: session.user.phoneE164
          ? session.user.phoneE164.replace(/^\+91/, '')
          : '',
        email: session.user.email,
      }
    : null;

  const directWhatsappUrl = buildGeneralWhatsAppEnquiryUrl({
    whatsappNumber: settings.whatsappNumber,
    whatsappConfirmed: settings.whatsappConfirmed,
  });

  return (
    <div className="py-8 sm:py-12">
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-10">
        <div className="grid items-start gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="space-y-6 lg:col-span-5">
            <header>
              <p className="text-xs font-bold tracking-[0.16em] text-chilli uppercase">
                Online & WhatsApp Bookings
              </p>
              <h1 className="font-display mt-2 text-4xl font-extrabold tracking-tight text-charcoal sm:text-5xl">
                Your table awaits.
              </h1>
              <p className="mt-3 text-base leading-relaxed text-muted">
                Book directly online without opening WhatsApp, or save a reference first and continue on WhatsApp. Both channels feed into the same cafe diary.
              </p>
            </header>

            <div className="hidden overflow-hidden rounded-2xl border border-border bg-warm-white shadow-sm lg:block">
              <Image
                src="/images/hero-cafe-spread.webp"
                alt="Cafe spread prepared for dine-in guests"
                width={1376}
                height={768}
                className="aspect-[16/10] w-full object-cover"
              />
            </div>

            <ul className="space-y-3 rounded-2xl border border-border bg-warm-white p-5 text-sm text-charcoal">
              <li className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-chilli" aria-hidden="true" />
                <span>{settings.hoursDisplay} (Asia/Kolkata IST)</span>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-chilli" aria-hidden="true" />
                <span>{businessConfig.address}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-chilli" aria-hidden="true" />
                <a href={`tel:${settings.phoneE164}`} className="font-semibold text-chilli hover:underline">
                  {settings.phoneDisplay}
                </a>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-7">
            <ReservationForm
              initialOccasion={initialOccasion}
              initialUser={initialUser}
              cafeInfo={{
                hoursOpens: settings.hoursOpens,
                hoursCloses: settings.hoursCloses,
                hoursDisplay: settings.hoursDisplay,
                phoneDisplay: settings.phoneDisplay,
                phoneE164: settings.phoneE164,
                whatsappConfirmed: settings.whatsappConfirmed,
                directWhatsappUrl,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
