export interface AssetManifestEntry {
  filename: string;
  publicPath: string;
  placement: string;
  source: string;
  approvalStatus: 'illustrative-demo' | 'recreated-from-signage-photo' | 'owner-approved';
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
    publicPath: '/images/hero-cafe-spread.webp',
    placement: 'Homepage hero, Gallery',
    source: 'Generated illustrative food photography following IMAGE-GENERATION-BRIEFS.md',
    approvalStatus: 'illustrative-demo',
    altText: 'Illustrative cafe spread with grilled wrap halves, fries, red chilli dip and iced coffee',
    replaceBeforePublicLaunch: true,
  },
  {
    filename: 'menu-wrap.webp',
    publicPath: '/images/menu-wrap.webp',
    placement: 'Menu Wraps card',
    source: 'Generated illustrative food photography following IMAGE-GENERATION-BRIEFS.md',
    approvalStatus: 'illustrative-demo',
    altText: 'Illustrative grilled vegetable wrap halves with red chilli dip',
    replaceBeforePublicLaunch: true,
  },
  {
    filename: 'menu-pasta.webp',
    publicPath: '/images/menu-pasta.webp',
    placement: 'Menu Pasta card, Gallery',
    source: 'Generated illustrative food photography following IMAGE-GENERATION-BRIEFS.md',
    approvalStatus: 'illustrative-demo',
    altText: 'Illustrative creamy spiced penne pasta bowl with herbs',
    replaceBeforePublicLaunch: true,
  },
  {
    filename: 'menu-fries.webp',
    publicPath: '/images/menu-fries.webp',
    placement: 'Menu Cafe Bites card, Gallery',
    source: 'Generated illustrative food photography following IMAGE-GENERATION-BRIEFS.md',
    approvalStatus: 'illustrative-demo',
    altText: 'Illustrative crispy peri-style loaded fries in dark ceramic bowl',
    replaceBeforePublicLaunch: true,
  },
  {
    filename: 'menu-iced-coffee.webp',
    publicPath: '/images/menu-iced-coffee.webp',
    placement: 'Menu Cold Beverages card, Gallery',
    source: 'Generated illustrative food photography following IMAGE-GENERATION-BRIEFS.md',
    approvalStatus: 'illustrative-demo',
    altText: 'Illustrative tall glass of iced coffee with condensation',
    replaceBeforePublicLaunch: true,
  },
  {
    filename: 'menu-cappuccino.webp',
    publicPath: '/images/menu-cappuccino.webp',
    placement: 'Menu Coffee card, About, Gallery',
    source: 'Generated illustrative food photography following IMAGE-GENERATION-BRIEFS.md',
    approvalStatus: 'illustrative-demo',
    altText: 'Illustrative hot cappuccino in terracotta ceramic cup',
    replaceBeforePublicLaunch: true,
  },
  {
    filename: 'menu-paneer.webp',
    publicPath: '/images/menu-paneer.webp',
    placement: 'Menu Starters card, Gallery',
    source: 'Generated illustrative food photography following IMAGE-GENERATION-BRIEFS.md',
    approvalStatus: 'illustrative-demo',
    altText: 'Illustrative grilled paneer tikka platter with charred peppers',
    replaceBeforePublicLaunch: true,
  },
  {
    filename: 'menu-sandwich.webp',
    publicPath: '/images/menu-sandwich.webp',
    placement: 'Menu Sandwiches card, Gallery',
    source: 'Generated illustrative food photography following IMAGE-GENERATION-BRIEFS.md',
    approvalStatus: 'illustrative-demo',
    altText: 'Illustrative toasted grilled cafe club sandwich on wooden board',
    replaceBeforePublicLaunch: true,
  },
  {
    filename: 'lifestyle-hangout.webp',
    publicPath: '/images/lifestyle-hangout.webp',
    placement: 'Homepage Vibe preview, About, Reservation sidebar, Gallery',
    source: 'Generated illustrative lifestyle scene following IMAGE-GENERATION-BRIEFS.md',
    approvalStatus: 'illustrative-demo',
    altText: 'Illustrative scene of young adults conversing over coffee at an outdoor cafe table',
    replaceBeforePublicLaunch: true,
  },
  {
    filename: 'celebration-table.webp',
    publicPath: '/images/celebration-table.webp',
    placement: 'Celebrations page, Homepage Social Occasions, Gallery',
    source: 'Generated illustrative lifestyle scene following IMAGE-GENERATION-BRIEFS.md',
    approvalStatus: 'illustrative-demo',
    altText: 'Illustrative sunlit cafe table with shared wraps, fries, pasta and coffees',
    replaceBeforePublicLaunch: true,
  },
];
