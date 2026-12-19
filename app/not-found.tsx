import React from 'react';
import Link from 'next/link';
import { CalendarCheck, Home, UtensilsCrossed } from 'lucide-react';
import { ChilliAccent } from '@/components/brand/BrandLogo';

export default function NotFound() {
  return (
    <section className="mx-auto flex min-h-[65dvh] max-w-[820px] flex-col items-center justify-center px-4 py-16 text-center sm:px-6">
      <div className="inline-flex items-center gap-2 rounded-full border border-chilli/20 bg-warm-white px-4 py-1.5 text-xs font-semibold tracking-wider text-chilli uppercase">
        <ChilliAccent className="h-5 w-5" />
        <span>404 · Page Not Found</span>
      </div>

      <h1 className="font-display mt-6 text-4xl font-extrabold tracking-tight text-charcoal sm:text-5xl">
        Oops! Things got a little spicy.
      </h1>

      <p className="mt-4 max-w-md text-base text-muted sm:text-lg">
        We could not find the page you were looking for. Head back to our Ashiyana cafe home, browse the menu, or request a table.
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-border bg-warm-white px-5 py-2.5 text-sm font-semibold text-charcoal transition hover:bg-cream-deep"
        >
          <Home className="h-4 w-4 text-chilli" aria-hidden="true" />
          <span>Back to Home</span>
        </Link>

        <Link
          href="/menu"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-chilli/30 bg-warm-white px-5 py-2.5 text-sm font-semibold text-chilli transition hover:bg-chilli/5"
        >
          <UtensilsCrossed className="h-4 w-4" aria-hidden="true" />
          <span>Explore Menu</span>
        </Link>

        <Link
          href="/reservation"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-chilli px-5 py-2.5 text-sm font-semibold text-warm-white shadow-sm transition hover:bg-chilli-dark"
        >
          <CalendarCheck className="h-4 w-4" aria-hidden="true" />
          <span>Book a Table</span>
        </Link>
      </div>
    </section>
  );
}
