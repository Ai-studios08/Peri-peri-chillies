import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase, runMigrations } from './migrate.mjs';

const __filename = fileURLToPath(import.meta.url);

// Idempotent baseline content matching the existing verified business brief & illustrative demo assets.
// Contains NO user accounts, NO passwords, and NO fabricated menu prices.
const INITIAL_MENU = [
  {
    id: 'demo-wrap-peri',
    name: 'Grilled Peri-Style Veg Wrap',
    category: 'Wraps',
    description:
      'Char-grilled tortilla wrap filled with spiced roasted veggies, crisp greens and house chilli dip.',
    price_inr: null,
    diet: 'veg',
    image: '/images/menu-wrap.webp',
    alt: 'Illustrative grilled vegetable wrap halves served with red chilli dip on a wooden table',
    featured_on_home: 1,
    approved: 0,
    dietary_note: 'Illustrative demo item — confirm recipe & price with cafe',
    sort_order: 10,
  },
  {
    id: 'demo-pasta-creamy',
    name: 'Spiced Creamy Penne Pasta',
    category: 'Pasta',
    description:
      'Penne tossed in rich herb-and-chilli cream sauce finished with fresh garden herbs.',
    price_inr: null,
    diet: 'veg',
    image: '/images/menu-pasta.webp',
    alt: 'Illustrative creamy spiced penne pasta garnished with herbs and chilli flakes in a stoneware bowl',
    featured_on_home: 1,
    approved: 0,
    dietary_note: 'Illustrative demo item — confirm recipe & price with cafe',
    sort_order: 20,
  },
  {
    id: 'demo-fries-loaded',
    name: 'Loaded Peri-Style Fries',
    category: 'Cafe Bites',
    description:
      'Golden crisp fries dusted in chilli-spiced seasoning, drizzled with creamy dressing and herbs.',
    price_inr: null,
    diet: 'veg',
    image: '/images/menu-fries.webp',
    alt: 'Illustrative crispy peri-style loaded fries with creamy drizzle in a dark bowl',
    featured_on_home: 1,
    approved: 0,
    dietary_note: 'Illustrative demo item — confirm recipe & price with cafe',
    sort_order: 30,
  },
  {
    id: 'demo-iced-coffee',
    name: 'Classic Cafe Iced Coffee',
    category: 'Cold Beverages',
    description:
      'Chilled espresso layered over ice and cold milk for slow afternoon conversations.',
    price_inr: null,
    diet: 'veg',
    image: '/images/menu-iced-coffee.webp',
    alt: 'Illustrative tall glass of iced coffee with milk swirl and condensation on wood',
    featured_on_home: 1,
    approved: 0,
    dietary_note: 'Illustrative demo item — confirm recipe & price with cafe',
    sort_order: 40,
  },
  {
    id: 'demo-cappuccino',
    name: 'Hot Brewed Cappuccino',
    category: 'Coffee',
    description:
      'Freshly pulled espresso topped with velvety microfoam — a guest favourite mentioned in reviews.',
    price_inr: null,
    diet: 'veg',
    image: '/images/menu-cappuccino.webp',
    alt: 'Illustrative hot cappuccino with latte foam in a terracotta ceramic cup',
    featured_on_home: 1,
    approved: 0,
    dietary_note: 'Illustrative demo item — confirm recipe & price with cafe',
    sort_order: 50,
  },
  {
    id: 'demo-paneer-starter',
    name: 'Smoky Paneer Tikka Platter',
    category: 'Starters',
    description:
      'Charred paneer cubes with roasted bell peppers, crisp onions and fresh mint chutney.',
    price_inr: null,
    diet: 'veg',
    image: '/images/menu-paneer.webp',
    alt: 'Illustrative grilled paneer tikka cubes with charred peppers and mint chutney',
    featured_on_home: 1,
    approved: 0,
    dietary_note: 'Illustrative demo item — confirm recipe & price with cafe',
    sort_order: 60,
  },
  {
    id: 'demo-grilled-sandwich',
    name: 'Toasted Cafe Club Sandwich',
    category: 'Sandwiches',
    description:
      'Crisp golden-grilled sandwich layered with fresh crunch, melted cheese and spicy dip.',
    price_inr: null,
    diet: 'veg',
    image: '/images/menu-sandwich.webp',
    alt: 'Illustrative toasted grilled cafe sandwich cut diagonally on a wooden board',
    featured_on_home: 0,
    approved: 0,
    dietary_note: 'Illustrative demo item — confirm recipe & price with cafe',
    sort_order: 70,
  },
];

