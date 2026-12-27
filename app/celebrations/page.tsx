import React from 'react';
import type { Metadata } from 'next';
import { EditorialPhoto } from '@/components/brand/EditorialPhoto';
import Link from 'next/link';
import { Cake, Heart, PartyPopper, Users } from 'lucide-react';
import { CelebrationForm } from '@/components/booking/CelebrationForm';
import { getCurrentSession } from '@/lib/auth/session';
import { getCafeSettings } from '@/lib/repositories/content';
import { buildPageMetadata } from '@/lib/seo';
import { buildGeneralWhatsAppEnquiryUrl } from '@/lib/whatsapp';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  title: 'Celebrations & Group Enquiries',
  description:
    'Enquire online or via WhatsApp for birthdays, anniversaries, kitty parties, and small group gatherings at Perii Chillies – Ashiyana.',
  path: '/celebrations',
});

const OCCASION_CARDS = [
  { slug: 'birthday', title: 'Birthdays', icon: Cake, desc: 'Share your group size and timing so our team can confirm table space.' },
  { slug: 'anniversary', title: 'Anniversaries', icon: Heart, desc: 'Quiet corners or outdoor tables — subject to availability on the day.' },
  { slug: 'kitty-party', title: 'Kitty Parties', icon: PartyPopper, desc: 'Casual daytime or evening catch-ups planned directly with the cafe.' },
  { slug: 'friends-get-together', title: 'Friends’ Reunions', icon: Users, desc: 'Send your preferred date and guest count for manual confirmation.' },
] as const;

export default async function CelebrationsPage() {
  const settings = await getCafeSettings();
  const session = await getCurrentSession();
  const initialUser = session
    ? {
        name: session.user.name,
        phoneDigits: session.user.phoneE164 ? session.user.phoneE164.replace(/^\+91/, '') : '',
        email: session.user.email,
      }
    : null;
  const directWhatsappUrl = buildGeneralWhatsAppEnquiryUrl({
    whatsappNumber: settings.whatsappNumber,
    whatsappConfirmed: settings.whatsappConfirmed,
  });

  return (
    <div className="site-shell page-space space-y-[var(--layout-gap)]">
      <div className="layout-gap grid items-start lg:grid-cols-12">
        <header className="space-y-5 lg:col-span-5">
          <div className="max-w-[60ch]">
            <p className="text-xs font-bold tracking-[0.16em] text-chilli uppercase">
              Group Gatherings
            </p>
            <h1 className="page-title mt-2">
              Good times deserve good food.
            </h1>
            <p className="mt-3 text-base leading-relaxed text-muted sm:text-lg">
              Enquire online or via WhatsApp for birthdays, kitty parties, anniversaries, and casual reunions. Check your receipt for confirmation or next steps.
            </p>
          </div>
          <div className="overflow-hidden rounded-2xl border border-border bg-warm-white shadow-md">
            <EditorialPhoto surface="celebrations" className="aspect-[16/9] max-h-[35svh] w-full object-cover lg:aspect-[3/2] lg:max-h-none" sizes="(min-width: 1024px) 38vw, 93vw" priority />
          </div>
        </header>

        <section className="min-w-0 lg:col-span-7">
          <h2 className="font-display mb-4 text-2xl font-extrabold text-charcoal">
            Send a celebration enquiry
          </h2>
          <CelebrationForm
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
        </section>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {OCCASION_CARDS.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.slug} className="flex flex-col items-start rounded-2xl border border-border bg-warm-white p-5">
              <Icon className="h-5 w-5 text-chilli" aria-hidden="true" />
              <h2 className="font-display mt-3 text-lg font-bold text-charcoal">{card.title}</h2>
              <p className="mt-1 flex-1 text-sm text-muted">{card.desc}</p>
              <Link
                href={`/reservation?occasion=${card.slug}`}
                className="mt-2 inline-flex min-h-11 items-center text-sm font-bold text-chilli hover:underline"
              >
                Open in table booking →
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );
}
