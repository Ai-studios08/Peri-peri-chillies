'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Clock, ExternalLink, Instagram, MapPin, Phone } from 'lucide-react';
import { BrandLockup } from '@/components/brand/BrandLogo';
import { businessConfig, navigationLinks } from '@/config/business';

export interface FooterCafeSettings {
  phoneDisplay: string;
  phoneE164: string;
  hoursDisplay: string;
  tagline: string;
  secondaryTagline: string;
  demoMode: boolean;
}

export function SiteFooter({ settings }: { settings?: FooterCafeSettings }) {
  const pathname = usePathname();
  if (pathname.startsWith('/admin')) {
    return null;
  }

  const year = new Date().getFullYear();
  const phoneDisplay = settings?.phoneDisplay ?? businessConfig.phoneDisplay;
  const phoneE164 = settings?.phoneE164 ?? businessConfig.phoneE164;
  const hoursDisplay = settings?.hoursDisplay ?? businessConfig.hours.display;
  const tagline = settings?.tagline ?? businessConfig.tagline;
  const secondaryTagline =
    settings?.secondaryTagline ?? businessConfig.secondaryTagline;
  const demoMode = settings?.demoMode ?? businessConfig.demoMode;

  return (
    <footer className="border-t border-charcoal bg-charcoal text-cream">
      <div className="mx-auto max-w-[1240px] px-4 pt-12 pb-24 sm:px-6 md:pb-14 lg:px-10 lg:pt-16 lg:pb-16">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-12">
          {/* Brand column */}
          <div className="lg:col-span-4">
            <Link href="/" className="inline-block rounded-lg">
              <BrandLockup variant="light-on-dark" />
            </Link>
            <p className="mt-4 max-w-sm text-base font-medium text-warm-white">
              {tagline}
            </p>
            <p className="mt-2 max-w-sm text-sm text-cream/75">
              {secondaryTagline} Your neighbourhood cafe hangout inside Food Park Ashiyana, Lucknow.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href="/reservation"
                className="inline-flex min-h-[44px] items-center rounded-lg bg-chilli px-4 py-2.5 text-sm font-semibold text-warm-white transition hover:bg-chilli-dark"
              >
                Book a Table
              </Link>
              <a
                href={businessConfig.instagram.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-cream/25 px-4 py-2.5 text-sm font-medium text-cream transition hover:border-cream/60 hover:bg-white/5"
              >
                <Instagram className="h-4 w-4" aria-hidden="true" />
                <span>{businessConfig.instagram.handle}</span>
              </a>
            </div>
          </div>

          {/* Navigation column */}
          <div className="lg:col-span-3">
            <h2 className="font-display text-sm font-bold tracking-wider text-cream/70 uppercase">
              Explore
            </h2>
            <ul className="mt-4 space-y-2.5">
              {navigationLinks.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="inline-block py-0.5 text-sm text-cream/85 transition hover:text-warm-white hover:underline"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  href="/reservation"
                  className="inline-block py-0.5 text-sm font-medium text-[#F58C80] transition hover:text-warm-white hover:underline"
                >
                  Table Reservation
                </Link>
              </li>
            </ul>
          </div>

          {/* Visit & Contact column */}
          <div className="lg:col-span-5">
            <h2 className="font-display text-sm font-bold tracking-wider text-cream/70 uppercase">
              Visit Perii Chillies – Ashiyana
            </h2>
            <ul className="mt-4 space-y-3.5 text-sm text-cream/85">
              <li className="flex items-start gap-3">
                <MapPin
                  className="mt-0.5 h-4 w-4 shrink-0 text-paprika"
                  aria-hidden="true"
                />
                <div>
                  <p>{businessConfig.address}</p>
                  <a
                    href={businessConfig.maps.directionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-flex items-center gap-1 font-medium text-[#F58C80] hover:underline"
                  >
                    <span>Get Google Maps Directions</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
              </li>
              <li className="flex items-center gap-3">
                <Clock
                  className="h-4 w-4 shrink-0 text-paprika"
                  aria-hidden="true"
                />
                <span>{hoursDisplay}</span>
              </li>
              <li className="flex items-center gap-3">
                <Phone
                  className="h-4 w-4 shrink-0 text-paprika"
                  aria-hidden="true"
                />
                <a
                  href={`tel:${phoneE164}`}
                  className="font-medium text-warm-white hover:underline"
                >
                  {phoneDisplay}
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-4 border-t border-cream/15 pt-6 text-xs text-cream/70 sm:flex-row sm:items-center sm:justify-between md:pr-44">
          <div className="space-y-1">
            <p>
              © {year} {businessConfig.fullName}. All rights reserved.
            </p>
            {demoMode && (
              <p className="text-cream/60">
                Private proposal demo — illustrative visuals & draft items await final owner confirmation before public launch.
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-5">
            <Link href="/privacy" className="hover:text-warm-white hover:underline">
              Privacy Policy
            </Link>
            <Link
              href="/reservation-terms"
              className="hover:text-warm-white hover:underline"
            >
              Reservation Terms
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
