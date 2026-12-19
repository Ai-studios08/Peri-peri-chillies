'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Loader2, Mail } from 'lucide-react';

export function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setIsSubmitting(true);

    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const payload = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setError(payload.error || 'Could not process request. Please try again.');
        return;
      }
      setMessage(
        payload.message ||
          'If an active account matches that email, a reset link has been prepared.',
      );
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <label
          htmlFor="forgot-email"
          className="mb-1.5 block text-sm font-semibold text-charcoal"
        >
          Account email address
        </label>
        <input
          id="forgot-email"
          name="email"
          type="email"
          autoComplete="username"
          spellCheck={false}
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="min-h-[48px] w-full rounded-xl border border-border bg-cream/35 px-4 py-2.5 text-base text-charcoal placeholder:text-muted/70 focus:border-chilli focus:bg-warm-white focus:outline-none sm:text-sm"
        />
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-chilli/30 bg-chilli/5 px-4 py-3 text-sm font-medium text-chilli">
          {error}
        </p>
      )}

      {message && (
        <p
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-herb/30 bg-herb/10 px-4 py-3 text-sm text-charcoal"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-herb" aria-hidden="true" />
          <span>{message}</span>
        </p>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
        className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-chilli px-5 py-3 text-base font-bold text-warm-white shadow-sm transition hover:bg-chilli-dark disabled:opacity-60"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            <span>Preparing reset link...</span>
          </>
        ) : (
          <>
            <Mail className="h-5 w-5" aria-hidden="true" />
            <span>Send reset instructions</span>
          </>
        )}
      </button>

      <p className="text-center text-sm text-muted">
        Remembered your password?{' '}
        <Link href="/login" className="font-semibold text-chilli hover:underline">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}
