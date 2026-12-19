export interface AssetManifestEntry {
  filename: string;
  publicPath: string;
  placement: string;
  source: string;
  approvalStatus: 'draft-unapproved' | 'recreated-from-signage-photo' | 'owner-approved';
  altText: string;
  replaceBeforePublicLaunch: boolean;
}

export const assetsManifest: AssetManifestEntry[] = [
  {
    filename: 'perii-chillies-logo.svg',
    publicPath: '/brand/perii-chillies-logo.svg',
    placement: 'Header, dark-on-cream brand lockup',
    source: 'Vectorized from owner signage photo provided by user',
    approvalStatus: 'recreated-from-signage-photo',
    altText: 'Perii Chillies circular emblem with chilli-leaf sprig',
    replaceBeforePublicLaunch: false,
  },
  {
    filename: 'perii-chillies-logo-light.svg',
    publicPath: '/brand/perii-chillies-logo-light.svg',
    placement: 'Footer, light-on-charcoal brand lockup',
    source: 'Vectorized from owner signage photo provided by user',
    approvalStatus: 'recreated-from-signage-photo',
    altText: 'Perii Chillies circular emblem in white and chilli red',
    replaceBeforePublicLaunch: false,
  },
  {
    filename: 'hero-cafe-spread.webp',
    publicPath: '/api/media/asset-hero-spread',
    placement: 'Homepage hero, Gallery',
    source: 'Generated illustrative food photography, original model unknown',
    approvalStatus: 'draft-unapproved',
    altText: 'Illustrative cafe spread with grilled wrap halves, fries, red chilli dip and iced coffee',
    replaceBeforePublicLaunch: true,
  },
  {
    filename: 'menu-wrap.webp',
    publicPath: '/api/media/asset-menu-wrap',
    placement: 'Menu Wraps card',
    source: 'Generated illustrative food photography, original model unknown',
    approvalStatus: 'draft-unapproved',
    altText: 'Illustrative grilled vegetable wrap halves with red chilli dip',
    replaceBeforePublicLaunch: true,
  },
  {
    filename: 'menu-pasta.webp',
    publicPath: '/api/media/asset-menu-pasta',
    placement: 'Menu Pasta card, Gallery',
    source: 'Generated illustrative food photography, original model unknown',
    approvalStatus: 'draft-unapproved',
    altText: 'Illustrative creamy spiced penne pasta bowl with herbs',
    replaceBeforePublicLaunch: true,
  },
  {
    filename: 'menu-fries.webp',
    publicPath: '/api/media/asset-menu-fries',
    placement: 'Menu Cafe Bites card, Gallery',
    source: 'Generated illustrative food photography, original model unknown',
    approvalStatus: 'draft-unapproved',
    altText: 'Illustrative crispy peri-style loaded fries in dark ceramic bowl',
    replaceBeforePublicLaunch: true,
  },
  {
    filename: 'menu-iced-coffee.webp',
    publicPath: '/api/media/asset-menu-iced-coffee',
    placement: 'Menu Cold Beverages card, Gallery',
    source: 'Generated illustrative food photography, original model unknown',
    approvalStatus: 'draft-unapproved',
    altText: 'Illustrative tall glass of iced coffee with condensation',
    replaceBeforePublicLaunch: true,
  },
  {
    filename: 'menu-cappuccino.webp',
    publicPath: '/api/media/asset-menu-cappuccino',
    placement: 'Menu Coffee card, About, Gallery',
    source: 'Generated illustrative food photography, original model unknown',
    approvalStatus: 'draft-unapproved',
    altText: 'Illustrative hot cappuccino in terracotta ceramic cup',
    replaceBeforePublicLaunch: true,
  },
  {
    filename: 'menu-paneer.webp',
    publicPath: '/api/media/asset-menu-paneer',
    placement: 'Menu Starters card, Gallery',
    source: 'Generated illustrative food photography, original model unknown',
    approvalStatus: 'draft-unapproved',
    altText: 'Illustrative grilled paneer tikka platter with charred peppers',
    replaceBeforePublicLaunch: true,
  },
  {
    filename: 'menu-sandwich.webp',
    publicPath: '/api/media/asset-menu-sandwich',
    placement: 'Menu Sandwiches card, Gallery',
    source: 'Generated illustrative food photography, original model unknown',
    approvalStatus: 'draft-unapproved',
    altText: 'Illustrative toasted grilled cafe club sandwich on wooden board',
    replaceBeforePublicLaunch: true,
  },
  {
    filename: 'lifestyle-hangout.webp',
    publicPath: '/api/media/asset-lifestyle-hangout',
    placement: 'Homepage Vibe preview, About, Reservation sidebar, Gallery',
    source: 'Generated illustrative lifestyle scene, original model unknown',
    approvalStatus: 'draft-unapproved',
    altText: 'Illustrative scene of young adults conversing over coffee at an outdoor cafe table',
    replaceBeforePublicLaunch: true,
  },
  {
    filename: 'celebration-table.webp',
    publicPath: '/api/media/asset-celebration-table',
    placement: 'Celebrations page, Homepage Social Occasions, Gallery',
    source: 'Generated illustrative lifestyle scene, original model unknown',
    approvalStatus: 'draft-unapproved',
    altText: 'Illustrative sunlit cafe table with shared wraps, fries, pasta and coffees',
    replaceBeforePublicLaunch: true,
  },
];
