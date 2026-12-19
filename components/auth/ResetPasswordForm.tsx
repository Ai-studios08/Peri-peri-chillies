'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Eye, EyeOff, KeyRound, Loader2 } from 'lucide-react';

interface ResetPasswordFormProps {
  token: string;
}

export function ResetPasswordForm({ token: legacyToken }: ResetPasswordFormProps) {
  const [token, setToken] = useState(legacyToken);
  useEffect(() => {
    const fragment = new URLSearchParams(window.location.hash.slice(1)).get('token');
    if (fragment) setToken(fragment);
    if (fragment || legacyToken) window.history.replaceState(null, '', window.location.pathname);
  }, [legacyToken]);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!token) {
    return (
      <div className="space-y-4">
        <p className="rounded-xl border border-chilli/30 bg-chilli/5 px-4 py-3 text-sm font-medium text-chilli">
          This password reset link is missing a token. Request a new reset link below.
        </p>
        <Link
          href="/forgot-password"
          className="inline-flex min-h-[46px] items-center justify-center rounded-xl bg-chilli px-5 py-2.5 text-sm font-semibold text-warm-white hover:bg-chilli-dark"
        >
          Request reset link
        </Link>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setDone(null);
    setIsSubmitting(true);

    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const payload = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        setError(payload.error || 'Could not reset password.');
        return;
      }
      setDone(payload.message || 'Password updated successfully.');
      setPassword('');
    } catch {
      setError('Network error while resetting password. Please retry.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <label
          htmlFor="reset-password"
          className="mb-1.5 block text-sm font-semibold text-charcoal"
        >
          New password
        </label>
        <div className="relative">
          <input
            id="reset-password"
            name="new-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={128}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
            className="min-h-[48px] w-full rounded-xl border border-border bg-cream/35 py-2.5 pr-12 pl-4 text-base text-charcoal focus:border-chilli focus:bg-warm-white focus:outline-none sm:text-sm"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute top-1/2 right-2 inline-flex min-h-[38px] min-w-[38px] -translate-y-1/2 items-center justify-center rounded-lg text-muted hover:bg-cream-deep hover:text-charcoal"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-chilli/30 bg-chilli/5 px-4 py-3 text-sm font-medium text-chilli">
          {error}
        </p>
      )}

      {done ? (
        <div className="space-y-4">
          <p
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-herb/30 bg-herb/10 px-4 py-3 text-sm text-charcoal"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-herb" aria-hidden="true" />
            <span>{done}</span>
          </p>
          <Link
            href="/login"
            className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-chilli px-5 py-3 text-sm font-bold text-warm-white hover:bg-chilli-dark"
          >
            Sign in with new password
          </Link>
        </div>
      ) : (
        <button
          type="submit"
          disabled={isSubmitting}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-chilli px-5 py-3 text-base font-bold text-warm-white shadow-sm transition hover:bg-chilli-dark disabled:opacity-60"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              <span>Updating password...</span>
            </>
          ) : (
            <>
              <KeyRound className="h-5 w-5" aria-hidden="true" />
              <span>Update password</span>
            </>
          )}
        </button>
      )}
    </form>
  );
}
