import React from 'react';
import type { Metadata } from 'next';
import { AuthShell } from '@/components/auth/AuthShell';
import { ForgotPasswordForm } from '@/components/auth/ForgotPasswordForm';

export const metadata: Metadata = {
  title: 'Reset Password',
  robots: { index: false, follow: false },
};

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      eyebrow="Account Recovery"
      title="Forgot your password?"
      subtitle="Enter your email address and we will prepare a single-use password reset link valid for 30 minutes."
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
