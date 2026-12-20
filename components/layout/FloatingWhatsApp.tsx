'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { MessageCircle } from 'lucide-react';

export function FloatingWhatsApp({
  whatsappUrl,
}: {
  whatsappUrl?: string | null;
}) {
  const pathname = usePathname();

  if (
    !whatsappUrl || ['/', '/celebrations', '/reservation'].includes(pathname) ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/account') ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/register') ||
    pathname.startsWith('/forgot-password') ||
    pathname.startsWith('/reset-password') ||
    pathname.startsWith('/reservations/receipt')
  ) {
    return null;
  }

  return (
    <a
      href={whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with Perii Chillies on WhatsApp (does not save a booking)"
      className="fixed right-3 bottom-4 z-30 hidden size-12 items-center justify-center rounded-full bg-whatsapp text-sm font-semibold text-warm-white shadow-lg transition hover:bg-whatsapp-dark focus-visible:outline-charcoal md:inline-flex"
    >
      <MessageCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
      <span className="sr-only">WhatsApp</span>
    </a>
  );
}
