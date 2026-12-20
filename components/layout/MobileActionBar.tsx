'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  CalendarCheck,
  MapPin,
  MessageCircle,
  Phone,
  UtensilsCrossed,
} from 'lucide-react';
import { businessConfig } from '@/config/business';

export function MobileActionBar({
  phoneE164,
  whatsappUrl,
}: {
  phoneE164?: string;
  whatsappUrl?: string | null;
}) {
  const pathname = usePathname();
  if (pathname.startsWith('/admin')) {
    return null;
  }
  const isReservation = pathname === '/reservation';
  const isMenu = pathname.startsWith('/menu');
  const tel = phoneE164 ?? businessConfig.phoneE164;

  return (
    <nav
      aria-label="Quick actions"
      className="mobile-actions fixed inset-x-0 bottom-0 z-40 border-t border-border bg-charcoal text-warm-white shadow-[0_-4px_20px_rgba(33,25,22,0.18)] md:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div
        className={`grid items-stretch ${whatsappUrl ? 'grid-cols-5' : 'grid-cols-4'}`}
      >
        <a
          href={`tel:${tel}`}
          className="flex min-h-[54px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium text-cream/90 transition active:bg-white/10"
        >
          <Phone className="h-4 w-4 text-paprika" aria-hidden="true" />
          <span>Call</span>
        </a>

        <Link
          href="/menu"
          aria-current={isMenu ? 'page' : undefined}
          className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium transition active:bg-white/10 ${
            isMenu ? 'font-semibold text-[#F58C80]' : 'text-cream/90'
          }`}
        >
          <UtensilsCrossed className="h-4 w-4" aria-hidden="true" />
          <span>Menu</span>
        </Link>

        <Link
          href="/reservation"
          aria-current={isReservation ? 'page' : undefined}
          className="flex min-h-[54px] flex-col items-center justify-center gap-0.5 bg-chilli px-1 py-1.5 text-[11px] font-bold text-warm-white transition hover:bg-chilli-dark active:bg-chilli-dark"
        >
          <CalendarCheck className="h-4 w-4" aria-hidden="true" />
          <span>Book</span>
        </Link>

        {whatsappUrl && (
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[54px] flex-col items-center justify-center gap-0.5 bg-whatsapp/90 px-1 py-1.5 text-[11px] font-semibold text-warm-white transition active:bg-whatsapp-dark"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <span>Chat</span>
          </a>
        )}

        <a
          href={businessConfig.maps.directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-[54px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium text-cream/90 transition active:bg-white/10"
        >
          <MapPin className="h-4 w-4 text-paprika" aria-hidden="true" />
          <span>Maps</span>
        </a>
      </div>
    </nav>
  );
}