const INITIAL_GALLERY = [
  {
    id: 'gal-hero-spread',
    src: '/images/hero-cafe-spread.webp',
    alt: 'Illustrative cafe spread with grilled wrap halves, crispy fries, red chilli dip and iced coffee',
    caption: 'Grilled wraps, crisp fries & chilled coffee — illustrative demo styling',
    category: 'Food',
    width: 1376,
    height: 768,
    aspect_class: 'aspect-[16/10]',
    source_status: 'illustrative-demo',
    featured_on_home: 1,
    sort_order: 10,
  },
  {
    id: 'gal-cappuccino',
    src: '/images/menu-cappuccino.webp',
    alt: 'Illustrative hot cappuccino in an earthy ceramic cup on a sunlit wooden table',
    caption: 'Freshly poured cappuccino — illustrative demo visual',
    category: 'Coffee & Drinks',
    width: 1200,
    height: 896,
    aspect_class: 'aspect-[4/3]',
    source_status: 'illustrative-demo',
    featured_on_home: 1,
    sort_order: 20,
  },
  {
    id: 'gal-hangout',
    src: '/images/lifestyle-hangout.webp',
    alt: 'Illustrative lifestyle scene of friends talking over coffee at an outdoor sunlit table',
    caption: 'Unrushed afternoon catch-ups — illustrative lifestyle concept',
    category: 'Social Moments',
    width: 1264,
    height: 848,
    aspect_class: 'aspect-[3/2]',
    source_status: 'illustrative-demo',
    featured_on_home: 1,
    sort_order: 30,
  },
  {
    id: 'gal-pasta',
    src: '/images/menu-pasta.webp',
    alt: 'Illustrative creamy spiced penne pasta bowl with fresh herbs and chilli flakes',
    caption: 'Comforting spiced penne pasta — illustrative demo visual',
    category: 'Food',
    width: 1200,
    height: 896,
    aspect_class: 'aspect-[4/3]',
    source_status: 'illustrative-demo',
    featured_on_home: 1,
    sort_order: 40,
  },
  {
    id: 'gal-iced-coffee',
    src: '/images/menu-iced-coffee.webp',
    alt: 'Illustrative cold iced coffee with milk swirls and condensation on wood',
    caption: 'Iced coffee for warm Lucknow afternoons — illustrative demo visual',
    category: 'Coffee & Drinks',
    width: 1200,
    height: 896,
    aspect_class: 'aspect-[4/3]',
    source_status: 'illustrative-demo',
    featured_on_home: 0,
    sort_order: 50,
  },
  {
    id: 'gal-fries',
    src: '/images/menu-fries.webp',
    alt: 'Illustrative crispy peri-style loaded fries in a dark ceramic bowl',
    caption: 'Crispy loaded fries made for sharing — illustrative demo visual',
    category: 'Food',
    width: 1200,
    height: 896,
    aspect_class: 'aspect-[4/3]',
    source_status: 'illustrative-demo',
    featured_on_home: 0,
    sort_order: 60,
  },
  {
    id: 'gal-paneer',
    src: '/images/menu-paneer.webp',
    alt: 'Illustrative grilled paneer tikka platter with charred peppers and mint chutney',
    caption: 'Smoky grilled starter platter — illustrative demo visual',
    category: 'Food',
    width: 1200,
    height: 896,
    aspect_class: 'aspect-[4/3]',
    source_status: 'illustrative-demo',
    featured_on_home: 0,
    sort_order: 70,
  },
  {
    id: 'gal-celebrations',
    src: '/images/celebration-table.webp',
    alt: 'Illustrative group table spread with wraps, fries, pasta and coffees for sharing',
    caption: 'Group table spread for birthdays & reunions — illustrative demo visual',
    category: 'Social Moments',
    width: 1264,
    height: 848,
    aspect_class: 'aspect-[3/2]',
    source_status: 'illustrative-demo',
    featured_on_home: 0,
    sort_order: 80,
  },
  {
    id: 'gal-sandwich',
    src: '/images/menu-sandwich.webp',
    alt: 'Illustrative toasted grilled cafe club sandwich on a wooden board',
    caption: 'Toasted grilled sandwich & house dip — illustrative demo visual',
    category: 'Food',
    width: 1200,
    height: 896,
    aspect_class: 'aspect-[4/3]',
    source_status: 'illustrative-demo',
    featured_on_home: 0,
    sort_order: 90,
  },
];

