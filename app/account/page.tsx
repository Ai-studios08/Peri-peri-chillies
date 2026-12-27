import Link from 'next/link';
import React from 'react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AccountDashboard } from '@/components/account/AccountDashboard';
import { getCurrentSession } from '@/lib/auth/session';
import { listReservationsForUser } from '@/lib/repositories/reservations';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'My Account & Bookings',
  robots: { index: false, follow: false },
};

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = Math.max(1, Math.min(100000, Math.floor(Number((await searchParams).page)) || 1));
  const session = await getCurrentSession();
  if (!session) {
    redirect('/login?next=/account');
  }

  const reservations = await listReservationsForUser(session.user.id, page);

  return (
    <>
    <AccountDashboard key={page}
      initialUser={{
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
        phoneE164: session.user.phoneE164,
        role: session.user.role,
      }}
      initialReservations={reservations.slice(0, 25)}
    />
    {(page > 1 || reservations.length > 25) && (
      <nav aria-label="Booking history" className="mb-8 flex justify-center gap-6 font-bold text-chilli">
        {page > 1 && <Link href={'/account?page=' + (page - 1)}>Newer bookings</Link>}
        {reservations.length > 25 && <Link href={'/account?page=' + (page + 1)}>Older bookings</Link>}
      </nav>
    )}
    </>
  );
}
