import React from 'react';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import {
  CalendarCheck,
  Coffee,
  Flame,
  HeartHandshake,
  Trees,
} from 'lucide-react';
import { getCafeSettings, getSiteContent } from '@/lib/repositories/content';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  title: 'About & Our Vibe',
  description:
    'Discover the neighborhood cafe experience at Perii Chillies – Ashiyana, Lucknow. Food, coffee, open-air seating and warm hospitality.',
  path: '/about',
});

export default function AboutPage() {
  const settings = getCafeSettings();
  const content = getSiteContent();

  return (
    <div className="py-10 sm:py-14">
      <div className="mx-auto max-w-[1240px] space-y-12 px-4 sm:px-6 lg:px-10">
        <header className="grid items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <p className="text-xs font-bold tracking-[0.16em] text-chilli uppercase">
              About & Our Vibe
            </p>
            <h1 className="font-display mt-2 text-4xl font-extrabold tracking-tight text-charcoal sm:text-5xl">
              More than just a cafe.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-muted sm:text-lg">
              {content.vibe_body}
            </p>
            <p className="mt-3 text-sm font-semibold text-charcoal">
              Open {settings.hoursDisplay} · Food Park Ashiyana, opposite NABARD, Lucknow.
            </p>
          </div>
          <div className="overflow-hidden rounded-2xl border border-border bg-warm-white shadow-md lg:col-span-6">
            <Image
              src="/images/lifestyle-hangout.webp"
              alt="Outdoor wooden cafe seating scene at golden hour"
              width={1264}
              height={848}
              className="aspect-[3/2] w-full object-cover"
            />
          </div>
        </header>

        <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <article className="rounded-2xl border border-border bg-warm-white p-6">
            <Flame className="h-6 w-6 text-chilli" aria-hidden="true" />
            <h2 className="font-display mt-3 text-lg font-bold text-charcoal">Food & flavour</h2>
            <p className="mt-1.5 text-sm text-muted">
              Comforting cafe bites and warm plates crafted for easy sharing across the table.
            </p>
          </article>
          <article className="rounded-2xl border border-border bg-warm-white p-6">
            <Coffee className="h-6 w-6 text-coffee" aria-hidden="true" />
            <h2 className="font-display mt-3 text-lg font-bold text-charcoal">Coffee & conversations</h2>
            <p className="mt-1.5 text-sm text-muted">
              Hot and iced pours made for relaxed dates, study breaks, and catching up with friends.
            </p>
          </article>
          <article className="rounded-2xl border border-border bg-warm-white p-6">
            <Trees className="h-6 w-6 text-herb" aria-hidden="true" />
            <h2 className="font-display mt-3 text-lg font-bold text-charcoal">Open-air seating</h2>
            <p className="mt-1.5 text-sm text-muted">
              Casual outdoor ambience inside Food Park Ashiyana, subject to weather and availability.
            </p>
          </article>
          <article className="rounded-2xl border border-border bg-warm-white p-6">
            <HeartHandshake className="h-6 w-6 text-paprika" aria-hidden="true" />
            <h2 className="font-display mt-3 text-lg font-bold text-charcoal">Friendly hospitality</h2>
            <p className="mt-1.5 text-sm text-muted">
              Welcoming service for solo coffee visits, couples, families, and small gatherings.
            </p>
          </article>
        </section>

        <section className="flex flex-col items-start justify-between gap-4 rounded-2xl bg-charcoal p-8 text-warm-white sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-2xl font-extrabold sm:text-3xl">
              Come experience the vibe for yourself.
            </h2>
            <p className="mt-1 text-sm text-cream/80">
              Reserve online or reach us on {settings.phoneDisplay}.
            </p>
          </div>
          <Link
            href="/reservation"
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-chilli px-6 py-3 text-sm font-bold text-warm-white hover:bg-chilli-dark"
          >
            <CalendarCheck className="h-4 w-4" aria-hidden="true" />
            <span>Book a Table</span>
          </Link>
        </section>
      </div>
    </div>
  );
}
