export type DietType = 'veg' | 'non-veg' | 'unconfirmed';

export type MenuCategory =
  | 'Coffee'
  | 'Cold Beverages'
  | 'Wraps'
  | 'Pasta'
  | 'Sandwiches'
  | 'Cafe Bites'
  | 'Starters';

export interface MenuItem {
  id: string;
  name: string;
  category: MenuCategory;
  description: string;
  priceINR: number | null;
  diet: DietType;
  image: string;
  alt: string;
  featuredOnHome: boolean;
  approved: boolean;
  dietaryNote?: string;
}

export const MENU_CATEGORIES: readonly MenuCategory[] = [
  'Coffee',
  'Cold Beverages',
  'Wraps',
  'Pasta',
  'Sandwiches',
  'Cafe Bites',
  'Starters',
] as const;

export const menuItems: MenuItem[] = [
  {
    id: 'demo-wrap-peri',
    name: 'Grilled Peri-Style Veg Wrap',
    category: 'Wraps',
    description:
      'Char-grilled tortilla wrap filled with spiced roasted veggies, crisp greens and house chilli dip.',
    priceINR: null,
    diet: 'veg',
    image: '/images/menu-wrap.webp',
    alt: 'Illustrative grilled vegetable wrap halves served with red chilli dip on a wooden table',
    featuredOnHome: true,
    approved: false,
    dietaryNote: 'Illustrative demo item — confirm recipe & price with cafe',
  },
  {
    id: 'demo-pasta-creamy',
    name: 'Spiced Creamy Penne Pasta',
    category: 'Pasta',
    description:
      'Penne tossed in rich herb-and-chilli cream sauce finished with fresh garden herbs.',
    priceINR: null,
    diet: 'veg',
    image: '/images/menu-pasta.webp',
    alt: 'Illustrative creamy spiced penne pasta garnished with herbs and chilli flakes in a stoneware bowl',
    featuredOnHome: true,
    approved: false,
    dietaryNote: 'Illustrative demo item — confirm recipe & price with cafe',
  },
  {
    id: 'demo-fries-loaded',
    name: 'Loaded Peri-Style Fries',
    category: 'Cafe Bites',
    description:
      'Golden crisp fries dusted in chilli-spiced seasoning, drizzled with creamy dressing and herbs.',
    priceINR: null,
    diet: 'veg',
    image: '/images/menu-fries.webp',
    alt: 'Illustrative crispy peri-style loaded fries with creamy drizzle in a dark bowl',
    featuredOnHome: true,
    approved: false,
    dietaryNote: 'Illustrative demo item — confirm recipe & price with cafe',
  },
  {
    id: 'demo-iced-coffee',
    name: 'Classic Cafe Iced Coffee',
    category: 'Cold Beverages',
    description:
      'Chilled espresso layered over ice and cold milk for slow afternoon conversations.',
    priceINR: null,
    diet: 'veg',
    image: '/images/menu-iced-coffee.webp',
    alt: 'Illustrative tall glass of iced coffee with milk swirl and condensation on wood',
    featuredOnHome: true,
    approved: false,
    dietaryNote: 'Illustrative demo item — confirm recipe & price with cafe',
  },
  {
    id: 'demo-cappuccino',
    name: 'Hot Brewed Cappuccino',
    category: 'Coffee',
    description:
      'Freshly pulled espresso topped with velvety microfoam — a guest favourite mentioned in reviews.',
    priceINR: null,
    diet: 'veg',
    image: '/images/menu-cappuccino.webp',
    alt: 'Illustrative hot cappuccino with latte foam in a terracotta ceramic cup',
    featuredOnHome: true,
    approved: false,
    dietaryNote: 'Illustrative demo item — confirm recipe & price with cafe',
  },
  {
    id: 'demo-paneer-starter',
    name: 'Smoky Paneer Tikka Platter',
    category: 'Starters',
    description:
      'Charred paneer cubes with roasted bell peppers, crisp onions and fresh mint chutney.',
    priceINR: null,
    diet: 'veg',
    image: '/images/menu-paneer.webp',
    alt: 'Illustrative grilled paneer tikka cubes with charred peppers and mint chutney',
    featuredOnHome: true,
    approved: false,
    dietaryNote: 'Illustrative demo item — confirm recipe & price with cafe',
  },
  {
    id: 'demo-grilled-sandwich',
    name: 'Toasted Cafe Club Sandwich',
    category: 'Sandwiches',
    description:
      'Crisp golden-grilled sandwich layered with fresh crunch, melted cheese and spicy dip.',
    priceINR: null,
    diet: 'veg',
    image: '/images/menu-sandwich.webp',
    alt: 'Illustrative toasted grilled cafe sandwich cut diagonally on a wooden board',
    featuredOnHome: false,
    approved: false,
    dietaryNote: 'Illustrative demo item — confirm recipe & price with cafe',
  },
];

export function getVisibleMenuItems(options: {
  demoMode: boolean;
  menuApproved: boolean;
}): MenuItem[] {
  if (options.menuApproved) {
    return menuItems.filter((item) => item.approved);
  }
  if (options.demoMode) {
    return menuItems;
  }
  return [];
}
