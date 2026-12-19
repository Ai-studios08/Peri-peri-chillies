import React from 'react';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import {
  CalendarCheck,
  Coffee,
  Flame,
  HeartHandshake,
  MapPin,
  Trees,
  Users,
} from 'lucide-react';
import { DemoBanner } from '@/components/sections/DemoBanner';
import { businessConfig } from '@/config/business';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'About & Our Vibe',
  description:
    'Discover the neighbourhood cafe vibe at Perii Chillies – Ashiyana in Food Park Ashiyana, Lucknow. Good food, coffee, open-air seating and friendly hospitality.',
  path: '/about',
});

const experiencePillars = [
  {
    icon: Coffee,
    title: 'Coffee and conversations',
    body: 'Whether you prefer hot brewed cappuccino or a tall iced coffee on a warm Lucknow afternoon, every cup is made for slowing down.',
  },
  {
    icon: Flame,
    title: 'Food and bold flavour',
    body: 'A Modern Chilli Café spirit that celebrates energy, warmth and craveable flavours — without forcing spice onto every plate.',
  },
  {
    icon: Trees,
    title: 'Open-air seating',
    body: 'Located inside Food Park Ashiyana opposite NABARD, with open-air seating praised by neighbourhood visitors.',
  },
  {
    icon: HeartHandshake,
    title: 'Friendly hospitality',
    body: 'Cooperative, polite staff and management that guests regularly highlight in reviews.',
  },
  {
    icon: Users,
    title: 'Dates and casual hangouts',
    body: 'Welcoming for college friends, couples, local families and small celebrations alike.',
  },
];

export default function AboutPage() {
  return (
    <div className="py-10 sm:py-14">
      <div className="mx-auto max-w-[1240px] space-y-14 px-4 sm:px-6 lg:px-10">
        {/* Intro Split */}
        <section className="grid items-center gap-8 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-6">
            <p className="text-xs font-bold tracking-[0.16em] text-chilli uppercase">
              Our Vibe · Ashiyana, Lucknow
            </p>
            <h1 className="font-display mt-2 text-4xl font-extrabold tracking-tight text-charcoal sm:text-5xl">
              More than just a cafe.
            </h1>
            <p className="mt-4 text-lg leading-relaxed text-charcoal/85">
              A place for good food, better conversations and moments worth remembering.
            </p>
            <p className="mt-4 text-base leading-relaxed text-muted">
              Perii Chillies – Ashiyana is a neighbourhood hangout tucked inside Food Park Ashiyana, opposite NABARD in Sector H, LDA Colony. Rather than formal fine dining or hurried fast food, it is built around relaxed tables, welcoming staff and food you actually want to share.
            </p>

            <div className="mt-6">
              <DemoBanner message="Story copy reflects verified Google Places details and review themes. Founder background or history is intentionally omitted until confirmed by the owner." />
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative overflow-hidden rounded-2xl border border-border bg-warm-white shadow-md">
              <Image
                src="/images/lifestyle-hangout.webp"
                alt="Illustrative cafe hangout scene with friends smiling over coffee"
                width={1264}
                height={848}
                priority
                fetchPriority="high"
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="aspect-[3/2] w-full object-cover"
              />
              <span className="absolute bottom-3 left-3 rounded-md bg-charcoal/80 px-2.5 py-1 text-[11px] font-medium text-warm-white">
                Illustrative lifestyle visual (not actual cafe patrons)
              </span>
            </div>
          </div>
        </section>

        {/* Photo-led storytelling pair */}
        <section className="grid gap-6 md:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-border bg-warm-white">
            <div className="relative aspect-[4/3]">
              <Image
                src="/images/menu-cappuccino.webp"
                alt="Illustrative hot cappuccino cup on a sunlit wooden table"
                fill
                loading="lazy"
                sizes="(max-width: 768px) 100vw, 50vw"
                className="object-cover"
              />
            </div>
            <div className="p-5 sm:p-6">
              <h2 className="font-display text-xl font-bold text-charcoal">
                Coffee, conversations and something delicious.
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Open daily from 9:00 AM to 11:00 PM (as recorded in the project brief), making it easy to drop by for morning coffee or an evening hangout with friends.
              </p>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border bg-warm-white">
            <div className="relative aspect-[4/3]">
              <Image
                src="/images/celebration-table.webp"
                alt="Illustrative cafe table filled with shared wraps, pasta, fries and coffee"
                fill
                loading="lazy"
                sizes="(max-width: 768px) 100vw, 50vw"
                className="object-cover"
              />
            </div>
            <div className="p-5 sm:p-6">
              <h2 className="font-display text-xl font-bold text-charcoal">
                Your next favourite hangout in Food Park Ashiyana.
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                From two-person coffee dates to lively kitty parties and birthday catch-ups, the cafe welcomes groups who value warmth over formality.
              </p>
            </div>
          </div>
        </section>

        {/* Five Experience Pillars */}
        <section>
          <h2 className="font-display text-2xl font-extrabold text-charcoal sm:text-3xl">
            What shapes the Perii Chillies experience
          </h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {experiencePillars.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={pillar.title}
                  className="rounded-xl border border-border bg-warm-white p-5"
                >
                  <Icon className="h-6 w-6 text-chilli" aria-hidden="true" />
                  <h3 className="font-display mt-3 text-lg font-bold text-charcoal">
                    {pillar.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted">
                    {pillar.body}
                  </p>
                </div>
              );
            })}

            <div className="flex flex-col justify-between rounded-xl border border-coffee/25 bg-cream-deep/60 p-5">
              <div>
                <MapPin className="h-6 w-6 text-coffee" aria-hidden="true" />
                <h3 className="font-display mt-3 text-lg font-bold text-charcoal">
                  Easy to find in Ashiyana
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">
                  {businessConfig.address}
                </p>
              </div>
              <Link
                href="/contact"
                className="mt-4 inline-block text-sm font-semibold text-chilli hover:underline"
              >
                View map & hours
              </Link>
            </div>
          </div>
        </section>

        {/* Closing CTA */}
        <section className="rounded-2xl bg-charcoal px-6 py-10 text-center text-warm-white sm:px-10 sm:py-12">
          <h2 className="font-display text-3xl font-extrabold sm:text-4xl">
            Come experience the vibe for yourself.
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-sm text-cream/80 sm:text-base">
            Send a quick table reservation request on WhatsApp or visit us directly at Food Park Ashiyana.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/reservation"
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-chilli px-6 py-3 text-base font-semibold text-warm-white hover:bg-chilli-dark"
            >
              <CalendarCheck className="h-5 w-5" aria-hidden="true" />
              <span>Book a Table</span>
            </Link>
            <Link
              href="/menu"
              className="inline-flex min-h-[48px] items-center rounded-xl border border-cream/30 px-6 py-3 text-base font-semibold text-cream hover:bg-white/10"
            >
              Explore Menu
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
