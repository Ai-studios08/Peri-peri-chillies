import React from 'react';
import { GalleryManager } from '@/components/admin/GalleryManager';
import { requireAdminPageSession } from '@/lib/auth/page-guard';
import { listMediaAssets } from '@/lib/media/storage';
import { listAllGalleryPhotos } from '@/lib/repositories/content';

export const dynamic = 'force-dynamic';

export default async function AdminGalleryPage() {
  const session = await requireAdminPageSession('/admin/gallery', 'gallery:manage');
  if (!session) return null;

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold tracking-[0.14em] text-chilli uppercase">
          Editorial Media Library
        </p>
        <h1 className="font-display mt-1 text-3xl font-extrabold text-charcoal">
          Gallery & Media
        </h1>
        <p className="mt-1 text-sm text-muted">
          Upload validated originals privately, approve derivatives, and publish approved gallery placements.
        </p>
      </header>

      <GalleryManager
        initialItems={await listAllGalleryPhotos()}
        initialAssets={await listMediaAssets()}
      />
    </div>
  );
}
