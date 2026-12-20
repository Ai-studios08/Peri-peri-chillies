import React from 'react';
import { EditorialPhoto } from '@/components/brand/EditorialPhoto';
import { BrandLockup } from '@/components/brand/BrandLogo';

interface AuthShellProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

export function AuthShell({ eyebrow, title, subtitle, children }: AuthShellProps) {
  return (
    <section className="site-shell page-space">
      <div className="grid overflow-hidden rounded-2xl border border-border bg-warm-white shadow-sm lg:grid-cols-2">
        {/* Left editorial brand panel on desktop */}
        <div className="relative hidden flex-col justify-between gap-7 bg-charcoal p-[clamp(2rem,3vw,4rem)] text-cream lg:flex">
          <div>
            <BrandLockup variant="light-on-dark" />
            <h2 className="font-display mt-6 text-3xl font-extrabold leading-tight text-warm-white xl:text-4xl 2xl:text-5xl">
              A little spice. A lot of vibe.
            </h2>
            <p className="mt-3 max-w-[54ch] text-base leading-relaxed text-cream/85">
              Sign in to track your table reservations, manage celebration enquiries, or access cafe administration if authorized.
            </p>
          </div>

          <div className="relative min-h-[clamp(11rem,15vw,22rem)] flex-1 overflow-hidden rounded-2xl border border-cream/15">
            <EditorialPhoto surface="auth" className="absolute inset-0 h-full w-full object-cover opacity-90" sizes="(min-width: 1024px) 41vw, 1px" />
          </div>
        </div>

        {/* Form panel */}
        <div className="mx-auto w-full max-w-[40rem] self-center p-4 sm:p-8 xl:p-10">
          <p className="text-xs font-bold tracking-[0.16em] text-chilli uppercase">
            {eyebrow}
          </p>
          <h1 className="font-display mt-2 text-3xl font-extrabold tracking-tight text-charcoal sm:text-4xl">
            {title}
          </h1>
          <p className="mt-2 text-base leading-relaxed text-muted">{subtitle}</p>

          <div className="mt-7">{children}</div>
        </div>
      </div>
    </section>
  );
}
