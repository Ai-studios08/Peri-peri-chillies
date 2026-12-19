import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CalendarCheck, ExternalLink, Instagram } from 'lucide-react';
import { GalleryGrid } from '@/components/gallery/GalleryGrid';
import { DemoBanner } from '@/components/sections/DemoBanner';
import { businessConfig } from '@/config/business';
import { getCafeSettings, listGalleryPhotos } from '@/lib/repositories/content';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  title: 'Gallery',
  description:
    'Browse food, coffee and social hangout visuals for Perii Chillies – Ashiyana, Lucknow, and follow @periichilliescafe on Instagram.',
  path: '/gallery',
});

export default function GalleryPage() {
  const settings = getCafeSettings();
  const galleryPhotos = listGalleryPhotos();
  return (
    <div className="py-10 sm:py-14">
      <div className="mx-auto max-w-[1240px] space-y-8 px-4 sm:px-6 lg:px-10">
        <header className="max-w-2xl">
          <p className="text-xs font-bold tracking-[0.16em] text-chilli uppercase">
            Gallery & Social Moments
          </p>
          <h1 className="font-display mt-2 text-4xl font-extrabold tracking-tight text-charcoal sm:text-5xl">
            A taste of the vibe.
          </h1>
          <p className="mt-3 text-base leading-relaxed text-muted sm:text-lg">
            Tap any photo to open the full viewer. Use arrow keys or swipe on mobile to browse.
          </p>
        </header>

        <DemoBanner
          show={!settings.venuePhotosApproved}
          message="All images below are clearly marked illustrative demo visuals, not actual venue or cafe photographs. Owner-supplied cafe exterior, interior and food photos will replace them before launch."
        />

        <GalleryGrid photos={galleryPhotos} />

        {/* Instagram Spotlight */}
        <section className="flex flex-col items-start justify-between gap-6 rounded-2xl bg-charcoal p-6 text-warm-white sm:flex-row sm:items-center sm:p-8">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-bold tracking-widest text-paprika uppercase">
              <Instagram className="h-4 w-4" aria-hidden="true" />
              <span>{businessConfig.instagram.handle}</span>
            </div>
            <h2 className="font-display text-2xl font-extrabold sm:text-3xl">
              Follow the flavour on Instagram.
            </h2>
            <p className="max-w-lg text-sm text-cream/80">
              See the latest updates from Perii Chillies Cafe in Ashiyana directly on Instagram.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <a
              href={businessConfig.instagram.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-cream/30 bg-white/5 px-5 py-2.5 text-sm font-semibold text-warm-white transition hover:bg-white/15"
            >
              <Instagram className="h-4 w-4" aria-hidden="true" />
              <span>Visit Instagram</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>

            <Link
              href="/reservation"
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-chilli px-5 py-2.5 text-sm font-semibold text-warm-white transition hover:bg-chilli-dark"
            >
              <CalendarCheck className="h-4 w-4" aria-hidden="true" />
              <span>Book a Table</span>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
