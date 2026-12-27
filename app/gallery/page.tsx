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
    'Explore food, drinks, and social photos from Perii Chillies – Ashiyana, Lucknow.',
  path: '/gallery',
});

export default async function GalleryPage() {
  const galleryPhotos = await listPublicGalleryPhotos();

  return (
    <div className="site-shell page-space space-y-[var(--layout-gap)]">
      <header className="max-w-2xl">
        <p className="text-xs font-bold tracking-[0.16em] text-chilli uppercase">
          Gallery
        </p>
        <h1 className="page-title mt-2">
          A taste of the vibe.
        </h1>
        <p className="mt-3 text-base leading-relaxed text-muted sm:text-lg">
          {galleryPhotos.length > 0 ? 'A closer look at the café, the food and the people around the table.' : 'Follow along from Ashiyana, Lucknow.'}
        </p>
      </header>

      {galleryPhotos.length === 0 ? (
        <div className="rounded-2xl border border-border bg-warm-white px-4 py-10 text-center sm:p-12">
          <Images className="mx-auto h-9 w-9 text-coffee" aria-hidden="true" />
          <h2 className="font-display mt-3 text-xl font-bold text-charcoal">
            Perii Chillies on Instagram
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">
            Find our latest dishes and café snapshots on Instagram.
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
  );
}