const INITIAL_FAQS = [
  {
    id: 'location',
    question: 'Where is Perii Chillies – Ashiyana located?',
    answer:
      'We are located inside Food Park Ashiyana, opposite NABARD, Sector H, LDA Colony, Lucknow, Uttar Pradesh 226012, India.',
    sort_order: 10,
  },
  {
    id: 'hours',
    question: 'What are the cafe opening hours?',
    answer:
      'Recorded hours in the business brief are Monday to Sunday, 9:00 AM – 11:00 PM. Please call ahead to confirm on holidays.',
    sort_order: 20,
  },
  {
    id: 'booking',
    question: 'How does table reservation work?',
    answer:
      'Our reservation form saves your request and prepares a structured WhatsApp message with your date, time and group size. Your booking is confirmed once the cafe replies.',
    sort_order: 30,
  },
  {
    id: 'seating',
    question: 'Is open-air seating available?',
    answer:
      'Customer review themes in our brief mention open-air seating. You can request open-air seating on the reservation form, subject to availability at the cafe.',
    sort_order: 40,
  },
  {
    id: 'celebrations',
    question: 'Can we enquire for birthdays, kitty parties or group get-togethers?',
    answer:
      'Yes! Visit our Celebrations page or select your occasion in the reservation form to send your guest count and timing details directly to the cafe team.',
    sort_order: 50,
  },
  {
    id: 'menu-prices',
    question: 'Where can I check confirmed dine-in dishes and prices?',
    answer:
      'The digital menu currently displays illustrative demo items while the owner finalizes the confirmed dine-in menu and prices. Call +91 89350 93569 for today’s full availability.',
    sort_order: 60,
  },
];

export function seedDatabase(db) {
  const now = new Date().toISOString();
  db.exec('BEGIN IMMEDIATE;');
  try {
    const insertMenu = db.prepare(`
      INSERT OR IGNORE INTO menu_items (
        id, name, category, description, price_inr, diet, image, alt,
        featured_on_home, approved, dietary_note, sort_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const item of INITIAL_MENU) {
      insertMenu.run(
        item.id,
        item.name,
        item.category,
        item.description,
        item.price_inr,
        item.diet,
        item.image,
        item.alt,
        item.featured_on_home,
        item.approved,
        item.dietary_note,
        item.sort_order,
        now,
        now,
      );
    }

    const insertGallery = db.prepare(`
      INSERT OR IGNORE INTO gallery_photos (
        id, src, alt, caption, category, width, height, aspect_class,
        source_status, featured_on_home, sort_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const photo of INITIAL_GALLERY) {
      insertGallery.run(
        photo.id,
        photo.src,
        photo.alt,
        photo.caption,
        photo.category,
        photo.width,
        photo.height,
        photo.aspect_class,
        photo.source_status,
        photo.featured_on_home,
        photo.sort_order,
        now,
        now,
      );
    }

    const insertFaq = db.prepare(`
      INSERT OR IGNORE INTO faqs (
        id, question, answer, sort_order, is_published, created_at, updated_at
      ) VALUES (?, ?, ?, ?, 1, ?, ?)
    `);
    for (const faq of INITIAL_FAQS) {
      insertFaq.run(faq.id, faq.question, faq.answer, faq.sort_order, now, now);
    }

    db.prepare(`
      INSERT OR IGNORE INTO cafe_settings (
        id, hours_opens, hours_closes, hours_display, last_arrival, interval_minutes,
        phone_display, phone_e164, whatsapp_number, whatsapp_confirmed,
        allow_demo_whatsapp_preview, tagline, secondary_tagline,
        menu_approved, venue_photos_approved, official_logo_approved, demo_mode, updated_at
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      '09:00',
      '23:00',
      'Daily, 9:00 AM – 11:00 PM',
      '22:30',
      30,
      '+91 89350 93569',
      '+918935093569',
      '918935093569',
      0,
      1,
      'A little spice. A lot of vibe.',
      'Good Food. Fiery Flavours. Better Vibes.',
      0,
      0,
      0,
      1,
      now,
    );

    db.exec('COMMIT;');
  } catch (error) {
    db.exec('ROLLBACK;');
    throw error;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const { db, dbPath } = openDatabase();
  try {
    runMigrations(db);
    seedDatabase(db);
    console.log(`Seeded baseline cafe content idempotently at ${dbPath}`);
  } finally {
    db.close();
  }
}
