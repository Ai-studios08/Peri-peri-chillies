import React from 'react';
import type { Metadata } from 'next';
import { EditorialPhoto } from '@/components/brand/EditorialPhoto';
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
    'Book a table online at Perii Chillies – Ashiyana, Lucknow. Choose a time and manage your visit online.',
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
  const settings = await getCafeSettings();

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
    <div className="page-space">
      <div className="site-shell">
        <div className="layout-gap grid grid-cols-1 items-start lg:grid-cols-12">
          <div className="min-w-0 space-y-5 lg:col-span-5 lg:space-y-6">
            <header>
              <p className="text-xs font-bold tracking-[0.16em] text-chilli uppercase">
                {directWhatsappUrl ? 'Online & WhatsApp Bookings' : 'Table reservations'}
              </p>
              <h1 className="font-display mt-2 text-4xl font-extrabold tracking-tight text-charcoal sm:text-5xl xl:text-6xl">
                Your table awaits.
              </h1>
              <p className="mt-3 max-w-[56ch] text-base leading-relaxed text-muted xl:text-lg">
                Choose a time in Lucknow. We’ll show whether your table is confirmed or needs a reply.
              </p>
            </header>

            <div className="hidden overflow-hidden rounded-2xl border border-border bg-warm-white shadow-sm lg:block">
              <EditorialPhoto surface="hero" className="aspect-[16/10] max-h-[34rem] w-full object-cover" sizes="(min-width: 1024px) 38vw, 1px" />
            </div>

            <ul className="hidden space-y-3 rounded-2xl border border-border bg-warm-white p-5 text-sm text-charcoal lg:block">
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

          <div className="min-w-0 lg:col-span-7">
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
