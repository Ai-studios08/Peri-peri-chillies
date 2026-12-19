import CafeImage from './CafeImage';
import { getEditorialPhoto } from '@/lib/repositories/content';

export function EditorialPhoto({ surface, className, priority = false, defer, sizes = '(min-width: 1240px) 560px, (min-width: 1024px) calc(50vw - 60px), (min-width: 640px) calc(100vw - 48px), calc(100vw - 32px)' }: {
  surface: Parameters<typeof getEditorialPhoto>[0];
  className: string;
  priority?: boolean;
  defer?: boolean;
  sizes?: string;
}) {
  const photo = getEditorialPhoto(surface);
  if (!photo) return <span aria-hidden="true" className={className + ' block cafe-placeholder'} />;
  return <CafeImage {...photo} defer={defer} className={className} sizes={sizes}
    loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : 'auto'} />;
}
