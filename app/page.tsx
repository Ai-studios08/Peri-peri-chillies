import React from 'react';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  CalendarCheck,
  Coffee,
  ExternalLink,
  Flame,
  HeartHandshake,
  Instagram,
  MapPin,
  PartyPopper,
  Star,
  Trees,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { ChilliAccent } from '@/components/brand/BrandLogo';
import { DemoBanner } from '@/components/sections/DemoBanner';
import { businessConfig, reviewThemes } from '@/config/business';
import {
  getCafeSettings,
  listGalleryPhotos,
  listPublicMenuItems,
} from '@/lib/repositories/content';
import {
  buildPageMetadata,
  getValidatedSiteOrigin,
  serializeJsonLd,
} from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  title: 'Perii Chillies Cafe | Food, Coffee & Good Vibes in Ashiyana, Lucknow',
  description:
    'A little spice. A lot of vibe. Visit Perii Chillies – Ashiyana at Food Park Ashiyana, opposite NABARD, Lucknow. Explore the menu, open-air seating and WhatsApp table reservations.',
  path: '/',
  useTitleTemplate: false,
});

export default function HomePage() {
  const siteOrigin = getValidatedSiteOrigin();
  const settings = getCafeSettings();
  const featuredMenu = listPublicMenuItems().filter((item) => item.featuredOnHome);

  const previewGallery = listGalleryPhotos()
    .filter((p) => p.featuredOnHome)
    .slice(0, 4);

  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'CafeOrCoffeeShop',
    name: businessConfig.fullName,
    ...(siteOrigin
      ? {
          '@id': `${siteOrigin}/#cafe`,
          url: siteOrigin,
          image: `${siteOrigin}/images/hero-cafe-spread.webp`,
        }
      : {}),
    telephone: settings.phoneE164,
    priceRange: '₹₹',
    hasMap: businessConfig.maps.directionsUrl,
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Food Park Ashiyana, opposite NABARD, Sector H, LDA Colony',
      addressLocality: 'Lucknow',
      addressRegion: 'UP',
      postalCode: '226012',
      addressCountry: 'IN',
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: businessConfig.maps.latitude,
      longitude: businessConfig.maps.longitude,
    },
    openingHoursSpecification: [
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: [
          'Monday',
          'Tuesday',
          'Wednesday',
          'Thursday',
          'Friday',
          'Saturday',
          'Sunday',
        ],
        opens: settings.hoursOpens,
        closes: settings.hoursCloses,
      },
    ],
    sameAs: [businessConfig.instagram.url],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />

      {/* HERO SECTION */}
      <section className="relative overflow-hidden pt-6 pb-8 sm:pt-10 lg:pt-12 lg:pb-12">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-10">
          {settings.demoMode && (
            <div className="mb-6">
              <DemoBanner
                show={settings.demoMode}
                message="Private design proposal for Perii Chillies – Ashiyana. Verified Google Places details are paired with illustrative demo food imagery until owner assets are confirmed."
              />
            </div>
          )}

          <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
            {/* Editorial Copy Side */}
            <div className="animate-soft-reveal lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-coffee/20 bg-warm-white px-3.5 py-1.5 text-xs font-bold tracking-[0.14em] text-coffee uppercase">
                <MapPin className="h-3.5 w-3.5 text-chilli" aria-hidden="true" />
                <span>Ashiyana · Lucknow</span>
              </div>

              <h1 className="font-display mt-5 text-[2.6rem] font-extrabold leading-[1.03] tracking-tight text-charcoal sm:text-6xl lg:text-[4.25rem]">
                A little{' '}
                <span className="relative inline-block -rotate-2 rounded-lg bg-chilli px-3 py-0.5 text-warm-white shadow-xs">
                  spice.
                </span>
                <br />
                A lot of vibe.
              </h1>

              <p className="mt-5 max-w-[52ch] text-base leading-relaxed text-charcoal/85 sm:text-lg">
                Coffee dates, delicious bites and conversations worth staying for. Discover your next favourite hangout in Ashiyana.
              </p>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <Link
                  href="/reservation"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-chilli px-6 py-3 text-base font-semibold text-warm-white shadow-sm transition hover:bg-chilli-dark active:scale-[0.98]"
                >
                  <CalendarCheck className="h-5 w-5" aria-hidden="true" />
                  <span>Book a Table</span>
                </Link>

                <Link
                  href="/menu"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 border-chilli/35 bg-warm-white px-6 py-3 text-base font-semibold text-chilli transition hover:border-chilli hover:bg-chilli/5"
                >
                  <UtensilsCrossed className="h-4 w-4" aria-hidden="true" />
                  <span>Explore Menu</span>
                </Link>
              </div>

              {/* Compact Verified Rating + Directions Link */}
              <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border pt-5 text-sm">
                <div className="inline-flex items-center gap-1.5 font-semibold text-charcoal">
                  <Star
                    className="h-4 w-4 fill-paprika text-paprika"
                    aria-hidden="true"
                  />
                  <span>
                    {businessConfig.ratingSnapshot.rating}/5 from{' '}
                    {businessConfig.ratingSnapshot.reviewCount} Google reviews
                  </span>
                </div>
                <span className="hidden text-border sm:inline" aria-hidden="true">
                  |
                </span>
                <a
                  href={businessConfig.maps.directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-chilli hover:underline"
                >
                  <span>Food Park Ashiyana · Directions</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>

            {/* Food Photography Side */}
            <div className="relative lg:col-span-6">
              <div className="relative overflow-hidden rounded-2xl border border-border bg-warm-white shadow-lg">
                <Image
                  src="/images/hero-cafe-spread.webp"
                  alt="Illustrative cafe table spread with grilled wraps, fries, red chilli dip and iced coffee"
                  width={1376}
                  height={768}
                  priority
                  fetchPriority="high"
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="aspect-[16/10] w-full object-cover sm:aspect-[16/9]"
                />
                <div className="flex items-center justify-between border-t border-border bg-warm-white/95 px-4 py-2.5 text-xs text-muted">
                  <span>{settings.hoursDisplay}</span>
                  <span>{settings.venuePhotosApproved ? 'Food Park Ashiyana' : 'Illustrative demo styling'}</span>
                </div>
              </div>

              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-4 -right-3 hidden rounded-full border border-border bg-cream p-2.5 shadow-sm lg:block"
              >
                <ChilliAccent className="h-9 w-9" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* BRAND HIGHLIGHTS BAND (Chilli Red) */}
      <section className="bg-chilli text-warm-white">
        <div className="mx-auto max-w-[1240px] px-4 py-7 sm:px-6 lg:px-10">
          <div className="grid grid-cols-2 gap-5 lg:grid-cols-4 lg:gap-8">
            <div className="flex items-start gap-3">
              <Flame className="mt-0.5 h-5 w-5 shrink-0 text-cream" aria-hidden="true" />
              <div>
                <h2 className="font-display text-sm font-bold sm:text-base">
                  Flavorful food
                </h2>
                <p className="mt-0.5 text-xs text-cream/80 sm:text-sm">
                  Freshly made bites with a signature kick.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Coffee className="mt-0.5 h-5 w-5 shrink-0 text-cream" aria-hidden="true" />
              <div>
                <h2 className="font-display text-sm font-bold sm:text-base">
                  Coffee & conversations
                </h2>
                <p className="mt-0.5 text-xs text-cream/80 sm:text-sm">
                  Hot & iced pours made for unhurried catch-ups.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Trees className="mt-0.5 h-5 w-5 shrink-0 text-cream" aria-hidden="true" />
              <div>
                <h2 className="font-display text-sm font-bold sm:text-base">
                  Open-air seating
                </h2>
                <p className="mt-0.5 text-xs text-cream/80 sm:text-sm">
                  Relaxed seating inside Food Park Ashiyana.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <HeartHandshake
                className="mt-0.5 h-5 w-5 shrink-0 text-cream"
                aria-hidden="true"
              />
              <div>
                <h2 className="font-display text-sm font-bold sm:text-base">
                  Friendly hospitality
                </h2>
                <p className="mt-0.5 text-xs text-cream/80 sm:text-sm">
                  Warm, welcoming service praised by locals.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURED MENU PREVIEW */}
      <section className="py-12 sm:py-16 lg:py-20">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-bold tracking-[0.16em] text-chilli uppercase">
                On the table
              </p>
              <h2 className="font-display mt-1.5 text-3xl font-extrabold tracking-tight text-charcoal sm:text-4xl">
                Cafe favourites, served warm
              </h2>
              <p className="mt-2 max-w-xl text-sm text-muted sm:text-base">
                {settings.menuApproved
                  ? 'Explore highlights from our dine-in menu.'
                  : 'Illustrative demo previews below — confirmed dishes and ₹ prices will appear once approved by the owner.'}
              </p>
            </div>

            <Link
              href="/menu"
              className="inline-flex min-h-[44px] items-center gap-2 self-start rounded-lg border border-chilli/35 bg-warm-white px-4 py-2.5 text-sm font-semibold text-chilli transition hover:bg-chilli hover:text-warm-white"
            >
              <span>View Full Menu</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featuredMenu.map((item) => (
              <article
                key={item.id}
                className="group overflow-hidden rounded-xl border border-border bg-warm-white shadow-xs transition hover:shadow-md"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-cream-deep">
                  <Image
                    src={item.image}
                    alt={item.alt}
                    fill
                    loading="lazy"
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className="object-cover transition duration-500 group-hover:scale-[1.03]"
                  />
                  {!item.approved && (
                    <span className="absolute top-2.5 left-2.5 rounded-md bg-charcoal/80 px-2.5 py-1 text-[11px] font-medium text-warm-white">
                      Illustrative Demo
                    </span>
                  )}
                </div>
                <div className="p-4 sm:p-5">
                  <div className="flex items-center justify-between text-xs font-semibold text-coffee uppercase">
                    <span>{item.category}</span>
                    {item.priceINR !== null ? (
                      <span className="text-charcoal">
                        {businessConfig.currencySymbol}
                        {item.priceINR}
                      </span>
                    ) : (
                      <span>Price on confirmation</span>
                    )}
                  </div>
                  <h3 className="font-display mt-1.5 text-lg font-bold text-charcoal">
                    {item.name}
                  </h3>
                  <p className="mt-1 text-sm text-muted">{item.description}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* OUR VIBE PREVIEW */}
      <section className="border-y border-border/80 bg-warm-white py-12 sm:py-16 lg:py-20">
        <div className="mx-auto grid max-w-[1240px] items-center gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-10">
          <div className="lg:col-span-6">
            <div className="relative overflow-hidden rounded-2xl border border-border bg-cream">
              <Image
                src="/images/lifestyle-hangout.webp"
                alt="Illustrative scene of friends talking over coffee at an outdoor wooden cafe table"
                width={1264}
                height={848}
                loading="lazy"
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="aspect-[3/2] w-full object-cover"
              />
              <span className="absolute bottom-3 left-3 rounded-md bg-charcoal/80 px-2.5 py-1 text-[11px] font-medium text-warm-white">
                Illustrative lifestyle visual
              </span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <p className="text-xs font-bold tracking-[0.16em] text-coffee uppercase">
              Modern Chilli Café
            </p>
            <h2 className="font-display mt-2 text-3xl font-extrabold tracking-tight text-charcoal sm:text-4xl">
              Come for the food. Stay for the vibe.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-muted">
              Set in Food Park Ashiyana opposite NABARD, Perii Chillies brings together comforting cafe plates, memorable coffee and warm, relaxed hospitality — whether you&apos;re dropping by for an afternoon catch-up or lingering past sunset.
            </p>
            <p className="mt-3 text-sm font-medium text-charcoal">
              Sip. Spice. Socialise.
            </p>
            <div className="mt-6">
              <Link
                href="/about"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-charcoal px-5 py-3 text-sm font-semibold text-warm-white transition hover:bg-coffee"
              >
                <span>Discover Our Vibe</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* SOCIAL OCCASIONS */}
      <section className="py-12 sm:py-16 lg:py-20">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-10">
          <div className="max-w-2xl">
            <p className="text-xs font-bold tracking-[0.16em] text-chilli uppercase">
              Gather together
            </p>
            <h2 className="font-display mt-1.5 text-3xl font-extrabold tracking-tight text-charcoal sm:text-4xl">
              Good times deserve good food.
            </h2>
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-3">
            <div className="rounded-xl border border-border bg-warm-white p-6 shadow-2xs">
              <Coffee className="h-6 w-6 text-coffee" aria-hidden="true" />
              <h3 className="font-display mt-4 text-xl font-bold text-charcoal">
                Coffee Dates
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Cozy conversations, hot brews and chilled drinks without the rush.
              </p>
              <Link
                href="/reservation?occasion=coffee-date"
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-chilli hover:underline"
              >
                <span>Request a table</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="rounded-xl border border-border bg-warm-white p-6 shadow-2xs">
              <Users className="h-6 w-6 text-paprika" aria-hidden="true" />
              <h3 className="font-display mt-4 text-xl font-bold text-charcoal">
                Friends&apos; Hangouts
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Easy-to-share plates, fries, wraps and breezy open-air evenings in Ashiyana.
              </p>
              <Link
                href="/reservation?occasion=friends-get-together"
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-chilli hover:underline"
              >
                <span>Plan a catch-up</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="rounded-xl border border-chilli/25 bg-warm-white p-6 shadow-2xs">
              <PartyPopper className="h-6 w-6 text-chilli" aria-hidden="true" />
              <h3 className="font-display mt-4 text-xl font-bold text-charcoal">
                Group Celebrations
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Birthdays, anniversaries, kitty parties and casual reunions — share your group size for cafe confirmation.
              </p>
              <Link
                href="/celebrations"
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-chilli hover:underline"
              >
                <span>Plan Your Celebration</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* VERIFIED RATING & PARAPHRASED REVIEW THEMES */}
      <section className="border-y border-border/80 bg-cream-deep/45 py-12 sm:py-16">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-warm-white px-3.5 py-1.5 text-sm font-bold text-charcoal shadow-2xs">
                <Star
                  className="h-4 w-4 fill-paprika text-paprika"
                  aria-hidden="true"
                />
                <span>
                  {businessConfig.ratingSnapshot.rating} / 5 Rating ·{' '}
                  {businessConfig.ratingSnapshot.reviewCount} Google Reviews
                </span>
              </div>
              <h2 className="font-display mt-3 text-2xl font-extrabold text-charcoal sm:text-3xl">
                What Ashiyana regulars appreciate most
              </h2>
            </div>
            <p className="text-xs text-muted">
              Summarized themes from the {businessConfig.ratingSnapshot.source} (no fabricated testimonials).
            </p>
          </div>

          <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {reviewThemes.map((theme) => (
              <div
                key={theme.title}
                className="rounded-xl border border-border bg-warm-white p-5"
              >
                <h3 className="font-display text-base font-bold text-charcoal">
                  {theme.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  {theme.summary}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* GALLERY PREVIEW */}
      <section className="py-12 sm:py-16 lg:py-20">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-bold tracking-[0.16em] text-coffee uppercase">
                Visual moodboard
              </p>
              <h2 className="font-display mt-1.5 text-3xl font-extrabold tracking-tight text-charcoal sm:text-4xl">
                A taste of the vibe.
              </h2>
            </div>

            <div className="flex flex-wrap gap-3">
              <a
                href={businessConfig.instagram.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-border bg-warm-white px-4 py-2 text-sm font-semibold text-charcoal hover:bg-cream-deep"
              >
                <Instagram className="h-4 w-4 text-chilli" aria-hidden="true" />
                <span>{businessConfig.instagram.handle}</span>
              </a>
              <Link
                href="/gallery"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-charcoal px-4 py-2 text-sm font-semibold text-warm-white hover:bg-coffee"
              >
                <span>View Gallery</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4">
            {previewGallery.map((photo) => (
              <Link
                key={photo.id}
                href="/gallery"
                className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-border bg-cream-deep"
              >
                <Image
                  src={photo.src}
                  alt={photo.alt}
                  fill
                  loading="lazy"
                  sizes="(max-width: 768px) 50vw, 25vw"
                  className="object-cover transition duration-500 group-hover:scale-105"
                />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* FINAL CHILLI-RED CONVERSION BAND */}
      <section className="bg-chilli py-14 text-warm-white sm:py-16">
        <div className="mx-auto flex max-w-[1240px] flex-col items-start justify-between gap-6 px-4 sm:px-6 lg:flex-row lg:items-center lg:px-10">
          <div>
            <h2 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
              Good food. Great company. Your table awaits.
            </h2>
            <p className="mt-2 max-w-xl text-sm text-cream/90 sm:text-base">
              {businessConfig.shortAddress} · {settings.hoursDisplay}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/reservation"
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-warm-white px-6 py-3 text-base font-bold text-chilli shadow-sm transition hover:bg-cream"
            >
              <CalendarCheck className="h-5 w-5" aria-hidden="true" />
              <span>Book a Table</span>
            </Link>
            <a
              href={businessConfig.maps.directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border-2 border-warm-white/50 px-5 py-3 text-base font-semibold text-warm-white transition hover:bg-white/10"
            >
              <MapPin className="h-5 w-5" aria-hidden="true" />
              <span>Get Directions</span>
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
