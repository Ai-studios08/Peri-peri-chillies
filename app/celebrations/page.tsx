import React from 'react';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  Cake,
  Coffee,
  Heart,
  Sparkles,
  Users,
} from 'lucide-react';
import { CelebrationForm } from '@/components/booking/CelebrationForm';
import { DemoBanner } from '@/components/sections/DemoBanner';
import { getCurrentSession } from '@/lib/auth/session';
import { getCafeSettings } from '@/lib/repositories/content';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  title: 'Celebrations & Group Enquiries',
  description:
    'Plan birthdays, anniversaries, kitty parties and friends reunions at Perii Chillies – Ashiyana, Lucknow. Send a group enquiry on WhatsApp.',
  path: '/celebrations',
});

const occasionCards = [
  {
    slug: 'birthday',
    icon: Cake,
    title: 'Birthdays',
    description:
      'Casual birthday catch-ups over wraps, pasta, fries and coffee with your favourite people.',
  },
  {
    slug: 'anniversary',
    icon: Heart,
    title: 'Anniversaries',
    description:
      'A warm table for two or a close family dinner in a relaxed neighbourhood setting.',
  },
  {
    slug: 'kitty-party',
    icon: Sparkles,
    title: 'Kitty Parties',
    description:
      'Group gatherings in Ashiyana — guest reviews in our brief note smooth kitty party hosting.',
  },
  {
    slug: 'friends-get-together',
    icon: Users,
    title: "Friends' Reunions",
    description:
      'Long conversations, sharable bites and iced coffees with zero fine-dining stiffness.',
  },
  {
    slug: 'casual-visit',
    icon: Coffee,
    title: 'Small Group Gatherings',
    description:
      'College team meetups, weekend catch-ups or spontaneous evening plans.',
  },
] as const;

const enquirySteps = [
  { step: '1', label: 'Choose occasion', detail: 'Pick birthday, kitty party or reunion.' },
  { step: '2', label: 'Share requirements', detail: 'Add preferred date, time & exact guests.' },
  { step: '3', label: 'Send WhatsApp request', detail: 'Pre-filled message opens in WhatsApp.' },
  { step: '4', label: 'Receive cafe confirmation', detail: 'Team confirms seating & possibilities.' },
];

export default async function CelebrationsPage() {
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
    <div className="py-10 sm:py-14">
      <div className="mx-auto max-w-[1240px] space-y-12 px-4 sm:px-6 lg:px-10">
        {/* Hero */}
        <section className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-6">
            <p className="text-xs font-bold tracking-[0.16em] text-chilli uppercase">
              Group Gatherings · Ashiyana
            </p>
            <h1 className="font-display mt-2 text-4xl font-extrabold tracking-tight text-charcoal sm:text-5xl">
              Good times deserve good food.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-muted sm:text-lg">
              Planning a birthday, kitty party, anniversary or friends&apos; reunion? Share your group size and preferred timing — all seating and arrangements are confirmed directly by the cafe.
            </p>
            <div className="mt-5">
              <DemoBanner message="No fixed party packages, discounts or capacity guarantees are advertised here until confirmed by the cafe owner." />
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative overflow-hidden rounded-2xl border border-border bg-warm-white shadow-md">
              <Image
                src="/images/celebration-table.webp"
                alt="Illustrative sunlit cafe table set for a group gathering with shared snacks and coffees"
                width={1264}
                height={848}
                priority
                fetchPriority="high"
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="aspect-[3/2] w-full object-cover"
              />
              <span className="absolute bottom-3 left-3 rounded-md bg-charcoal/80 px-2.5 py-1 text-[11px] font-medium text-warm-white">
                Illustrative table spread
              </span>
            </div>
          </div>
        </section>

        {/* Enquiry Process */}
        <section className="rounded-2xl border border-border bg-warm-white p-6 sm:p-8">
          <h2 className="font-display text-xl font-bold text-charcoal sm:text-2xl">
            How group enquiries work
          </h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {enquirySteps.map((s) => (
              <div key={s.step} className="flex items-start gap-3">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-chilli text-sm font-bold text-warm-white">
                  {s.step}
                </span>
                <div>
                  <h3 className="font-display text-sm font-bold text-charcoal">
                    {s.label}
                  </h3>
                  <p className="mt-0.5 text-xs text-muted">{s.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Occasion Cards with /reservation?occasion= quick links */}
        <section>
          <h2 className="font-display text-2xl font-extrabold text-charcoal sm:text-3xl">
            Pick an occasion or send an enquiry below
          </h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {occasionCards.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.slug}
                  className="flex flex-col justify-between rounded-xl border border-border bg-warm-white p-5 shadow-2xs"
                >
                  <div>
                    <Icon className="h-6 w-6 text-chilli" aria-hidden="true" />
                    <h3 className="font-display mt-3 text-lg font-bold text-charcoal">
                      {card.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted">
                      {card.description}
                    </p>
                  </div>
                  <Link
                    href={`/reservation?occasion=${card.slug}`}
                    className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-chilli hover:underline"
                  >
                    <span>Book for {card.title}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              );
            })}
          </div>
        </section>

        {/* Celebration Enquiry Form */}
        <section id="celebration-enquiry" className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 className="font-display text-3xl font-extrabold text-charcoal">
              Send a group celebration enquiry
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
              Tell us your occasion, date, preferred arrival time and exact guest count. Your details prepare a structured WhatsApp enquiry directly for Perii Chillies – Ashiyana.
            </p>
            <p className="mt-4 rounded-xl border border-border bg-cream-deep/60 p-4 text-xs leading-relaxed text-charcoal">
              All group seating, timing and special arrangements are subject to availability and confirmation from the cafe team.
            </p>
          </div>

          <div className="lg:col-span-7">
            <CelebrationForm
              prefill={prefill}
              schedule={{
                opens: settings.hoursOpens,
                lastArrival: settings.lastArrival,
                intervalMinutes: settings.intervalMinutes,
              }}
              phoneE164={settings.phoneE164}
            />
          </div>
        </section>
      </div>
    </div>
  );
}
