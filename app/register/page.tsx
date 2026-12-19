import React from 'react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AuthShell } from '@/components/auth/AuthShell';
import { RegisterForm } from '@/components/auth/RegisterForm';
import { safeNextPath } from '@/lib/auth/redirect';
import { getCurrentSession } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Create Account',
  robots: { index: false, follow: false },
};

interface RegisterPageProps {
  searchParams: Promise<{ next?: string | string[] }>;
}

export default async function RegisterPage({ searchParams }: RegisterPageProps) {
  const params = await searchParams;
  const nextRaw = typeof params.next === 'string' ? params.next : undefined;
  const session = await getCurrentSession();

  if (session) {
    redirect(nextRaw ? safeNextPath(nextRaw, '/account') : '/account');
  }

  return (
    <AuthShell
      eyebrow="Customer Sign-Up"
      title="Create your account."
      subtitle="Save and track your table reservation and celebration requests in one place."
    >
      <RegisterForm nextParam={nextRaw} />
    </AuthShell>
  );
}
