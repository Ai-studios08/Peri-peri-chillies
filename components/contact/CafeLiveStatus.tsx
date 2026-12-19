'use client';

import React, { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { CafeOpenStatus, getCafeOpenStatus } from '@/lib/date-time';

interface CafeLiveStatusProps {
  schedule?: {
    isOpen: boolean;
    opens: string;
    closes: string;
    display: string;
  };
}

export function CafeLiveStatus({ schedule }: CafeLiveStatusProps) {
  const [status, setStatus] = useState<CafeOpenStatus>(() =>
    getCafeOpenStatus(new Date(), schedule),
  );

  useEffect(() => {
    setStatus(getCafeOpenStatus(new Date(), schedule));
    const id = setInterval(() => {
      setStatus(getCafeOpenStatus(new Date(), schedule));
    }, 60_000);
    return () => clearInterval(id);
  }, [schedule]);

  return (
    <div className="inline-flex flex-wrap items-center gap-2.5 rounded-xl border border-border bg-warm-white px-4 py-2.5 text-sm">
      <span
        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ${
          status.isOpen
            ? 'bg-herb/15 text-herb'
            : 'bg-chilli/15 text-chilli'
        }`}
      >
        <span
          aria-hidden="true"
          className={`h-2 w-2 rounded-full ${
            status.isOpen ? 'bg-herb' : 'bg-chilli'
          }`}
        />
        {status.label}
      </span>
      <span className="inline-flex items-center gap-1.5 text-xs text-muted sm:text-sm">
        <Clock className="h-3.5 w-3.5 shrink-0 text-coffee" aria-hidden="true" />
        <span>{status.detail}</span>
      </span>
    </div>
  );
}
