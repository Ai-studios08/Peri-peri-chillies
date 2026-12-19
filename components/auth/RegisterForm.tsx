'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Loader2, UserPlus } from 'lucide-react';
import { safeNextPath } from '@/lib/auth/redirect';

interface RegisterFormProps {
  nextParam?: string;
}

export function RegisterForm({ nextParam }: RegisterFormProps) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, phone, password }),
      });
      const payload = (await res.json()) as { error?: string };

      if (!res.ok) {
        setError(payload.error || 'Could not create your account. Please review your details.');
        return;
      }

      const destination = nextParam
        ? safeNextPath(nextParam, '/account')
        : '/account';
      router.push(destination);
      router.refresh();
    } catch {
      setError('Network error while creating your account. Please retry.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label
          htmlFor="reg-name"
          className="mb-1.5 block text-sm font-semibold text-charcoal"
        >
          Full name
        </label>
        <input
          id="reg-name"
          name="name"
          type="text"
          autoComplete="name"
          enterKeyHint="next"
          required
          minLength={2}
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your full name"
          className="min-h-[48px] w-full rounded-xl border border-border bg-cream/35 px-4 py-2.5 text-base text-charcoal placeholder:text-muted/70 focus:border-chilli focus:bg-warm-white focus:outline-none sm:text-sm"
        />
      </div>

      <div>
        <label
          htmlFor="reg-email"
          className="mb-1.5 block text-sm font-semibold text-charcoal"
        >
          Email address
        </label>
        <input
          id="reg-email"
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
        <label
          htmlFor="reg-phone"
          className="mb-1.5 block text-sm font-semibold text-charcoal"
        >
          Mobile number <span className="font-normal text-muted">(Optional)</span>
        </label>
        <div className="flex overflow-hidden rounded-xl border border-border bg-cream/35 focus-within:border-chilli focus-within:bg-warm-white">
          <span className="inline-flex items-center border-r border-border bg-cream-deep/60 px-3.5 text-sm font-semibold text-charcoal">
            +91
          </span>
          <input
            id="reg-phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            enterKeyHint="next"
            maxLength={12}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="10-digit Indian mobile"
            className="min-h-[48px] w-full bg-transparent px-3.5 py-2.5 text-base text-charcoal placeholder:text-muted/70 focus:outline-none sm:text-sm"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="reg-password"
          className="mb-1.5 block text-sm font-semibold text-charcoal"
        >
          Password
        </label>
        <div className="relative">
          <input
            id="reg-password"
            name="new-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            enterKeyHint="done"
            required
            minLength={8}
            maxLength={128}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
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
        <p className="mt-1 text-xs text-muted">
          Use at least 8 characters. Customer accounts cannot grant admin access.
        </p>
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
            <span>Creating account...</span>
          </>
        ) : (
          <>
            <UserPlus className="h-5 w-5" aria-hidden="true" />
            <span>Create account</span>
          </>
        )}
      </button>

      <p className="pt-1 text-center text-sm text-muted">
        Already have an account?{' '}
        <Link href="/login" className="font-semibold text-chilli hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
