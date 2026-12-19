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
