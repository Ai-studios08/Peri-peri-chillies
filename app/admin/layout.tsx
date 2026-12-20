import React from 'react';
import './admin.css';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ShieldAlert } from 'lucide-react';
import { AdminShell } from '@/components/admin/AdminShell';
import { hasPermission } from '@/lib/auth/permissions';
import { getCurrentSession } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Operations Console',
  robots: { index: false, follow: false },
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getCurrentSession();
  if (!session) {
    redirect('/login?next=/admin');
  }

  if (!hasPermission(session.user.role, 'admin:access')) {
    return (
      <section className="mx-auto flex min-h-[65dvh] max-w-[540px] flex-col items-center justify-center px-4 py-16 text-center">
        <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-chilli/10 text-chilli">
          <ShieldAlert className="h-7 w-7" aria-hidden="true" />
        </span>
        <h1 className="font-display mt-5 text-3xl font-extrabold text-charcoal">
          Admin access required
        </h1>
        <p className="mt-2 break-words text-sm leading-relaxed text-muted">
          Your account (<span className="break-all">{session.user.email}</span>) has the <strong>{session.user.role}</strong> role and cannot view or modify cafe administration records.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/account"
            className="inline-flex min-h-[44px] items-center rounded-xl bg-chilli px-5 py-2.5 text-sm font-semibold text-warm-white hover:bg-chilli-dark"
          >
            Go to My Bookings
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center rounded-xl border border-border bg-warm-white px-5 py-2.5 text-sm font-semibold text-charcoal hover:bg-cream-deep"
          >
            Back to Home
          </Link>
        </div>
      </section>
    );
  }

  return (
    <AdminShell
      adminName={session.user.name}
      adminEmail={session.user.email}
      role={session.user.role}
    >
      {children}
    </AdminShell>
  );
}
