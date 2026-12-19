'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  CalendarCheck,
  ExternalLink,
  HelpCircle,
  History,
  Images,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { BrandLockup } from '@/components/brand/BrandLogo';

const ADMIN_NAV = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/admin/reservations', label: 'Reservations', icon: CalendarCheck },
  { href: '/admin/menu', label: 'Menu Items', icon: UtensilsCrossed },
  { href: '/admin/gallery', label: 'Gallery', icon: Images },
  { href: '/admin/faqs', label: 'FAQs', icon: HelpCircle },
  { href: '/admin/settings', label: 'Cafe Settings', icon: Settings },
  { href: '/admin/users', label: 'Users & Roles', icon: Users },
  { href: '/admin/audit-logs', label: 'Audit Log', icon: History },
] as const;

interface AdminShellProps {
  adminName: string;
  adminEmail: string;
  children: React.ReactNode;
}

export function AdminShell({ adminName, adminEmail, children }: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const drawerRef = useRef<HTMLDialogElement>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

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
    const onClose = () => setDrawerOpen(false);
    dialog.addEventListener('close', onClose);
    return () => dialog.removeEventListener('close', onClose);
  }, []);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/login');
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  };

  const navContent = (onNavigate?: () => void) => (
    <nav aria-label="Admin navigation" className="space-y-1">
      {ADMIN_NAV.map((item) => {
        const Icon = item.icon;
        const active = isActive(item.href, 'exact' in item ? item.exact : false);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? 'page' : undefined}
            className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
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
      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-[260px] shrink-0 flex-col justify-between bg-charcoal p-5 text-cream lg:flex">
        <div className="space-y-6">
          <Link href="/admin" className="inline-block rounded-lg">
            <BrandLockup variant="light-on-dark" compact />
          </Link>
          <div className="rounded-xl bg-white/5 px-3 py-2 text-xs text-cream/80">
            <p className="font-semibold text-warm-white">Admin Console</p>
            <p className="truncate">{adminEmail}</p>
          </div>
          {navContent()}
        </div>

        <div className="space-y-2 border-t border-cream/15 pt-4">
          <Link
            href="/"
            className="flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-cream/20 px-3 py-2 text-xs font-semibold text-cream hover:bg-white/10"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            <span>View Public Site</span>
          </Link>
          <button
            type="button"
            disabled={signingOut}
            onClick={handleSignOut}
            className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold text-warm-white hover:bg-chilli disabled:opacity-60"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile/Tablet Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-charcoal px-4 py-3 text-cream lg:hidden">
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

        <div className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-[1220px]">{children}</div>
        </div>
      </div>

      {/* Mobile Admin Navigation Drawer */}
      <dialog
        ref={drawerRef}
        aria-label="Admin menu"
        className="cafe-drawer"
        onClick={(e) => {
          if (e.target === drawerRef.current) closeDrawer();
        }}
      >
        <div className="flex h-full w-full max-w-[300px] flex-col justify-between bg-charcoal p-5 text-cream shadow-2xl">
          <div className="space-y-5 overflow-y-auto">
            <div className="flex items-center justify-between border-b border-cream/15 pb-4">
              <span className="font-display text-base font-bold text-warm-white">
                {adminName}
              </span>
              <button
                type="button"
                onClick={closeDrawer}
                autoFocus
                aria-label="Close admin menu"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-cream/20 bg-white/10 text-warm-white"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            {navContent(closeDrawer)}
          </div>

          <div className="space-y-2 border-t border-cream/15 pt-4">
            <Link
              href="/"
              onClick={closeDrawer}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-cream/20 px-3 py-2 text-sm font-semibold text-cream hover:bg-white/10"
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              <span>View Public Site</span>
            </Link>
            <button
              type="button"
              disabled={signingOut}
              onClick={handleSignOut}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-chilli px-3 py-2 text-sm font-semibold text-warm-white hover:bg-chilli-dark disabled:opacity-60"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
