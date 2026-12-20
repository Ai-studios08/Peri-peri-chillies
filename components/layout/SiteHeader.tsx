'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSignOut } from '@/components/auth/useSignOut';
import { usePathname } from 'next/navigation';
import {
  CalendarCheck,
  LogIn,
  LogOut,
  Menu,
  Phone,
  ShieldCheck,
  UserCircle2,
  X,
} from 'lucide-react';
import { BrandLockup } from '@/components/brand/BrandLogo';
import { businessConfig, navigationLinks } from '@/config/business';

export interface HeaderUserSummary {
  name: string;
  role: 'customer' | 'staff' | 'admin';
}

interface SiteHeaderProps {
  phoneE164: string;
  phoneDisplay: string;
  initialUser?: HeaderUserSummary | null;
  whatsappUrl?: string | null;
}

export function SiteHeader({
  phoneE164,
  phoneDisplay,
  initialUser: user = null,
  whatsappUrl = null,
}: SiteHeaderProps) {
  const pathname = usePathname();
  const drawerRef = useRef<HTMLDialogElement>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const { signingOut, signOutError, handleSignOut } = useSignOut();

  // Hide public header chrome on /admin where AdminShell provides its own navigation
  const isAdminArea = pathname.startsWith('/admin');

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname.startsWith(href);

  const openDrawer = () => {
    const dialog = drawerRef.current;
    if (!dialog) return;
    if (!dialog.open) {
      dialog.showModal();
      setIsDrawerOpen(true);
    }
  };

  const closeDrawer = () => {
    const dialog = drawerRef.current;
    if (dialog && dialog.open) {
      dialog.close();
    }
    setIsDrawerOpen(false);
  };

  useEffect(() => {
    closeDrawer();
  }, [pathname]);

  useEffect(() => {
    if (!isDrawerOpen) return;
    const desktop = window.matchMedia('(min-width: 70rem)');
    desktop.addEventListener('change', closeDrawer);
    return () => desktop.removeEventListener('change', closeDrawer);
  }, [isDrawerOpen]);

  if (isAdminArea) {
    return null;
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-cream/95 backdrop-blur-md">
      <div className="site-shell flex items-center justify-between gap-2 py-2 sm:py-3 xl:gap-4">
        <Link
          href="/"
          aria-label={`${businessConfig.fullName} home`}
          className="inline-flex min-w-0 rounded-lg py-0.5 transition-opacity hover:opacity-90"
        >
          <BrandLockup variant="dark-on-cream" compact />
        </Link>

        {/* Desktop navigation */}
        <nav aria-label="Primary" className="hidden items-center gap-0.5 min-[70rem]:flex 2xl:gap-2">
          {navigationLinks.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`relative shrink-0 whitespace-nowrap rounded-md px-2 py-3 text-sm font-medium transition-colors xl:px-3 2xl:text-base ${
                  active
                    ? 'font-semibold text-chilli'
                    : 'text-charcoal/85 hover:bg-cream-deep/60 hover:text-charcoal'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-3 bottom-1 h-0.5 rounded-full bg-chilli"
                  />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 xl:gap-2">
          {user ? (
            <div className="hidden items-center gap-1.5 sm:flex">
              {user.role === 'admin' || user.role === 'staff' ? (
                <Link
                  href="/admin"
                  className="inline-flex min-h-[44px] shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg border border-coffee/30 bg-charcoal px-2.5 py-2 text-xs font-semibold text-warm-white transition hover:bg-coffee xl:px-3"
                >
                  <ShieldCheck className="h-4 w-4 text-paprika" aria-hidden="true" />
                  <span>{user.role === 'staff' ? 'Diary' : 'Admin'}</span>
                </Link>
              ) : null}
              <Link
                href="/account"
                aria-current={pathname.startsWith('/account') ? 'page' : undefined}
                className={`inline-flex min-h-[44px] shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold transition xl:px-3 ${
                  pathname.startsWith('/account')
                    ? 'border-chilli bg-warm-white text-chilli'
                    : 'border-border bg-warm-white text-charcoal hover:bg-cream-deep'
                }`}
              >
                <UserCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="max-w-[72px] truncate xl:max-w-[96px]">{user.name.split(' ')[0]}</span>
              </Link>
            </div>
          ) : (
            <Link
              href="/login"
              aria-current={pathname === '/login' ? 'page' : undefined}
              className={`hidden min-h-[44px] shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg border px-3 py-2 text-[13px] font-semibold transition sm:inline-flex xl:text-sm ${
                pathname === '/login'
                  ? 'border-chilli bg-warm-white text-chilli'
                  : 'border-border bg-warm-white text-charcoal hover:bg-cream-deep'
              }`}
            >
              <LogIn className="h-4 w-4 shrink-0 text-chilli" aria-hidden="true" />
              <span>Sign in</span>
            </Link>
          )}

          <Link
            href="/reservation"
            className="hidden min-h-[44px] shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg bg-chilli px-3 py-2.5 text-[13px] font-semibold text-warm-white shadow-sm transition hover:bg-chilli-dark active:scale-[0.98] md:inline-flex xl:gap-2 xl:px-4 xl:text-sm"
          >
            <CalendarCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Book a Table</span>
          </Link>

          <button
            type="button"
            onClick={openDrawer}
            aria-label="Open navigation menu"
            aria-expanded={isDrawerOpen}
            aria-controls="mobile-nav-drawer"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-border bg-warm-white text-charcoal transition hover:bg-cream-deep min-[70rem]:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Native modal drawer for mobile/tablet navigation */}
      <dialog
        ref={drawerRef}
        id="mobile-nav-drawer"
        aria-label="Site navigation"
        className="cafe-drawer"
        onClose={() => setIsDrawerOpen(false)}
        onClick={(e) => {
          if (e.target === drawerRef.current) {
            closeDrawer();
          }
        }}
      >
        <div className="ml-auto flex h-full w-full max-w-sm flex-col overflow-y-auto overscroll-contain bg-cream p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] shadow-2xl">
          <div className="flex items-center justify-between border-b border-border pb-4">
            <Link href="/" onClick={closeDrawer} className="rounded-md">
              <BrandLockup variant="dark-on-cream" compact />
            </Link>
            <button
              type="button"
              onClick={closeDrawer}
              autoFocus
              aria-label="Close navigation menu"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-border bg-warm-white text-charcoal hover:bg-cream-deep"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <nav aria-label="Mobile" className="mt-4 flex-1">
            <ul className="space-y-1">
              {navigationLinks.map((item) => {
                const active = isActive(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={closeDrawer}
                      aria-current={active ? 'page' : undefined}
                      className={`flex min-h-[44px] items-center justify-between rounded-lg px-4 py-2 text-base font-medium transition ${
                        active
                          ? 'border-l-4 border-chilli bg-warm-white font-semibold text-chilli shadow-xs'
                          : 'text-charcoal hover:bg-cream-deep/70'
                      }`}
                    >
                      <span>{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>

            <div className="mt-4 space-y-1 border-t border-border pt-4">
              {user ? (
                <>
                  <p className="wrap-anywhere px-4 pb-1 text-xs font-semibold text-muted">
                    Signed in as {user.name}
                  </p>
                  <Link
                    href="/account"
                    onClick={closeDrawer}
                    className="flex min-h-[44px] items-center gap-2.5 rounded-lg px-4 py-2 text-sm font-semibold text-charcoal hover:bg-cream-deep/70"
                  >
                    <UserCircle2 className="h-4 w-4 text-chilli" aria-hidden="true" />
                    <span>My Account & Bookings</span>
                  </Link>
                  {(user.role === 'admin' || user.role === 'staff') && (
                    <Link
                      href="/admin"
                      onClick={closeDrawer}
                      className="flex min-h-[44px] items-center gap-2.5 rounded-lg bg-charcoal px-4 py-2 text-sm font-semibold text-warm-white hover:bg-coffee"
                    >
                      <ShieldCheck className="h-4 w-4 text-paprika" aria-hidden="true" />
                      <span>{user.role === 'staff' ? 'Booking Diary' : 'Admin Dashboard'}</span>
                    </Link>
                  )}
                  <button
                    type="button"
                    disabled={signingOut}
                    onClick={handleSignOut}
                    className="flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-4 py-2 text-left text-sm font-semibold text-chilli hover:bg-cream-deep/70 disabled:opacity-60"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
                  </button>
                  {signOutError && (
                    <p role="alert" className="px-4 text-sm text-chilli">
                      {signOutError}
                    </p>
                  )}
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2 px-1">
                  <Link
                    href="/login"
                    onClick={closeDrawer}
                    className="flex min-h-[44px] items-center justify-center rounded-lg border border-border bg-warm-white px-3 py-2 text-sm font-semibold text-charcoal hover:bg-cream-deep"
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/register"
                    onClick={closeDrawer}
                    className="flex min-h-[44px] items-center justify-center rounded-lg border border-chilli/30 bg-warm-white px-3 py-2 text-sm font-semibold text-chilli hover:bg-cream-deep"
                  >
                    Create account
                  </Link>
                </div>
              )}
            </div>
          </nav>

          <div className="mt-4 space-y-2 border-t border-border pt-4">
            <Link
              href="/reservation"
              onClick={closeDrawer}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-chilli px-4 py-2.5 text-base font-semibold text-warm-white shadow-sm hover:bg-chilli-dark"
            >
              <CalendarCheck className="h-5 w-5" aria-hidden="true" />
              <span>Book a Table</span>
            </Link>
            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={closeDrawer}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-whatsapp px-4 py-2 text-sm font-semibold text-warm-white hover:bg-whatsapp-dark"
              >
                <span>Chat on WhatsApp</span>
              </a>
            )}
            <a
              href={`tel:${phoneE164}`}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-border bg-warm-white px-4 py-2 text-sm font-semibold text-charcoal hover:bg-cream-deep"
            >
              <Phone className="h-4 w-4 text-chilli" aria-hidden="true" />
              <span>Call {phoneDisplay}</span>
            </a>
          </div>
        </div>
      </dialog>
    </header>
  );
}
