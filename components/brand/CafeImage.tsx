'use client';

import { useState, useEffect, useRef } from 'react';
import { widths } from '@/lib/media/sizes.mjs';

interface Props {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  sizes: string;
  fill?: boolean;
  className?: string;
  loading?: 'lazy' | 'eager';
  fetchPriority?: 'high' | 'low' | 'auto';
  cap?: number;
  defer?: boolean;
}

// Use one encoder. Browser format selection works without a second Next optimizer pass.
export default function CafeImage({ src, alt, width, height, sizes, fill, className,
  loading = 'lazy', fetchPriority, cap = 1600, defer = false }: Props) {
  const [failed, setFailed] = useState('');
  const marker = useRef<HTMLSpanElement>(null);
  const [ready, setReady] = useState(!defer);
  useEffect(() => {
    if (!marker.current || ready) return;
    if (!window.IntersectionObserver) { setReady(true); return; }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) setReady(true);
    }, { rootMargin: '250px' });
    observer.observe(marker.current);
    return () => observer.disconnect();
  }, [ready]);
  const style = (fill ? 'absolute inset-0 h-full w-full ' : '') + (className ?? '');
  if (!ready) return <span ref={marker} aria-hidden="true" className={style + ' block'} />;
  if (!src || failed === src) {
    return <span aria-hidden="true" className={style + ' block cafe-placeholder'} />;
  }
  const max = Number(new URLSearchParams(src.split('?')[1]).get('max')) || width || 640;
  const candidates = widths.filter(w => w < max && w <= cap);
  if (max <= cap || !candidates.length) candidates.push(max);
  const set = (format: string) => candidates.map(w =>
    src + '&f=' + format + '&w=' + w + ' ' + w + 'w').join(', ');
  return (
    <picture>
      <source type="image/avif" srcSet={set('avif')} sizes={sizes} />
      <img src={src} srcSet={set('webp')} sizes={sizes} width={width} height={height}
        alt={alt} className={style} loading={loading} fetchPriority={fetchPriority}
        decoding="async" onError={() => setFailed(src)} />
    </picture>
  );
}
