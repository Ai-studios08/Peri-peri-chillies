import React from 'react';
import { GalleryManager } from '@/components/admin/GalleryManager';
import { requireAdminPageSession } from '@/lib/auth/page-guard';
import { listGalleryPhotos } from '@/lib/repositories/content';

export const dynamic = 'force-dynamic';

export default async function AdminGalleryPage() {
  const session = await requireAdminPageSession('/admin/gallery');
  if (!session) {
    return null;
  }

  const items = listGalleryPhotos();

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold tracking-[0.14em] text-chilli uppercase">
          Visuals
        </p>
        <h1 className="font-display mt-1 text-3xl font-extrabold text-charcoal">
          Gallery Manager
        </h1>
        <p className="mt-1 text-sm text-muted">
          Manage captions, categories, approval labels, and homepage gallery selection.
        </p>
      </header>

      <GalleryManager initialItems={items} />
    </div>
  );
}
