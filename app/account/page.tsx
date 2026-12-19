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

export default async function AccountPage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect('/login?next=/account');
  }

  const reservations = listReservationsForUser(session.user.id);

  return (
    <AccountDashboard
      initialUser={{
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
        phoneE164: session.user.phoneE164,
        role: session.user.role,
      }}
      initialReservations={reservations}
    />
  );
}
