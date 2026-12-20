'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSignOut } from '@/components/auth/useSignOut';
import { usePathname } from 'next/navigation';
import {
  BellRing,
  CalendarCheck,
  ExternalLink,
  HelpCircle,
  History,
  Images,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Table2,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { BrandLockup } from '@/components/brand/BrandLogo';

const ALL_NAV = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true, adminOnly: false },
  { href: '/admin/reservations', label: 'Booking Diary', icon: CalendarCheck, adminOnly: false },
  { href: '/admin/tables', label: 'Tables & Hours', icon: Table2, adminOnly: false },
  { href: '/admin/menu', label: 'Menu & CSV', icon: UtensilsCrossed, adminOnly: true },
  { href: '/admin/gallery', label: 'Gallery & Media', icon: Images, adminOnly: true },
  { href: '/admin/faqs', label: 'FAQs', icon: HelpCircle, adminOnly: true },
  { href: '/admin/notifications', label: 'Outbox', icon: BellRing, adminOnly: true },
  { href: '/admin/settings', label: 'Settings & Policies', icon: Settings, adminOnly: true },
  { href: '/admin/users', label: 'Users & Roles', icon: Users, adminOnly: true },
  { href: '/admin/audit-logs', label: 'Audit Log', icon: History, adminOnly: true },
] as const;

interface AdminShellProps {
  adminName: string;
  adminEmail: string;
  role: 'customer' | 'staff' | 'admin';
  children: React.ReactNode;
}

export function AdminShell({ adminName, adminEmail, role, children }: AdminShellProps) {
  const pathname = usePathname();
  const drawerRef = useRef<HTMLDialogElement>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { signingOut, signOutError, handleSignOut } = useSignOut('/login');

  const navItems = role === 'admin' ? ALL_NAV : ALL_NAV.filter((i) => !i.adminOnly);

  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname.startsWith(href);

  const openDrawer = () => {
    if (drawerRef.current && !drawerRef.current.open) {
      drawerRef.current.showModal();
      setDrawerOpen(true);
    }
  };

  const closeDrawer = () => {
    if (drawerRef.current?.open) {
      drawerRef.current.close();
    }
    setDrawerOpen(false);
  };

  useEffect(() => {
    closeDrawer();
  }, [pathname]);

  useEffect(() => {
    const dialog = drawerRef.current;
    if (!dialog) return;
    const desktop = window.matchMedia('(min-width: 64rem)');
    const closeOnDesktop = () => {
      if (desktop.matches && dialog.open) dialog.close();
    };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, []);

  const navContent = (onNavigate?: () => void) => (
    <nav aria-label="Admin navigation" className="space-y-1">
      {navItems.map((item) => {
        const Icon = item.icon;
        const active = isActive(item.href, 'exact' in item ? item.exact : false);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? 'page' : undefined}
            className={`flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-medium transition ${
              active
                ? 'bg-chilli font-semibold text-warm-white shadow-xs'
                : 'text-cream/85 hover:bg-white/10 hover:text-warm-white'
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-dvh w-full bg-cream">
      <aside className="sticky top-0 hidden h-dvh w-[clamp(15rem,17.5vw,18rem)] shrink-0 flex-col justify-between overflow-y-auto bg-charcoal p-4 text-cream lg:flex">
        <div className="space-y-5">
          <Link href="/admin" className="inline-block rounded-lg">
            <BrandLockup variant="light-on-dark" compact />
          </Link>
          <div className="rounded-xl bg-white/5 px-3 py-2 text-xs text-cream/80">
            <p className="font-semibold text-warm-white">
              {role === 'admin' ? 'Admin Console' : 'Booking Diary'} · {adminName}
            </p>
            <p className="truncate">{adminEmail}</p>
          </div>
          {navContent()}
        </div>

        <div className="mt-6 space-y-2 border-t border-cream/15 pt-4">
          <Link
            href="/"
            className="flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-cream/20 px-3 py-2 text-xs font-semibold text-cream hover:bg-white/10"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            <span>View Public Site</span>
          </Link>
          {signOutError && <p role="alert" className="text-sm text-cream">{signOutError}</p>}
          <button
            type="button"
            disabled={signingOut}
            onClick={handleSignOut}
            className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold text-warm-white hover:bg-chilli disabled:opacity-60"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-border bg-charcoal px-3.5 py-2.5 text-cream lg:hidden">
          <Link href="/admin" className="rounded-md">
            <BrandLockup variant="light-on-dark" compact />
          </Link>
          <button
            type="button"
            onClick={openDrawer}
            aria-label="Open admin menu"
            aria-expanded={drawerOpen}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-cream/20 bg-white/10 text-warm-white"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        <div className="admin-workspace w-full flex-1">
          {children}
        </div>
      </div>

      <dialog
        ref={drawerRef}
        aria-label="Admin navigation drawer"
        onClose={() => setDrawerOpen(false)}
        className="cafe-drawer"
        onClick={(e) => {
          if (e.target === drawerRef.current) closeDrawer();
        }}
      >
        <div className="ml-auto flex h-full w-full max-w-sm flex-col justify-between overflow-y-auto overscroll-contain bg-charcoal p-5 text-cream shadow-2xl">
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <p className="font-display text-lg font-bold text-warm-white">
                {role === 'admin' ? 'Admin Menu' : 'Staff Diary'}
              </p>
              <button
                type="button"
                onClick={closeDrawer}
                aria-label="Close admin menu"
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-cream/20 text-warm-white"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            {navContent(closeDrawer)}
          </div>
          <div className="mt-6 space-y-2 border-t border-cream/15 pt-4">
            <Link href="/" onClick={closeDrawer} className="flex min-h-[42px] items-center justify-center rounded-xl border border-cream/20 text-xs font-semibold text-cream">
              View Public Site
            </Link>
            {signOutError && <p role="alert" className="text-sm text-cream">{signOutError}</p>}
            <button
              type="button"
              disabled={signingOut}
              onClick={handleSignOut}
              className="flex min-h-[42px] w-full items-center justify-center rounded-xl bg-chilli text-xs font-semibold text-warm-white"
            >
              {signingOut ? 'Signing out...' : 'Sign out'}
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
