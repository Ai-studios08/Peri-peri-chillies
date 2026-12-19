import React from 'react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AuthShell } from '@/components/auth/AuthShell';
import { LoginForm } from '@/components/auth/LoginForm';
import { safeNextPath } from '@/lib/auth/redirect';
import { getCurrentSession } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Sign in',
  robots: { index: false, follow: false },
};

interface LoginPageProps {
  searchParams: Promise<{ next?: string | string[] }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const nextRaw = typeof params.next === 'string' ? params.next : undefined;
  const session = await getCurrentSession();

  if (session) {
    const fallback = session.user.role === 'admin' ? '/admin' : '/account';
    redirect(nextRaw ? safeNextPath(nextRaw, fallback) : fallback);
  }

  return (
    <AuthShell
      eyebrow="Account Access"
      title="Welcome back."
      subtitle="Sign in with your Perii Chillies account email and password."
    >
      <LoginForm nextParam={nextRaw} />
    </AuthShell>
  );
}
