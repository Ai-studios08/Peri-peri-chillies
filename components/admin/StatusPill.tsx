import React from 'react';
import type { ReservationStatus } from '@/lib/constants';

const STATUS_STYLES: Record<ReservationStatus, string> = {
  pending: 'bg-paprika/15 text-[#9B3B0D] border-paprika/30',
  confirmed: 'bg-herb/15 text-herb border-herb/30',
  declined: 'bg-chilli/12 text-chilli border-chilli/30',
  cancelled: 'bg-charcoal/10 text-muted border-border',
  completed: 'bg-coffee/15 text-coffee border-coffee/30',
};

const STATUS_LABELS: Record<ReservationStatus, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  declined: 'Declined',
  cancelled: 'Cancelled',
  completed: 'Completed',
};

export function StatusPill({ status }: { status: ReservationStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${STATUS_STYLES[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}
