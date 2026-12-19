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
  sourceStatus: 'illustrative-demo' | 'owner-approved';
  featuredOnHome: boolean;
}

export const GALLERY_CATEGORIES: readonly GalleryCategory[] = [
  'All',
  'Food',
  'Coffee & Drinks',
  'Social Moments',
] as const;

export const galleryPhotos: GalleryPhoto[] = [
  {
    id: 'gal-hero-spread',
    src: '/images/hero-cafe-spread.webp',
    alt: 'Illustrative cafe spread with grilled wrap halves, crispy fries, red chilli dip and iced coffee',
    caption: 'Grilled wraps, crisp fries & chilled coffee — illustrative demo styling',
    category: 'Food',
    width: 1600,
    height: 900,
    aspectClass: 'aspect-[16/10]',
    sourceStatus: 'illustrative-demo',
    featuredOnHome: true,
  },
  {
    id: 'gal-cappuccino',
    src: '/images/menu-cappuccino.webp',
    alt: 'Illustrative hot cappuccino in an earthy ceramic cup on a sunlit wooden table',
    caption: 'Freshly poured cappuccino — illustrative demo visual',
    category: 'Coffee & Drinks',
    width: 1200,
    height: 900,
    aspectClass: 'aspect-[4/3]',
    sourceStatus: 'illustrative-demo',
    featuredOnHome: true,
  },
  {
    id: 'gal-hangout',
    src: '/images/lifestyle-hangout.webp',
    alt: 'Illustrative lifestyle scene of friends talking over coffee at an outdoor sunlit table',
    caption: 'Unrushed afternoon catch-ups — illustrative lifestyle concept',
    category: 'Social Moments',
    width: 1500,
    height: 1000,
    aspectClass: 'aspect-[3/2]',
    sourceStatus: 'illustrative-demo',
    featuredOnHome: true,
  },
  {
    id: 'gal-pasta',
    src: '/images/menu-pasta.webp',
    alt: 'Illustrative creamy spiced penne pasta bowl with fresh herbs and chilli flakes',
    caption: 'Comforting spiced penne pasta — illustrative demo visual',
    category: 'Food',
    width: 1200,
    height: 900,
    aspectClass: 'aspect-[4/3]',
    sourceStatus: 'illustrative-demo',
    featuredOnHome: true,
  },
  {
    id: 'gal-iced-coffee',
    src: '/images/menu-iced-coffee.webp',
    alt: 'Illustrative cold iced coffee with milk swirls and condensation on wood',
    caption: 'Iced coffee for warm Lucknow afternoons — illustrative demo visual',
    category: 'Coffee & Drinks',
    width: 1200,
    height: 900,
    aspectClass: 'aspect-[4/3]',
    sourceStatus: 'illustrative-demo',
    featuredOnHome: false,
  },
  {
    id: 'gal-fries',
    src: '/images/menu-fries.webp',
    alt: 'Illustrative crispy peri-style loaded fries in a dark ceramic bowl',
    caption: 'Crispy loaded fries made for sharing — illustrative demo visual',
    category: 'Food',
    width: 1200,
    height: 900,
    aspectClass: 'aspect-[4/3]',
    sourceStatus: 'illustrative-demo',
    featuredOnHome: false,
  },
  {
    id: 'gal-paneer',
    src: '/images/menu-paneer.webp',
    alt: 'Illustrative grilled paneer tikka platter with charred peppers and mint chutney',
    caption: 'Smoky grilled starter platter — illustrative demo visual',
    category: 'Food',
    width: 1200,
    height: 900,
    aspectClass: 'aspect-[4/3]',
    sourceStatus: 'illustrative-demo',
    featuredOnHome: false,
  },
  {
    id: 'gal-celebrations',
    src: '/images/celebration-table.webp',
    alt: 'Illustrative group table spread with wraps, fries, pasta and coffees for sharing',
    caption: 'Group table spread for birthdays & reunions — illustrative demo visual',
    category: 'Social Moments',
    width: 1500,
    height: 1000,
    aspectClass: 'aspect-[3/2]',
    sourceStatus: 'illustrative-demo',
    featuredOnHome: false,
  },
  {
    id: 'gal-sandwich',
    src: '/images/menu-sandwich.webp',
    alt: 'Illustrative toasted grilled cafe club sandwich on a wooden board',
    caption: 'Toasted grilled sandwich & house dip — illustrative demo visual',
    category: 'Food',
    width: 1200,
    height: 900,
    aspectClass: 'aspect-[4/3]',
    sourceStatus: 'illustrative-demo',
    featuredOnHome: false,
  },
];
