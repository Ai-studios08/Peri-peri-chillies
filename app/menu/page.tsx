import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CalendarCheck, Phone } from 'lucide-react';
import { MenuExplorer } from '@/components/menu/MenuExplorer';
import { DemoBanner } from '@/components/sections/DemoBanner';
import { getCafeSettings, listPublicMenuItems } from '@/lib/repositories/content';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  title: 'Food & Drinks Menu',
  description:
    'Explore the digital dine-in menu preview for Perii Chillies – Ashiyana, Lucknow. Search wraps, pasta, cafe bites, starters and coffee.',
  path: '/menu',
});

export default function MenuPage() {
  const settings = getCafeSettings();
  const items = listPublicMenuItems();

  return (
    <div className="py-10 sm:py-14">
      <div className="mx-auto max-w-[1240px] space-y-8 px-4 sm:px-6 lg:px-10">
        {/* Editorial Menu Hero */}
        <header className="max-w-2xl">
          <p className="text-xs font-bold tracking-[0.16em] text-chilli uppercase">
            Dine-in Digital Menu
          </p>
          <h1 className="font-display mt-2 text-4xl font-extrabold tracking-tight text-charcoal sm:text-5xl">
            Find your next favourite.
          </h1>
          <p className="mt-3 text-base leading-relaxed text-muted sm:text-lg">
            Explore flavourful cafe bites, comfort plates and fresh brews — crafted for sharing over good conversations in Ashiyana.
          </p>
        </header>

        <DemoBanner
          show={!settings.menuApproved}
          message="This menu shows illustrative demo items without prices so nothing is fabricated. Confirmed dine-in dishes, INR prices and optional PDF menu will be activated after owner approval."
        />

        <MenuExplorer items={items} phoneDisplay={settings.phoneDisplay} />

        {/* Booking Conversion CTA */}
        <section className="flex flex-col items-start justify-between gap-5 rounded-2xl border border-border bg-warm-white p-6 sm:flex-row sm:items-center sm:p-8">
          <div>
            <h2 className="font-display text-2xl font-bold text-charcoal">
              Ready to visit Perii Chillies – Ashiyana?
            </h2>
            <p className="mt-1 text-sm text-muted">
              Request a table via WhatsApp or call {settings.phoneDisplay} for today&apos;s dine-in specials.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/reservation"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-chilli px-5 py-2.5 text-sm font-semibold text-warm-white hover:bg-chilli-dark"
            >
              <CalendarCheck className="h-4 w-4" aria-hidden="true" />
              <span>Book a Table</span>
            </Link>
            <a
              href={`tel:${settings.phoneE164}`}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-cream px-5 py-2.5 text-sm font-semibold text-charcoal hover:bg-cream-deep"
            >
              <Phone className="h-4 w-4 text-chilli" aria-hidden="true" />
              <span>Call Cafe</span>
            </a>
          </div>
        </section>
      </div>
    </div>
  );
}
