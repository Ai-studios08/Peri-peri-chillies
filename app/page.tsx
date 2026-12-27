import React from 'react';
import type { Metadata } from 'next';
import Image from '@/components/brand/CafeImage';
import { EditorialPhoto } from '@/components/brand/EditorialPhoto';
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
  MessageCircle,
  PartyPopper,
  Trees,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { listServiceHours } from '@/lib/booking/inventory';
import { DAY_NAMES_LONG } from '@/lib/constants';
import { businessConfig } from '@/config/business';
import {
  getCafeSettings,
  getEditorialPhoto,
  getSiteContent,
  listPublicGalleryPhotos,
  listPublicMenuItems,
} from '@/lib/repositories/content';
import {
  buildPageMetadata,
  getValidatedSiteOrigin,
  serializeJsonLd,
} from '@/lib/seo';
import { buildGeneralWhatsAppEnquiryUrl } from '@/lib/whatsapp';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const photo = await getEditorialPhoto('hero');
  return buildPageMetadata({
    ogImagePath: photo?.src,
    title: 'Perii Chillies – Ashiyana | Food, Coffee & Table Bookings in Lucknow',
    description:
      'Visit Perii Chillies – Ashiyana inside Food Park Ashiyana, opposite NABARD, Lucknow. Book a table online or chat on WhatsApp, browse the menu and plan celebrations.',
    path: '/',
    useTitleTemplate: false,
  });
}

