import React from 'react';
import { Info } from 'lucide-react';
import { businessConfig } from '@/config/business';

interface DemoBannerProps {
  message: string;
  show?: boolean;
}

export function DemoBanner({ message, show = businessConfig.demoMode }: DemoBannerProps) {
  if (!show) return null;

  return (
    <div
      role="note"
      className="flex items-start gap-2.5 rounded-xl border border-coffee/20 bg-warm-white px-4 py-3 text-xs text-muted shadow-2xs sm:text-sm"
    >
      <Info
        className="mt-0.5 h-4 w-4 shrink-0 text-paprika"
        aria-hidden="true"
      />
      <p>
        <span className="font-semibold text-charcoal">Private Demo Note: </span>
        {message}
      </p>
    </div>
  );
}
