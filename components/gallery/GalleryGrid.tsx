'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from '@/components/brand/CafeImage';
import { ChevronLeft, ChevronRight, Expand, X } from 'lucide-react';
import type { GalleryCategory } from '@/data/gallery';
import { GALLERY_CATEGORIES } from '@/data/gallery';
import type { AdminGalleryPhoto } from '@/lib/repositories/content';

interface GalleryGridProps {
  photos: Array<Pick<AdminGalleryPhoto, 'id' | 'src' | 'alt' | 'caption' | 'category' | 'width' | 'height' | 'sourceStatus'>>;
}

export function GalleryGrid({ photos }: GalleryGridProps) {
  const categories = GALLERY_CATEGORIES.filter(
    (item) => item === 'All' || photos.some((photo) => photo.category === item),
  );
  const [category, setCategory] = useState<GalleryCategory>('All');
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const touchStartX = useRef<number | null>(null);

  const visiblePhotos = useMemo(() => {
    if (category === 'All') return photos;
    return photos.filter((p) => p.category === category);
  }, [photos, category]);

  const activePhoto =
    activeIndex !== null && visiblePhotos[activeIndex]
      ? visiblePhotos[activeIndex]
      : null;

  const openLightbox = (idx: number) => {
    setActiveIndex(idx);
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  };

  const closeLightbox = useCallback(() => {
    const dialog = dialogRef.current;
    if (dialog && dialog.open) {
      dialog.close();
    }
    setActiveIndex(null);
  }, []);

  const showPrev = useCallback(() => {
    setActiveIndex((prev) => {
      if (prev === null || visiblePhotos.length === 0) return prev;
      return (prev - 1 + visiblePhotos.length) % visiblePhotos.length;
    });
  }, [visiblePhotos.length]);

  const showNext = useCallback(() => {
    setActiveIndex((prev) => {
      if (prev === null || visiblePhotos.length === 0) return prev;
      return (prev + 1) % visiblePhotos.length;
    });
  }, [visiblePhotos.length]);

  // Keep state synced when native Esc/light-dismiss closes dialog
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onClose = () => setActiveIndex(null);
    dialog.addEventListener('close', onClose);
    return () => dialog.removeEventListener('close', onClose);
  }, []);

  // Fallback light-dismiss for browsers lacking HTMLDialogElement closedBy
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };

    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        closeLightbox();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    return () => {
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, [closeLightbox]);

  // Arrow-key navigation while lightbox is open
  useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        showPrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        showNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, showPrev, showNext]);

  return (
    <div className="space-y-7">
      {/* Filter pills */}
      <div
        role="group"
        aria-label="Gallery categories"
        className="category-strip"
      >
        {categories.map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setCategory(cat);
                setActiveIndex(null);
              }}
              className={`min-h-[44px] shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition ${
                active
                  ? 'border-chilli bg-chilli text-warm-white shadow-xs'
                  : 'border-border bg-warm-white text-charcoal hover:border-chilli/50'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* 2-col mobile grid, editorial masonry-feel 3-col desktop grid */}
      <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 2xl:grid-cols-4">
        {visiblePhotos.map((photo, index) => {
          const isFeatureWide = visiblePhotos.length === 1 || (category === 'All' && index === 0);
          return (
            <figure
              key={photo.id}
              className={`group relative flex flex-col overflow-hidden rounded-xl border border-border bg-warm-white shadow-xs ${
                isFeatureWide ? 'col-span-2' : 'col-span-1'
              }`}
            >
              <button
                type="button"
                onClick={() => openLightbox(index)}
                aria-label={`Open photo: ${photo.alt}`}
                className="relative block w-full flex-1 overflow-hidden text-left focus-visible:outline-offset-[-3px]"
              >
                <div
                  className={`relative h-full w-full ${
                    isFeatureWide ? 'aspect-[16/9] md:aspect-[5/2]' : 'aspect-[4/3]'
                  }`}
                >
                  <Image
                    src={photo.src}
                    defer={index > 0}
                    alt={photo.alt}
                    fill
                    cap={isFeatureWide ? 1440 : 960}
                    sizes={
                      isFeatureWide
                        ? '(min-width: 1536px) 46vw, (min-width: 768px) 62vw, calc(100vw - 32px)'
                        : '(min-width: 1536px) 23vw, (min-width: 768px) 30vw, calc(50vw - 24px)'
                    }
                    className="object-cover transition duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <span className="absolute top-2.5 left-2.5 rounded-md bg-charcoal/80 px-2 py-0.5 text-[10px] font-medium text-warm-white sm:text-[11px]">
                  {photo.category}
                </span>
                <span className="absolute right-2.5 bottom-2.5 inline-flex h-8 w-8 items-center justify-center rounded-full bg-charcoal/75 text-warm-white opacity-90 transition group-hover:bg-chilli">
                  <Expand className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </button>
              <figcaption className="px-3 py-2.5 text-xs text-muted sm:px-4 sm:text-sm">
                {photo.caption}
              </figcaption>
            </figure>
          );
        })}
      </div>

      {/* Native top-layer lightbox dialog */}
      <dialog
        ref={dialogRef}
        closedby="any"
        aria-labelledby="lightbox-title"
        className="cafe-dialog w-full"
      >
        {activePhoto && (
          <div
            className="relative max-h-[92dvh] overflow-y-auto overscroll-contain rounded-2xl border border-cream/20 bg-charcoal text-cream shadow-2xl"
            onTouchStart={(e) => {
              touchStartX.current = e.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              if (touchStartX.current === null) return;
              const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
              const delta = endX - touchStartX.current;
              if (Math.abs(delta) > 45) {
                if (delta > 0) showPrev();
                else showNext();
              }
              touchStartX.current = null;
            }}
          >
            <div className="flex items-center justify-between border-b border-cream/15 px-4 py-3 sm:px-6">
              <div className="min-w-0 pr-3">
                <h2
                  id="lightbox-title"
                  className="font-display truncate text-sm font-semibold text-warm-white sm:text-base"
                >
                  {activePhoto.caption}
                </h2>
                <p className="text-xs text-cream/70">
                  {activeIndex !== null ? `${activeIndex + 1} of ${visiblePhotos.length}` : ''} · {activePhoto.category}
                </p>
              </div>
              <button
                type="button"
                onClick={closeLightbox}
                autoFocus
                aria-label="Close image preview"
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-cream/25 bg-white/5 text-warm-white hover:bg-white/15"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="relative flex min-h-[min(260px,52dvh)] items-center justify-center bg-black/50 p-2 sm:p-4">
              <Image
                src={activePhoto.src}
                alt={activePhoto.alt}
                width={activePhoto.width}
                height={activePhoto.height}
                loading="eager" sizes="(min-width: 1040px) 948px, calc(94vw - 24px)"
                className="max-h-[min(70dvh,calc(92dvh-6.5rem))] w-auto rounded-lg object-contain"
              />

              {visiblePhotos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={showPrev}
                    aria-label="Previous image"
                    className="absolute top-1/2 left-2.5 inline-flex min-h-[44px] min-w-[44px] -translate-y-1/2 items-center justify-center rounded-full bg-charcoal/85 text-warm-white shadow-md transition hover:bg-chilli sm:left-4"
                  >
                    <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={showNext}
                    aria-label="Next image"
                    className="absolute top-1/2 right-2.5 inline-flex min-h-[44px] min-w-[44px] -translate-y-1/2 items-center justify-center rounded-full bg-charcoal/85 text-warm-white shadow-md transition hover:bg-chilli sm:right-4"
                  >
                    <ChevronRight className="h-5 w-5" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
