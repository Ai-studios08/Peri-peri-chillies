import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CalendarCheck, Images, Instagram } from 'lucide-react';
import { GalleryGrid } from '@/components/gallery/GalleryGrid';
import { businessConfig } from '@/config/business';
import { listPublicGalleryPhotos } from '@/lib/repositories/content';
import { buildPageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  title: 'Gallery',
  description:
    'Explore approved food, drinks, and social photos from Perii Chillies – Ashiyana, Lucknow.',
  path: '/gallery',
});

export default function GalleryPage() {
  const galleryPhotos = listPublicGalleryPhotos();

  return (
    <div className="py-10 sm:py-14">
      <div className="mx-auto max-w-[1240px] space-y-8 px-4 sm:px-6 lg:px-10">
        <header className="max-w-2xl">
          <p className="text-xs font-bold tracking-[0.16em] text-chilli uppercase">
            Gallery
          </p>
          <h1 className="font-display mt-2 text-4xl font-extrabold tracking-tight text-charcoal sm:text-5xl">
            A taste of the vibe.
          </h1>
          <p className="mt-3 text-base leading-relaxed text-muted sm:text-lg">
            Approved moments, drinks, and cafe plates from Perii Chillies – Ashiyana.
          </p>
        </header>

        {galleryPhotos.length === 0 ? (
          <div className="rounded-2xl border border-border bg-warm-white p-10 text-center">
            <Images className="mx-auto h-9 w-9 text-coffee" aria-hidden="true" />
            <h2 className="font-display mt-3 text-xl font-bold text-charcoal">
              Gallery photos are being updated
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted">
              Approved cafe photography will appear here once published. Follow our Instagram for recent snapshots.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <a
                href={businessConfig.instagram.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-cream px-5 py-2 text-sm font-semibold text-charcoal"
              >
                <Instagram className="h-4 w-4 text-chilli" aria-hidden="true" />
                <span>{businessConfig.instagram.handle}</span>
              </a>
              <Link
                href="/reservation"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-chilli px-5 py-2 text-sm font-semibold text-warm-white"
              >
                <CalendarCheck className="h-4 w-4" aria-hidden="true" />
                <span>Book a Table</span>
              </Link>
            </div>
          </div>
        ) : (
          <GalleryGrid photos={galleryPhotos} />
        )}
      </div>
    </div>
  );
}
