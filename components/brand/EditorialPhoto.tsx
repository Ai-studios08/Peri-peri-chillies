import { CakeSlice, Coffee, UtensilsCrossed } from 'lucide-react';
import CafeImage from './CafeImage';
import { getEditorialPhoto } from '@/lib/repositories/content';

export async function EditorialPhoto({ surface, className, priority = false, defer, sizes = '(min-width: 1024px) 46vw, (min-width: 480px) 93vw, calc(100vw - 32px)' }: {
  surface: Parameters<typeof getEditorialPhoto>[0];
  className: string;
  priority?: boolean;
  defer?: boolean;
  sizes?: string;
}) {
  const photo = await getEditorialPhoto(surface);
  if (!photo) {
    if (surface === 'hero') return <span aria-hidden="true" className={className + ' block cafe-placeholder'} />;
    const Icon = surface === 'celebrations' ? CakeSlice : surface === 'auth' ? Coffee : UtensilsCrossed;
    return (
      <span aria-hidden="true" className={className + ' cafe-illustration grid place-items-center'}>
        <span className="grid aspect-square w-[38%] place-items-center rounded-full border-2 border-current bg-cream shadow-lg outline outline-offset-8 outline-current">
          <Icon className="h-1/2 w-1/2" strokeWidth={1.35} />
        </span>
      </span>
    );
  }
  return <CafeImage {...photo} defer={defer} className={className} sizes={sizes}
    loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : 'auto'} />;
}
