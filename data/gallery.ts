export type GalleryCategory = 'All' | 'Food' | 'Coffee & Drinks' | 'Social Moments';

export interface GalleryPhoto {
  id: string;
  src: string;
  alt: string;
  caption: string;
  category: Exclude<GalleryCategory, 'All'>;
  width: number;
  height: number;
  aspectClass: string;
  sourceStatus: 'draft' | 'owner-approved';
  featuredOnHome: boolean;
}

export const GALLERY_CATEGORIES: readonly GalleryCategory[] = [
  'All',
  'Food',
  'Coffee & Drinks',
  'Social Moments',
] as const;