export default async function HomePage() {
  const siteOrigin = getValidatedSiteOrigin();
  const settings = await getCafeSettings();
  const content = await getSiteContent();
  const featuredMenu = await listPublicMenuItems({ featuredOnly: true, limit: 6 });
  const previewGallery = await listPublicGalleryPhotos({ featuredOnly: true, limit: 4 });
  const directWhatsappUrl = buildGeneralWhatsAppEnquiryUrl({
    whatsappNumber: settings.whatsappNumber,
    whatsappConfirmed: settings.whatsappConfirmed,
  });

  const photo = await getEditorialPhoto('hero');
  const structuredData = {
    ...(photo && siteOrigin ? { image: siteOrigin + photo.src } : {}),
    '@context': 'https://schema.org',
    '@type': 'CafeOrCoffeeShop',
    name: businessConfig.fullName,
    ...(siteOrigin
      ? {
          '@id': `${siteOrigin}/#cafe`,
          url: siteOrigin,
        }
      : {}),
    telephone: settings.phoneE164,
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
    openingHoursSpecification: (await listServiceHours()).filter(day => day.isOpen).map(day => ({
      '@type': 'OpeningHoursSpecification', dayOfWeek: DAY_NAMES_LONG[day.dayOfWeek],
      opens: day.opensLocal, closes: day.closesLocal,
    })),
    sameAs: [businessConfig.instagram.url],
  };

  return (
    <>
      {siteOrigin && settings.publicLaunchApproved && <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />}

      {/* HERO SECTION */}
      <section className="pt-4 pb-6 sm:py-7 lg:py-[clamp(2rem,3vw,3.25rem)]">
        <div className="site-shell">
          <div className="layout-gap grid items-center md:grid-cols-2 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
            <div className="min-w-0">
              <div className="hidden items-center gap-2 text-xs md:inline-flex font-bold tracking-[0.14em] text-coffee uppercase">
                <MapPin className="h-3.5 w-3.5 text-chilli" aria-hidden="true" />
                <span>{content.hero_eyebrow}</span>
              </div>

              <h1 className="font-display mt-1 max-w-[15ch] text-balance text-[clamp(2.125rem,10vw,3.75rem)] font-extrabold leading-[1.02] tracking-tight text-charcoal md:mt-3 md:text-[clamp(2.5rem,5vw,6.25rem)]">
                {content.hero_headline}
              </h1>

              <p className="mt-3 max-w-[52ch] text-base leading-relaxed text-charcoal/85 lg:text-lg 2xl:text-xl">
                {content.hero_body}
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-2 xl:gap-3">
                <Link
                  href="/reservation"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-chilli px-3 py-3 text-sm font-semibold lg:px-5 lg:text-base text-warm-white shadow-sm transition hover:bg-chilli-dark active:scale-[0.98]"
                >
                  <CalendarCheck className="h-5 w-5" aria-hidden="true" />
                  <span>Book online</span>
                </Link>

                {directWhatsappUrl && (
                  <a
                    href={directWhatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-whatsapp px-3 py-3 text-sm font-semibold lg:px-5 lg:text-base text-warm-white shadow-sm transition hover:bg-whatsapp-dark"
                  >
                    <MessageCircle className="h-5 w-5" aria-hidden="true" />
                    <span>WhatsApp</span>
                  </a>
                )}

                <Link
                  href="/menu"
                  className="hidden min-h-[48px] items-center justify-center gap-2 px-2 py-3 text-sm font-semibold sm:inline-flex md:hidden min-[72rem]:inline-flex text-chilli transition hover:border-chilli hover:bg-chilli/5"
                >
                  <UtensilsCrossed className="h-4 w-4" aria-hidden="true" />
                  <span>Explore Menu</span>
                </Link>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border pt-5 text-sm">
                <span className="font-semibold text-charcoal">{settings.hoursDisplay}</span>
                <span className="hidden text-border xl:inline" aria-hidden="true">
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

            <div className="relative -order-1 min-w-0 md:order-none md:self-stretch">
              <div className="relative h-full overflow-hidden rounded-2xl border border-border bg-warm-white shadow-lg md:min-h-[min(30vw,36rem)]">
                <EditorialPhoto
                  surface="hero"
                  className="aspect-[16/10] max-h-[40svh] w-full object-cover object-[75%_center] md:absolute md:inset-0 md:h-full md:max-h-none"
                  sizes="(min-width: 768px) 48vw, calc(100vw - 32px)"
                  priority
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* BRAND HIGHLIGHTS */}
      <section className="bg-chilli text-warm-white">
        <div className="site-shell py-6 lg:py-7">
          <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:gap-6 lg:grid-cols-4 2xl:gap-10">
            <div className="flex flex-col items-start gap-1.5 min-[30rem]:flex-row sm:gap-3">
              <Flame className="mt-0.5 h-5 w-5 shrink-0 text-cream" aria-hidden="true" />
              <div>
                <h2 className="font-display text-sm font-bold sm:text-base">Flavorful food</h2>
                <p className="mt-0.5 text-xs text-warm-white sm:text-sm">Freshly prepared plates and cafe bites.</p>
              </div>
            </div>
            <div className="flex flex-col items-start gap-1.5 min-[30rem]:flex-row sm:gap-3">
              <Coffee className="mt-0.5 h-5 w-5 shrink-0 text-cream" aria-hidden="true" />
              <div>
                <h2 className="font-display text-sm font-bold sm:text-base">Coffee & conversations</h2>
                <p className="mt-0.5 text-xs text-warm-white sm:text-sm">Hot and iced pours made for unhurried catch-ups.</p>
              </div>
            </div>
            <div className="flex flex-col items-start gap-1.5 min-[30rem]:flex-row sm:gap-3">
              <Trees className="mt-0.5 h-5 w-5 shrink-0 text-cream" aria-hidden="true" />
              <div>
                <h2 className="font-display text-sm font-bold sm:text-base">Open-air seating</h2>
                <p className="mt-0.5 text-xs text-warm-white sm:text-sm">Relaxed seating inside Food Park Ashiyana.</p>
              </div>
            </div>
            <div className="flex flex-col items-start gap-1.5 min-[30rem]:flex-row sm:gap-3">
              <HeartHandshake className="mt-0.5 h-5 w-5 shrink-0 text-cream" aria-hidden="true" />
              <div>
                <h2 className="font-display text-sm font-bold sm:text-base">Friendly hospitality</h2>
                <p className="mt-0.5 text-xs text-warm-white sm:text-sm">Warm service for dates, hangouts, and celebrations.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURED PUBLISHED MENU */}
      {featuredMenu.length > 0 && (
        <section className="section-space">
          <div className="site-shell">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs font-bold tracking-[0.16em] text-chilli uppercase">On the table</p>
                <h2 className="font-display mt-1.5 text-3xl font-extrabold tracking-tight text-charcoal sm:text-4xl">
                  Cafe favourites, served warm
                </h2>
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
                      defer
                      cap={1080}
                      sizes="(min-width: 1024px) calc(31vw - 16px), (min-width: 640px) calc(46.5vw - 12px), calc(100vw - 32px)"
                      className="object-cover transition duration-500 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="p-4 sm:p-5">
                    <div className="flex items-center justify-between text-xs font-semibold text-coffee uppercase">
                      <span>{item.category}</span>
                      {item.priceINR !== null && (
                        <span className="text-charcoal">
                          {businessConfig.currencySymbol}
                          {item.priceINR}
                        </span>
                      )}
                    </div>
                    <h3 className="font-display mt-1.5 text-lg font-bold text-charcoal">{item.name}</h3>
                    <p className="mt-1 text-sm text-muted">{item.description}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* OUR VIBE */}
      <section className="border-y border-border/80 bg-warm-white section-space">
        <div className="site-shell layout-gap grid items-center md:grid-cols-2">
          <div className="min-w-0">
            <div className="relative overflow-hidden rounded-2xl border border-border bg-cream">
              <EditorialPhoto defer surface="about" className="aspect-[3/2] w-full object-cover" sizes="(min-width: 768px) 46vw, calc(100vw - 32px)" />
            </div>
          </div>

          <div className="min-w-0">
            <p className="text-xs font-bold tracking-[0.16em] text-coffee uppercase">Modern Chilli Café</p>
            <h2 className="font-display mt-2 text-3xl font-extrabold tracking-tight text-charcoal sm:text-4xl">
              {content.vibe_heading}
            </h2>
            <p className="mt-4 max-w-[64ch] text-base leading-relaxed text-muted xl:text-lg">{content.vibe_body}</p>
            <p className="mt-3 text-sm font-medium text-charcoal">Sip. Spice. Socialise.</p>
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
      <section className="section-space">
        <div className="site-shell">
          <div className="max-w-2xl">
            <p className="text-xs font-bold tracking-[0.16em] text-chilli uppercase">Gather together</p>
            <h2 className="font-display mt-1.5 text-3xl font-extrabold tracking-tight text-charcoal sm:text-4xl">
              Good times deserve good food.
            </h2>
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-3">
            <div className="flex flex-col items-start rounded-xl border border-border bg-warm-white p-5 shadow-2xs xl:p-7">
              <Coffee className="h-6 w-6 text-coffee" aria-hidden="true" />
              <h3 className="font-display mt-4 text-xl font-bold text-charcoal">Coffee Dates</h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-muted 2xl:text-base">
                Cozy conversations, hot brews and chilled drinks without the rush.
              </p>
              <Link
                href="/reservation?occasion=coffee-date"
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-chilli hover:underline"
              >
                <span>Book a table</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="flex flex-col items-start rounded-xl border border-border bg-warm-white p-5 shadow-2xs xl:p-7">
              <Users className="h-6 w-6 text-paprika" aria-hidden="true" />
              <h3 className="font-display mt-4 text-xl font-bold text-charcoal">Friends&apos; Hangouts</h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-muted 2xl:text-base">
                Easy-to-share plates, snacks and breezy open-air evenings in Ashiyana.
              </p>
              <Link
                href="/reservation?occasion=friends-get-together"
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-chilli hover:underline"
              >
                <span>Plan a catch-up</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="flex flex-col items-start rounded-xl border border-chilli/25 bg-warm-white p-5 shadow-2xs xl:p-7">
              <PartyPopper className="h-6 w-6 text-chilli" aria-hidden="true" />
              <h3 className="font-display mt-4 text-xl font-bold text-charcoal">Group Celebrations</h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-muted 2xl:text-base">
                Birthdays, anniversaries, kitty parties and casual reunions — share your group size for confirmation.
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

      {/* APPROVED GALLERY PREVIEW */}
      {previewGallery.length > 0 && (
        <section className="border-t border-border/80 section-space">
          <div className="site-shell">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs font-bold tracking-[0.16em] text-coffee uppercase">Visual moodboard</p>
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
                  aria-label={`View gallery — ${photo.alt}`}
                  href="/gallery"
                  className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-border bg-cream-deep"
                >
                  <Image
                    src={photo.src}
                    alt={photo.alt}
                    fill
                    loading="lazy"
                    defer
                    cap={828}
                    sizes="(min-width: 768px) calc(23.25vw - 12px), calc(50vw - 24px)"
                    className="object-cover transition duration-500 group-hover:scale-105"
                  />
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* FINAL CONVERSION */}
      <section className="section-space bg-chilli text-warm-white">
        <div className="site-shell flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
          <div>
            <h2 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
              Good food. Great company. Your table awaits.
            </h2>
            <p className="mt-2 max-w-xl text-sm text-cream/90 sm:text-base">
              {businessConfig.shortAddress} · {settings.hoursDisplay}
            </p>
          </div>
          <div className="flex flex-wrap gap-3 lg:shrink-0">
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
