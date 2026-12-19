'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Loader2, LogIn } from 'lucide-react';
import { safeNextPath } from '@/lib/auth/redirect';

interface LoginFormProps {
  nextParam?: string;
}

export function LoginForm({ nextParam }: LoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const payload = (await res.json()) as {
        error?: string;
        user?: { role: 'customer' | 'staff' | 'admin' };
      };

      if (!res.ok || !payload.user) {
        setError(payload.error || 'Invalid email or password.');
        return;
      }

      const defaultTarget =
        payload.user.role === 'admin'
          ? '/admin'
          : payload.user.role === 'staff'
            ? '/admin/reservations'
            : '/account';
      const destination = nextParam
        ? safeNextPath(nextParam, defaultTarget)
        : defaultTarget;

      router.push(destination);
      router.refresh();
    } catch {
      setError('Unable to sign in right now. Please check your connection and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <label
          htmlFor="login-email"
          className="mb-1.5 block text-sm font-semibold text-charcoal"
        >
          Email address
        </label>
        <input
          id="login-email"
          name="email"
          type="email"
          autoComplete="username"
          spellCheck={false}
          enterKeyHint="next"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="min-h-[48px] w-full rounded-xl border border-border bg-cream/35 px-4 py-2.5 text-base text-charcoal placeholder:text-muted/70 focus:border-chilli focus:bg-warm-white focus:outline-none sm:text-sm"
        />
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <label
            htmlFor="login-password"
            className="block text-sm font-semibold text-charcoal"
          >
            Password
          </label>
          <Link
            href="/forgot-password"
            className="text-xs font-semibold text-chilli hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <div className="relative">
          <input
            id="login-password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            enterKeyHint="done"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            className="min-h-[48px] w-full rounded-xl border border-border bg-cream/35 py-2.5 pr-12 pl-4 text-base text-charcoal placeholder:text-muted/70 focus:border-chilli focus:bg-warm-white focus:outline-none sm:text-sm"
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
        <p
          role="alert"
          className="rounded-xl border border-chilli/30 bg-chilli/5 px-4 py-3 text-sm font-medium text-chilli"
        >
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
        className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-chilli px-5 py-3 text-base font-bold text-warm-white shadow-sm transition hover:bg-chilli-dark active:scale-[0.99] disabled:opacity-60"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            <span>Signing in...</span>
          </>
        ) : (
          <>
            <LogIn className="h-5 w-5" aria-hidden="true" />
            <span>Sign in</span>
          </>
        )}
      </button>

      <p className="pt-1 text-center text-sm text-muted">
        New to Perii Chillies?{' '}
        <Link
          href={nextParam ? `/register?next=${encodeURIComponent(safeNextPath(nextParam, '/account'))}` : '/register'}
          className="font-semibold text-chilli hover:underline"
        >
          Create a customer account
        </Link>
      </p>
    </form>
  );
}
