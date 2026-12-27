import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CalendarCheck, Phone } from 'lucide-react';
import { MenuExplorer } from '@/components/menu/MenuExplorer';
import { getCafeSettings, listPublicMenuItems } from '@/lib/repositories/content';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  title: 'Food & Drinks Menu',
  description:
    'Browse the dine-in menu for Perii Chillies – Ashiyana, Lucknow.',
  path: '/menu',
});

export default async function MenuPage() {
  const settings = await getCafeSettings();
  const items = await listPublicMenuItems();

  return (
    <div className="site-shell page-space space-y-[var(--layout-gap)]">
      <header className="max-w-3xl">
        <p className="text-xs font-bold tracking-[0.16em] text-chilli uppercase">
          Dine-in Menu
        </p>
        <h1 className="page-title mt-2">
          Find your next favourite.
        </h1>
        <p className="mt-3 text-base leading-relaxed text-muted sm:text-lg">
          Explore our freshly prepared dine-in dishes and beverages in Ashiyana, Lucknow.
        </p>
      </header>

      <MenuExplorer
        items={items}
        phoneDisplay={settings.phoneDisplay}
        menuPdfUrl={settings.menuPdfUrl}
      />

      {items.length > 0 && <section className="flex flex-col items-start justify-between gap-5 rounded-2xl border border-border bg-warm-white p-5 sm:p-8 md:flex-row md:items-center">
        <div>
          <h2 className="font-display text-2xl font-bold text-charcoal">
            Ready to visit Perii Chillies – Ashiyana?
          </h2>
          <p className="mt-1 text-sm text-muted">
            Book online or call {settings.phoneDisplay} for today&apos;s dine-in availability.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 lg:shrink-0">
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
      </section>}
    </div>
  );
}
