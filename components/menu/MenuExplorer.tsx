'use client';

import React, { useMemo, useRef, useState } from 'react';
import Image from '@/components/brand/CafeImage';
import Link from 'next/link';
import { FileText, Search, UtensilsCrossed, X } from 'lucide-react';
import { businessConfig } from '@/config/business';
import type { MenuCategory } from '@/data/menu';
import { MENU_CATEGORIES } from '@/data/menu';
import type { AdminMenuItem } from '@/lib/repositories/content';

interface MenuExplorerProps {
  items: AdminMenuItem[];
  phoneDisplay?: string;
  menuPdfUrl: string | null;
}

export function MenuExplorer({
  items,
  phoneDisplay = businessConfig.phoneDisplay,
  menuPdfUrl,
}: MenuExplorerProps) {
  const [selectedCategory, setSelectedCategory] = useState<'All' | MenuCategory>('All');
  const searchInput = useRef<HTMLInputElement>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const availableCategories = useMemo(() => {
    const present = new Set(items.map((item) => item.category));
    return MENU_CATEGORIES.filter((cat) => present.has(cat));
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const matchesCat =
        selectedCategory === 'All' || item.category === selectedCategory;
      const matchesQuery =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [items, selectedCategory, searchQuery]);

  const pdfLink = menuPdfUrl && (
    <a
      href={menuPdfUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg border border-border bg-warm-white px-4 py-2.5 text-sm font-semibold text-charcoal transition hover:bg-cream-deep"
    >
      <FileText className="h-4 w-4 text-chilli" aria-hidden="true" />
      <span>View Menu PDF</span>
    </a>
  );

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-border bg-warm-white px-4 py-9 text-center sm:p-12">
        <UtensilsCrossed className="mx-auto h-8 w-8 text-chilli" aria-hidden="true" />
        <h2 className="font-display mt-3 text-xl font-bold text-charcoal">
          {menuPdfUrl ? 'Our dine-in menu' : 'What’s on the menu today?'}
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted">
          {menuPdfUrl
            ? `Browse our menu in the PDF or call ${phoneDisplay} to check today’s selection.`
            : `Call the café for today’s dishes, prices and dietary options.`}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          {pdfLink}
          {!menuPdfUrl && (
            <a href={`tel:${phoneDisplay.replace(/[^+0-9]/g, '')}`}
              className="inline-flex min-h-[44px] items-center rounded-xl border border-border px-5 py-2 text-sm font-bold text-charcoal">
              Call {phoneDisplay}
            </a>
          )}
          <Link
            href="/reservation"
            className="inline-flex min-h-[44px] items-center rounded-xl bg-chilli px-5 py-2 text-sm font-bold text-warm-white"
          >
            Book a Table
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Search + PDF bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xl">
          <label htmlFor="menu-search" className="sr-only">
            Search menu items by dish name or category
          </label>
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            id="menu-search"
            ref={searchInput}
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search dishes or categories"
            className="min-h-[46px] w-full rounded-xl border border-border bg-warm-white py-2.5 pr-10 pl-10 text-sm text-charcoal placeholder:text-muted focus:border-chilli focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                searchInput.current?.focus();
              }}
              aria-label="Clear search"
              className="absolute top-1/2 right-0 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-md text-muted hover:bg-cream-deep hover:text-charcoal"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {pdfLink}
      </div>

      {/* Scrollable category filter pills */}
      <div
        role="group"
        aria-label="Menu categories"
        className="category-strip"
      >
        <button
          type="button"
          aria-pressed={selectedCategory === 'All'}
          onClick={() => setSelectedCategory('All')}
          className={`min-h-[44px] shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition ${
            selectedCategory === 'All'
              ? 'border-chilli bg-chilli text-warm-white shadow-xs'
              : 'border-border bg-warm-white text-charcoal hover:border-chilli/50'
          }`}
        >
          All ({items.length})
        </button>

        {availableCategories.map((category) => {
          const active = selectedCategory === category;
          return (
            <button
              key={category}
              type="button"
              aria-pressed={active}
              onClick={() => setSelectedCategory(category)}
              className={`min-h-[44px] shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition ${
                active
                  ? 'border-chilli bg-chilli text-warm-white shadow-xs'
                  : 'border-border bg-warm-white text-charcoal hover:border-chilli/50'
              }`}
            >
              {category}
            </button>
          );
        })}
      </div>

      <p className="sr-only" role="status">
        {filteredItems.length} {filteredItems.length === 1 ? 'dish' : 'dishes'} found
      </p>
      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-border bg-warm-white px-6 py-12 text-center">
          <p className="font-display text-lg font-bold text-charcoal">
            No dishes match &ldquo;{searchQuery}&rdquo;
          </p>
          <p className="mt-1.5 text-sm text-muted">
            Try clearing your search or switching to All categories.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('All');
            }}
            className="mt-5 inline-flex min-h-[44px] items-center rounded-lg bg-chilli px-5 py-2.5 text-sm font-semibold text-warm-white hover:bg-chilli-dark"
          >
            Reset Menu Filters
          </button>
        </div>
      ) : (
        <div className="grid gap-5 min-[35rem]:grid-cols-2 min-[55rem]:grid-cols-3 min-[75rem]:grid-cols-4 min-[100rem]:grid-cols-5 min-[125rem]:grid-cols-6">
          {filteredItems.map((item, index) => (
            <article
              key={item.id}
              className="group flex flex-col overflow-hidden rounded-xl border border-border bg-warm-white shadow-xs transition hover:border-coffee/40 hover:shadow-md"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-cream-deep">
                <Image
                  src={item.image}
                  defer={index > 0}
                  alt={item.alt}
                  fill
                  cap={960}
                  sizes="(min-width: 2000px) 16vw, (min-width: 1600px) 18vw, (min-width: 1200px) 23vw, (min-width: 880px) 30vw, (min-width: 560px) 46vw, calc(100vw - 32px)"
                  className="object-cover transition duration-500 group-hover:scale-[1.03]"
                />
              </div>

              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold tracking-wide text-coffee uppercase">
                    {item.category}
                  </span>
                  {item.diet !== 'unconfirmed' && (
                    <span
                      className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-charcoal/80"
                      title={item.diet === 'veg' ? 'Vegetarian' : 'Non-vegetarian'}
                    >
                      <span
                        aria-hidden="true"
                        className={`inline-flex h-3.5 w-3.5 items-center justify-center rounded-xs border ${
                          item.diet === 'veg'
                            ? 'border-herb'
                            : 'border-chilli'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            item.diet === 'veg' ? 'bg-herb' : 'bg-chilli'
                          }`}
                        />
                      </span>
                      <span>{item.diet === 'veg' ? 'Veg' : 'Non-Veg'}</span>
                    </span>
                  )}
                </div>

                <h2 className="font-display mt-2 text-lg font-bold leading-snug text-charcoal">
                  {item.name}
                </h2>

                <p className="mt-1.5 flex-1 text-sm leading-relaxed text-muted">
                  {item.description}
                </p>

                {item.allergenNotes && (
                  <p className="mt-1 text-xs text-coffee">
                    Allergens: {item.allergenNotes}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-between gap-x-2 border-t border-border/70 pt-1">
                  {item.priceINR !== null ? (
                    <span className="font-display text-base font-bold text-charcoal">
                      {businessConfig.currencySymbol}
                      {item.priceINR}
                    </span>
                  ) : (
                    <span className="text-xs font-semibold text-coffee">
                      Ask about today’s price
                    </span>
                  )}

                  <Link
                    href="/reservation"
                    aria-label={`Book table at Perii Chillies (${item.name})`}
                    className="inline-flex min-h-11 items-center text-sm font-semibold text-chilli hover:underline"
                  >
                    Book table
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
