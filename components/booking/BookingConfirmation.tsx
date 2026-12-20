'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, CheckCircle2, Clock, Copy, MessageCircle, Phone } from 'lucide-react';
import { formatDateForDisplay } from '@/lib/date-time';
import type { ReceiptSummary } from './useBookingSubmission';

interface BookingConfirmationProps {
  receipt: ReceiptSummary;
  phoneDisplay: string;
  phoneE164: string;
  onStartOver: () => void;
}

export function BookingConfirmation({ receipt, phoneDisplay, phoneE164, onStartOver }: BookingConfirmationProps) {
  const [copied, setCopied] = useState(false);
  const [manualCopy, setManualCopy] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const details = useRef<HTMLDetailsElement>(null);
  const confirmed = receipt.status === 'confirmed';
  const celebration = receipt.kind === 'celebration';
  const active = confirmed || receipt.status === 'pending';
  const StatusIcon = confirmed ? CheckCircle2 : Clock;

  // The original submit button may have been several screens below the heading.
  useEffect(() => { heading.current?.focus(); }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(receipt.message);
      setManualCopy(false);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      if (details.current) details.current.open = true;
      setManualCopy(true);
    }
  };

  const fields = [
    ['Date', formatDateForDisplay(receipt.reservationDate)],
    ['Time', `${receipt.arrivalTimeLabel} IST`],
    ['Guests', receipt.guests],
    ['Status', receipt.status],
    ['Occasion', receipt.occasion],
    ['Channel', receipt.sourceChannel],
  ];

  return (
    <section className="@container min-w-0 space-y-5 rounded-2xl border border-border bg-warm-white p-4 shadow-md sm:p-6 xl:p-8">
      <div className="flex items-start gap-3">
        <span className={`inline-flex size-10 shrink-0 items-center justify-center rounded-xl ${confirmed ? 'bg-herb/15 text-herb' : 'bg-paprika/15 text-[#9B3B0D]'}`}>
          <StatusIcon className="size-6" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-bold text-coffee">
            Reference: <span className="font-mono text-charcoal">{receipt.referenceCode}</span>
          </p>
          <h2 ref={heading} tabIndex={-1} className="font-display mt-1 scroll-mt-36 text-xl font-extrabold text-charcoal sm:text-2xl">
            {receipt.statusHeadline}
          </h2>
          {active && (
            <p className="mt-2 text-sm text-muted">
              {confirmed
                ? 'Your table is reserved. Keep this reference for your visit.'
                : 'Keep your reference and wait for the café to confirm your request.'}
            </p>
          )}
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-cream/55 p-3 text-sm @md:grid-cols-3 @md:p-4">
        {fields.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs font-semibold text-muted">{label}</dt>
            <dd className="mt-0.5 font-semibold text-charcoal first-letter:uppercase">{value}</dd>
          </div>
        ))}
      </dl>

      {active && receipt.message && (
        <details ref={details} className="text-sm">
          <summary className="cursor-pointer py-3 font-semibold">View or copy the saved message</summary>
          {manualCopy && <p role="status" className="mb-2 text-coffee">Select the message below to copy it manually.</p>}
          <pre className="font-body whitespace-pre-wrap [overflow-wrap:anywhere]">{receipt.message}</pre>
        </details>
      )}

      <div className="grid gap-3 @md:grid-cols-2">
        <Link
          href={receipt.linkedToAccount ? '/account' : '/reservations/receipt'}
          className="inline-flex min-h-12 items-center justify-center rounded-xl bg-chilli px-3 py-2 text-center text-sm font-bold text-warm-white hover:bg-chilli-dark"
        >
          {receipt.linkedToAccount ? 'Manage in My Account' : 'Open Booking Receipt'}
        </Link>
        {active && receipt.whatsappUrl && (
          <a
            href={receipt.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-whatsapp px-3 py-2 text-center text-sm font-bold text-warm-white hover:bg-whatsapp-dark"
          >
            <MessageCircle className="size-4 shrink-0" aria-hidden="true" />
            {receipt.sourceChannel === 'whatsapp' ? 'Open WhatsApp to Send' : 'Discuss on WhatsApp'}
          </a>
        )}
        {active && receipt.message && (
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-cream px-3 py-2 text-sm font-semibold text-charcoal hover:bg-cream-deep"
          >
            {copied ? <Check className="size-4 text-herb" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
            <span aria-live="polite">{copied ? 'Copied' : 'Copy Summary'}</span>
          </button>
        )}
        <a
          href={`tel:${phoneE164}`}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-warm-white px-3 py-2 text-sm font-semibold text-charcoal hover:bg-cream-deep"
        >
          <Phone className="size-4 shrink-0 text-chilli" aria-hidden="true" />
          Call {phoneDisplay}
        </a>
      </div>

      <button type="button" onClick={onStartOver} className="min-h-11 text-sm font-semibold text-coffee underline hover:text-chilli">
        {celebration ? 'Send another enquiry' : 'Start a different booking'}
      </button>
    </section>
  );
}
