import React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  CalendarCheck,
  Table2,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { StatusPill } from '@/components/admin/StatusPill';
import { listAuditLogs } from '@/lib/audit';
import { requireAdminPageSession } from '@/lib/auth/page-guard';
import { hasPermission } from '@/lib/auth/permissions';
import { getActiveBookingPolicy } from '@/lib/booking/inventory';
import { listReservationsPaginated } from '@/lib/booking/service';
import { formatDateForDisplay, getTodayKolkataDateString } from '@/lib/date-time';
import { getMailTransportStatus } from '@/lib/notifications/mailer';
import { getCafeSettings } from '@/lib/repositories/content';
import { getAdminOverviewStats } from '@/lib/repositories/reservations';

export const dynamic = 'force-dynamic';

export default async function AdminOverviewPage() {
  const session = await requireAdminPageSession('/admin', 'admin:access');
  if (!session) return null;

  const isAdmin = hasPermission(session.user.role, 'settings:manage');
  const todayIST = getTodayKolkataDateString();
  const stats = await getAdminOverviewStats(todayIST);
  const settings = await getCafeSettings();
  const policy = await getActiveBookingPolicy();
  const mail = getMailTransportStatus();
  const recentPending = (await listReservationsPaginated({ status: 'pending', page: 1, pageSize: 6 })).items;
  const recentLogs = isAdmin ? await listAuditLogs(6) : [];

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
      label: 'Active Tables',
      value: stats.activeTables,
      href: '/admin/tables',
      icon: Table2,
      tone: 'text-coffee bg-cream-deep',
    },
    ...(isAdmin
      ? [
          {
            label: 'Published Menu / Gallery',
            value: `${stats.approvedMenuItems} / ${stats.totalGalleryPhotos}`,
            href: '/admin/menu',
            icon: UtensilsCrossed,
            tone: 'text-paprika bg-paprika/15',
          },
          {
            label: 'Failed Emails',
            value: stats.failedNotifications,
            href: '/admin/notifications',
            icon: BellRing,
            tone: stats.failedNotifications > 0 ? 'text-chilli bg-chilli/10' : 'text-coffee bg-cream-deep',
          },
        ]
      : []),
  ];

  const warnings: string[] = [];
  if (!settings.whatsappConfirmed || !settings.whatsappNumber) {
    warnings.push('WhatsApp destination number is not yet confirmed in Settings — online booking remains active.');
  }
  if (!settings.inventoryEnabled || stats.activeTables === 0) {
    warnings.push('Physical table inventory is not yet active — online table submissions save as pending requests for manual review.');
  }
  if (isAdmin && !mail.configured) {
    warnings.push('No outbound email provider configured (set SMTP_HOST & EMAIL_FROM in server env).');
  }

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-[0.14em] text-chilli uppercase">
            Perii Chillies – Ashiyana
          </p>
          <h1 className="font-display mt-1 text-3xl font-extrabold text-charcoal">
            {isAdmin ? 'Admin Overview' : 'Staff Diary Overview'}
          </h1>
          <p className="mt-1 text-sm text-muted">
            Today (IST): {formatDateForDisplay(todayIST)} · Policy v{policy.version} ({policy.diningDurationMin}m + {policy.turnoverBufferMin}m buffer)
          </p>
        </div>

        <Link
          href="/admin/reservations"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-chilli px-4 py-2 text-sm font-semibold text-warm-white hover:bg-chilli-dark"
        >
          <span>Open Booking Diary</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      {warnings.length > 0 && (
        <div className="space-y-1.5 rounded-2xl border border-paprika/40 bg-paprika/10 p-4 text-xs text-[#7D2E0A]">
          <p className="flex items-center gap-1.5 font-bold">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" /> Operational setup reminders
          </p>
          <ul className="list-disc space-y-1 pl-5">
            {warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))]">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              href={card.href}
              className="group rounded-2xl border border-border bg-warm-white p-3.5 shadow-2xs transition last:odd:col-span-2 hover:border-coffee/40 sm:p-5 sm:last:odd:col-span-1"
            >
              <span className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${card.tone}`}>
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="mt-3 font-display text-3xl font-extrabold text-charcoal">{card.value}</p>
              <p className="mt-1 text-xs font-medium text-muted group-hover:text-charcoal">{card.label}</p>
            </Link>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className={`rounded-2xl border border-border bg-warm-white p-5 ${isAdmin ? 'xl:col-span-7' : 'xl:col-span-12'}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-charcoal">Pending Requests</h2>
            <Link href="/admin/reservations" className="text-xs font-semibold text-chilli hover:underline">
              Open diary
            </Link>
          </div>
          {recentPending.length === 0 ? (
            <p className="mt-5 rounded-xl bg-cream/60 px-4 py-8 text-center text-sm text-muted">
              No pending reservation requests right now.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-border/70">
              {recentPending.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <p className="font-semibold text-charcoal">
                      {item.name} <span className="font-mono text-xs text-muted">({item.referenceCode})</span>
                    </p>
                    <p className="text-xs text-muted">
                      {formatDateForDisplay(item.reservationDate)} at {item.arrivalTimeLabel} IST · {item.guests} guest(s) · {item.sourceChannel}
                    </p>
                  </div>
                  <StatusPill status={item.status} />
                </li>
              ))}
            </ul>
          )}
        </section>

        {isAdmin && (
          <section className="rounded-2xl border border-border bg-warm-white p-5 xl:col-span-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-charcoal">Recent Activity</h2>
              <Link href="/admin/audit-logs" className="text-xs font-semibold text-chilli hover:underline">
                Full log
              </Link>
            </div>
            {recentLogs.length === 0 ? (
              <p className="mt-5 text-sm text-muted">No audit events recorded yet.</p>
            ) : (
              <ul className="mt-4 space-y-2.5">
                {recentLogs.map((log) => (
                  <li key={log.id} className="rounded-xl border border-border/70 bg-cream/40 px-3.5 py-2 text-xs">
                    <p className="font-semibold text-charcoal">{log.action}</p>
                    <p className="mt-0.5 text-muted">{log.summary}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
