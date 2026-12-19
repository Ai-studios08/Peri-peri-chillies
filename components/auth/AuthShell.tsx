import React from 'react';
import Image from 'next/image';
import { BrandLockup } from '@/components/brand/BrandLogo';

interface AuthShellProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

export function AuthShell({ eyebrow, title, subtitle, children }: AuthShellProps) {
  return (
    <section className="mx-auto max-w-[1040px] px-4 py-8 sm:px-6 sm:py-12 lg:py-14">
      <div className="grid overflow-hidden rounded-3xl border border-border bg-warm-white shadow-sm lg:grid-cols-12">
        {/* Left editorial brand panel on desktop */}
        <div className="relative hidden flex-col justify-between bg-charcoal p-9 text-cream lg:col-span-5 lg:flex">
          <div>
            <BrandLockup variant="light-on-dark" />
            <h2 className="font-display mt-8 text-3xl font-extrabold leading-tight text-warm-white">
              A little spice. A lot of vibe.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-cream/80">
              Sign in to track your table reservations, manage celebration enquiries, or access cafe administration if authorized.
            </p>
          </div>

          <div className="mt-8 overflow-hidden rounded-2xl border border-cream/15">
            <Image
              src="/images/hero-cafe-spread.webp"
              alt="Illustrative cafe spread for Perii Chillies Ashiyana"
              width={1376}
              height={768}
              sizes="40vw"
              className="aspect-[16/10] w-full object-cover opacity-90"
            />
          </div>
        </div>

        {/* Form panel */}
        <div className="p-6 sm:p-9 lg:col-span-7 lg:p-11">
          <p className="text-xs font-bold tracking-[0.16em] text-chilli uppercase">
            {eyebrow}
          </p>
          <h1 className="font-display mt-2 text-3xl font-extrabold tracking-tight text-charcoal sm:text-4xl">
            {title}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">{subtitle}</p>

          <div className="mt-7">{children}</div>
        </div>
      </div>
    </section>
  );
}
