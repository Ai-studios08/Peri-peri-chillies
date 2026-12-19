export interface BusinessConfig {
  demoMode: boolean;
  allowDemoWhatsappPreview: boolean;
  businessName: string;
  outlet: string;
  fullName: string;
  category: string;
  address: string;
  shortAddress: string;
  phoneDisplay: string;
  phoneE164: string;
  phoneConfirmedByOwner: boolean;
  whatsappNumber: string;
  whatsappConfirmed: boolean;
  timezone: string;
  currency: 'INR';
  currencySymbol: string;
  hours: {
    days: string;
    opens: string;
    closes: string;
    display: string;
    confirmedByOwner: boolean;
  };
  booking: {
    intervalMinutes: number;
    demoLastArrival: string;
    lastArrivalConfirmed: boolean;
    liveAvailability: boolean;
  };
  ratingSnapshot: {
    rating: number;
    reviewCount: number;
    briefDate: string;
    source: string;
    currentVerified: boolean;
  };
  maps: {
    latitude: number;
    longitude: number;
    placeId: string;
    directionsUrl: string;
    embedUrl: string;
  };
  instagram: {
    url: string;
    handle: string;
    bioVerified: boolean;
    ownerConfirmed: boolean;
  };
  tagline: string;
  secondaryTagline: string;
  officialLogoApproved: boolean;
  menuApproved: boolean;
  menuPdfUrl: string | null;
  venuePhotosApproved: boolean;
  publicLaunchApproved: boolean;
  publicDomain: string | null;
}

export const businessConfig: BusinessConfig = {
  demoMode: true,
  allowDemoWhatsappPreview: true,
  businessName: 'Perii Chillies',
  outlet: 'Ashiyana',
  fullName: 'Perii Chillies – Ashiyana',
  category: 'Cafe',
  address:
    'Food Park Ashiyana, opposite NABARD, Sector H, LDA Colony, Lucknow, Uttar Pradesh 226012, India',
  shortAddress: 'Food Park Ashiyana, opposite NABARD, Sector H, LDA Colony, Lucknow',
  phoneDisplay: '+91 89350 93569',
  phoneE164: '+918935093569',
  phoneConfirmedByOwner: false,
  whatsappNumber: '918935093569',
  whatsappConfirmed: false,
  timezone: 'Asia/Kolkata',
  currency: 'INR',
  currencySymbol: '₹',
  hours: {
    days: 'Monday – Sunday',
    opens: '09:00',
    closes: '23:00',
    display: 'Daily, 9:00 AM – 11:00 PM',
    confirmedByOwner: false,
  },
  booking: {
    intervalMinutes: 30,
    demoLastArrival: '22:30',
    lastArrivalConfirmed: false,
    liveAvailability: false,
  },
  ratingSnapshot: {
    rating: 4.9,
    reviewCount: 53,
    briefDate: '2026-11-28',
    source: 'uploaded project brief',
    currentVerified: false,
  },
  maps: {
    latitude: 26.7918085,
    longitude: 80.9044779,
    placeId: 'ChIJ7WSQuKn9mzkR4E5bPfk0zV4',
    directionsUrl:
      'https://www.google.com/maps/dir/?api=1&destination=26.7918085%2C80.9044779&destination_place_id=ChIJ7WSQuKn9mzkR4E5bPfk0zV4',
    embedUrl:
      'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3561.5124036224142!2d80.9019029793457!3d26.7918085!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x399bfda9b89064ed%3A0x5ecd34f93d5b4ee0!2sPERII%20CHILLIES%20-%20ASHIYANA!5e0!3m2!1sen!2sin!4v1795858842174!5m2!1sen!2sin',
  },
  instagram: {
    url: 'https://www.instagram.com/periichilliescafe/',
    handle: '@periichilliescafe',
    bioVerified: false,
    ownerConfirmed: false,
  },
  tagline: 'A little spice. A lot of vibe.',
  secondaryTagline: 'Good Food. Fiery Flavours. Better Vibes.',
  officialLogoApproved: false,
  menuApproved: false,
  menuPdfUrl: null,
  venuePhotosApproved: false,
  publicLaunchApproved: false,
  publicDomain: null,
};

export const navigationLinks = [
  { href: '/', label: 'Home' },
  { href: '/about', label: 'Our Vibe' },
  { href: '/menu', label: 'Menu' },
  { href: '/gallery', label: 'Gallery' },
  { href: '/celebrations', label: 'Celebrations' },
  { href: '/contact', label: 'Find Us' },
] as const;

export const reviewThemes = [
  {
    title: 'Flavorful food & good taste',
    summary:
      'Guests repeatedly praise the freshly prepared food and bold, comforting flavours across visits.',
  },
  {
    title: 'Coffee worth lingering over',
    summary:
      'Reviewers highlight the coffee as a standout — ideal for quiet catch-ups and relaxed afternoon dates.',
  },
  {
    title: 'Open-air Ashiyana seating',
    summary:
      'Visitors appreciate the breezy open-air seating inside Food Park Ashiyana, opposite NABARD.',
  },
  {
    title: 'Friendly, cooperative staff',
    summary:
      'Patrons note the warm, attentive hospitality — including smooth hosting for casual group gatherings and kitty parties.',
  },
] as const;
