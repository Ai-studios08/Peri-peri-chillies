import React from 'react';
import type { Metadata } from 'next';
import Image from 'next/image';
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
  const settings = getCafeSettings();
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
    <div className="py-10 sm:py-14">
      <div className="mx-auto max-w-[1240px] space-y-10 px-4 sm:px-6 lg:px-10">
        <header className="grid items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <p className="text-xs font-bold tracking-[0.16em] text-chilli uppercase">
              Group Gatherings
            </p>
            <h1 className="font-display mt-2 text-4xl font-extrabold tracking-tight text-charcoal sm:text-5xl">
              Good times deserve good food.
            </h1>
            <p className="mt-3 text-base leading-relaxed text-muted sm:text-lg">
              Enquire online or via WhatsApp for birthdays, kitty parties, anniversaries, and casual reunions. All group bookings remain pending until confirmed by the cafe.
            </p>
          </div>
          <div className="overflow-hidden rounded-2xl border border-border bg-warm-white shadow-md lg:col-span-6">
            <Image
              src="/images/celebration-table.webp"
              alt="Group cafe table set for a warm celebration"
              width={1264}
              height={848}
              className="aspect-[16/10] w-full object-cover"
            />
          </div>
        </header>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {OCCASION_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.slug} className="rounded-2xl border border-border bg-warm-white p-5">
                <Icon className="h-5 w-5 text-chilli" aria-hidden="true" />
                <h2 className="font-display mt-3 text-lg font-bold text-charcoal">{card.title}</h2>
                <p className="mt-1 text-sm text-muted">{card.desc}</p>
                <Link
                  href={`/reservation?occasion=${card.slug}`}
                  className="mt-3 inline-block text-xs font-bold text-chilli hover:underline"
                >
                  Open in table booking →
                </Link>
              </div>
            );
          })}
        </div>

        <section className="mx-auto max-w-[760px]">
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
    </div>
  );
}
