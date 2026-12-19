import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CalendarCheck,
  HelpCircle,
  Images,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { StatusPill } from '@/components/admin/StatusPill';
import { listAuditLogs } from '@/lib/audit';
import { requireAdminPageSession } from '@/lib/auth/page-guard';
import { formatDateForDisplay, getTodayKolkataDateString } from '@/lib/date-time';
import {
  getAdminOverviewStats,
  listAllReservations,
} from '@/lib/repositories/reservations';

export const dynamic = 'force-dynamic';

export default async function AdminOverviewPage() {
  const session = await requireAdminPageSession('/admin');
  if (!session) {
    return null;
  }

  const todayIST = getTodayKolkataDateString();
  const stats = getAdminOverviewStats(todayIST);
  const recentPending = listAllReservations({ status: 'pending' }).slice(0, 6);
  const recentLogs = listAuditLogs(6);

  const cards = [
    {
      label: 'Pending Requests',
      value: stats.pendingReservations,
      href: '/admin/reservations',
      icon: CalendarCheck,
      tone: stats.pendingReservations > 0 ? 'text-chilli bg-chilli/10' : 'text-coffee bg-cream-deep',
    },
    {
      label: 'Today / Upcoming Guests',
      value: stats.upcomingGuests,
      href: '/admin/reservations',
      icon: Users,
      tone: 'text-herb bg-herb/15',
    },
    {
      label: 'Menu Items (Approved / Total)',
      value: `${stats.approvedMenuItems} / ${stats.totalMenuItems}`,
      href: '/admin/menu',
      icon: UtensilsCrossed,
      tone: 'text-coffee bg-cream-deep',
    },
    {
      label: 'Gallery & FAQs',
      value: `${stats.totalGalleryPhotos} / ${stats.publishedFaqs}`,
      href: '/admin/gallery',
      icon: Images,
      tone: 'text-paprika bg-paprika/15',
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-[0.14em] text-chilli uppercase">
            Perii Chillies – Ashiyana
          </p>
          <h1 className="font-display mt-1 text-3xl font-extrabold text-charcoal">
            Admin Overview
          </h1>
          <p className="mt-1 text-sm text-muted">
            Today (IST): {formatDateForDisplay(todayIST)} · Active accounts: {stats.activeUsers}
          </p>
        </div>

        <Link
          href="/admin/reservations"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-chilli px-4 py-2 text-sm font-semibold text-warm-white hover:bg-chilli-dark"
        >
          <span>Review Reservations</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              href={card.href}
              className="group rounded-2xl border border-border bg-warm-white p-5 shadow-2xs transition hover:border-coffee/40 hover:shadow-sm"
            >
              <span
                className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${card.tone}`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="mt-4 font-display text-3xl font-extrabold text-charcoal">
                {card.value}
              </p>
              <p className="mt-1 text-sm font-medium text-muted group-hover:text-charcoal">
                {card.label}
              </p>
            </Link>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Pending Reservations */}
        <section className="rounded-2xl border border-border bg-warm-white p-5 shadow-2xs lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-charcoal">
              Pending Requests
            </h2>
            <Link
              href="/admin/reservations"
              className="text-xs font-semibold text-chilli hover:underline"
            >
              View all
            </Link>
          </div>

          {recentPending.length === 0 ? (
            <p className="mt-6 rounded-xl bg-cream/60 px-4 py-8 text-center text-sm text-muted">
              No pending reservation requests right now.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-border/70">
              {recentPending.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3"
                >
                  <div>
                    <p className="font-semibold text-charcoal">
                      {item.name}{' '}
                      <span className="font-mono text-xs text-muted">
                        ({item.referenceCode})
                      </span>
                    </p>
                    <p className="text-xs text-muted">
                      {formatDateForDisplay(item.reservationDate)} at{' '}
                      {item.arrivalTimeLabel} · {item.guests} guest(s) · {item.occasion}
                    </p>
                  </div>
                  <StatusPill status={item.status} />
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Recent Audit Trail */}
        <section className="rounded-2xl border border-border bg-warm-white p-5 shadow-2xs lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-charcoal">
              Recent Activity
            </h2>
            <Link
              href="/admin/audit-logs"
              className="text-xs font-semibold text-chilli hover:underline"
            >
              Full log
            </Link>
          </div>

          {recentLogs.length === 0 ? (
            <p className="mt-6 text-sm text-muted">No audit events recorded yet.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {recentLogs.map((log) => (
                <li
                  key={log.id}
                  className="rounded-xl border border-border/70 bg-cream/40 px-3.5 py-2.5 text-xs"
                >
                  <p className="font-semibold text-charcoal">{log.action}</p>
                  <p className="mt-0.5 text-muted">{log.summary}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Quick Actions */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Link
          href="/admin/menu"
          className="flex min-h-[52px] items-center justify-between rounded-xl border border-border bg-warm-white px-4 py-3 text-sm font-semibold text-charcoal hover:border-chilli/40"
        >
          <span className="inline-flex items-center gap-2">
            <UtensilsCrossed className="h-4 w-4 text-chilli" aria-hidden="true" />
            Manage Menu & Prices
          </span>
          <ArrowRight className="h-4 w-4 text-muted" aria-hidden="true" />
        </Link>
        <Link
          href="/admin/faqs"
          className="flex min-h-[52px] items-center justify-between rounded-xl border border-border bg-warm-white px-4 py-3 text-sm font-semibold text-charcoal hover:border-chilli/40"
        >
          <span className="inline-flex items-center gap-2">
            <HelpCircle className="h-4 w-4 text-chilli" aria-hidden="true" />
            Update FAQs
          </span>
          <ArrowRight className="h-4 w-4 text-muted" aria-hidden="true" />
        </Link>
        <Link
          href="/admin/users"
          className="flex min-h-[52px] items-center justify-between rounded-xl border border-border bg-warm-white px-4 py-3 text-sm font-semibold text-charcoal hover:border-chilli/40"
        >
          <span className="inline-flex items-center gap-2">
            <Users className="h-4 w-4 text-chilli" aria-hidden="true" />
            Manage Users & Roles
          </span>
          <ArrowRight className="h-4 w-4 text-muted" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
