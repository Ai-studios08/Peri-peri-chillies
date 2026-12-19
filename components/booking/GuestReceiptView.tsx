'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Copy,
  Loader2,
  MessageCircle,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { StatusPill } from '@/components/admin/StatusPill';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import { formatDateForDisplay, getTodayKolkataDateString } from '@/lib/date-time';
import type { CustomerReservationView } from '@/lib/booking/service';

interface GuestReceiptData {
  reservation: CustomerReservationView | null;
  whatsappUrl: string | null;
  message: string;
}

export function GuestReceiptView({
  initialData,
  phoneDisplay,
  phoneE164,
}: {
  initialData: GuestReceiptData;
  phoneDisplay: string;
  phoneE164: string;
}) {
  const [data, setData] = useState<GuestReceiptData>(initialData);
  const [exchanging, setExchanging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reschedDate, setReschedDate] = useState(
    initialData.reservation?.reservationDate || getTodayKolkataDateString(),
  );
  const [reschedTime, setReschedTime] = useState(
    initialData.reservation?.arrivalTime || '19:00',
  );
  const [reschedOpen, setReschedOpen] = useState(false);

  // If arrived with a capability fragment (#cap=...), exchange it for an HttpOnly cookie
  // and immediately scrub it from the URL/history.
  useEffect(() => {
    const hash = window.location.hash;
    if (!hash.startsWith('#cap=')) return;
    const rawToken = decodeURIComponent(hash.slice('#cap='.length));
    window.history.replaceState(null, '', window.location.pathname);

    if (!rawToken) return;
    setExchanging(true);
    fetch('/api/reservations/receipt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: rawToken }),
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('Link expired or revoked.');
        const receiptRes = await fetch('/api/reservations/receipt', { cache: 'no-store' });
        const fresh = (await receiptRes.json()) as GuestReceiptData;
        setData(fresh);
        if (fresh.reservation) {
          setReschedDate(fresh.reservation.reservationDate);
          setReschedTime(fresh.reservation.arrivalTime);
        }
      })
      .catch(() => {
        setError('This access link is invalid or expired. Please contact the cafe.');
      })
      .finally(() => setExchanging(false));
  }, []);

  if (exchanging) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        <span>Verifying booking access...</span>
      </div>
    );
  }

  if (!data.reservation) {
    return (
      <div className="mx-auto max-w-[540px] space-y-4 rounded-2xl border border-border bg-warm-white p-8 text-center">
        <ShieldCheck className="mx-auto h-10 w-10 text-coffee" aria-hidden="true" />
        <h1 className="font-display text-2xl font-extrabold text-charcoal">
          No active guest receipt in this browser
        </h1>
        <p className="text-sm leading-relaxed text-muted">
          {error || 'For privacy, booking receipts require a signed-in account or the secure session created when you booked. Reference codes and phone numbers alone cannot open a booking.'}
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link href="/login?next=/account" className="inline-flex min-h-[44px] items-center rounded-xl bg-chilli px-5 py-2 text-sm font-bold text-warm-white">
            Sign in to My Bookings
          </Link>
          <a href={`tel:${phoneE164}`} className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-cream px-4 py-2 text-sm font-semibold text-charcoal">
            <Phone className="h-4 w-4 text-chilli" aria-hidden="true" />
            Call {phoneDisplay}
          </a>
        </div>
      </div>
    );
  }

  const r = data.reservation;

  const handleCancel = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/reservations/${r.id}/cancel`, { method: 'POST' });
      const payload = (await res.json()) as { error?: string; reservation?: CustomerReservationView };
      if (!res.ok || !payload.reservation) {
        setError(payload.error || 'Could not cancel booking.');
        return;
      }
      setData((prev) => ({ ...prev, reservation: payload.reservation! }));
      setCancelOpen(false);
    } catch {
      setError('Refresh your receipt to check the latest status.');
    } finally {
      setBusy(false);
    }
  };

  const handleReschedule = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/reservations/${r.id}/reschedule`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: reschedDate,
          time: reschedTime,
          version: r.version,
        }),
      });
      const payload = (await res.json()) as { error?: string; reservation?: CustomerReservationView };
      if (!res.ok || !payload.reservation) {
        setError(payload.error || 'Could not reschedule. Your original booking is unchanged.');
        return;
      }
      // Rebuild the handoff with the committed time and current destination.
      setData({ reservation: payload.reservation, whatsappUrl: null, message: '' });
      setReschedOpen(false);
      const refreshed = await fetch('/api/reservations/receipt', { cache: 'no-store' });
      if (refreshed.ok) setData(await refreshed.json());
    } catch {
      setError('Refresh your receipt to check the latest booking time.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-[680px] space-y-6 rounded-2xl border border-border bg-warm-white p-6 shadow-md sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-xs font-bold text-coffee">Reference: {r.referenceCode}</p>
          <h1 className="font-display mt-1 text-2xl font-extrabold text-charcoal sm:text-3xl">
            {r.status === 'confirmed'
              ? 'Table confirmed'
              : r.status === 'pending'
                ? 'Request received'
                : `Booking ${r.status}`}
          </h1>
        </div>
        <StatusPill status={r.status} />
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-chilli/30 bg-chilli/5 px-4 py-2.5 text-sm text-chilli">
          {error}
        </p>
      )}

      <dl className="grid grid-cols-2 gap-4 rounded-xl border border-border bg-cream/55 p-4 text-sm sm:grid-cols-3">
        <div><dt className="text-xs text-muted">Date</dt><dd className="font-semibold text-charcoal">{formatDateForDisplay(r.reservationDate)}</dd></div>
        <div><dt className="text-xs text-muted">Time</dt><dd className="font-semibold text-charcoal">{r.arrivalTimeLabel} IST</dd></div>
        <div><dt className="text-xs text-muted">Guests</dt><dd className="font-semibold text-charcoal">{r.guests}</dd></div>
        <div><dt className="text-xs text-muted">Name</dt><dd className="font-semibold text-charcoal">{r.name}</dd></div>
        <div><dt className="text-xs text-muted">Occasion</dt><dd className="font-semibold text-charcoal">{r.occasion}</dd></div>
        <div><dt className="text-xs text-muted">Channel</dt><dd className="font-semibold capitalize text-charcoal">{r.sourceChannel}</dd></div>
      </dl>

      {r.adminNote && (
        <p className="rounded-xl border border-herb/30 bg-herb/10 px-4 py-3 text-sm text-charcoal">
          <strong>Cafe note:</strong> {r.adminNote}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        {r.canReschedule && (
          <button
            type="button"
            onClick={() => setReschedOpen((o) => !o)}
            className="inline-flex min-h-[44px] items-center rounded-xl border border-border bg-cream px-4 py-2 text-sm font-semibold text-charcoal"
          >
            Reschedule
          </button>
        )}
        {r.canCancel && (
          <button
            type="button"
            onClick={() => setCancelOpen(true)}
            className="inline-flex min-h-[44px] items-center rounded-xl border border-chilli/40 px-4 py-2 text-sm font-semibold text-chilli"
          >
            Cancel booking
          </button>
        )}
        {(r.status === 'pending' || r.status === 'confirmed') && data.whatsappUrl && (
          <a
            href={data.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-whatsapp px-4 py-2 text-sm font-bold text-warm-white"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <span>Discuss on WhatsApp</span>
          </a>
        )}
        <button
          type="button"
          onClick={async () => {
            try { await navigator.clipboard.writeText(data.message); }
            catch { setError('Copy unavailable. Select the message below.'); return; }
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-border bg-warm-white px-4 py-2 text-sm font-semibold text-charcoal"
        >
          {copied ? <Check className="h-4 w-4 text-herb" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
          <span>{copied ? 'Copied' : 'Copy summary'}</span>
        </button>
      </div>

      <details className="text-sm">
        <summary className="cursor-pointer py-2 font-semibold">Message summary</summary>
        <pre className="whitespace-pre-wrap break-words font-body">{data.message}</pre>
      </details>
      {reschedOpen && (
        <form onSubmit={handleReschedule} className="grid gap-3 rounded-xl border border-border bg-cream/40 p-4 sm:grid-cols-3">
          <input aria-label="New date in Lucknow" type="date" min={getTodayKolkataDateString()} value={reschedDate} onChange={(e) => setReschedDate(e.target.value)} className="min-h-[42px] rounded-lg border border-border bg-warm-white px-3 text-sm" required />
          <input aria-label="New arrival time in Lucknow" type="time" value={reschedTime} onChange={(e) => setReschedTime(e.target.value)} className="min-h-[42px] rounded-lg border border-border bg-warm-white px-3 text-sm" required />
          <button type="submit" disabled={busy} className="min-h-[42px] rounded-lg bg-chilli px-4 text-sm font-bold text-warm-white disabled:opacity-60">
            Save new time
          </button>
        </form>
      )}

      <p className="text-xs text-muted">
        Need help from staff? Call <a href={`tel:${phoneE164}`} className="font-semibold text-chilli underline">{phoneDisplay}</a> and share reference <strong>{r.referenceCode}</strong>.
      </p>

      <ConfirmDialog
        open={cancelOpen}
        title="Cancel this booking?"
        description={`Cancel ${r.referenceCode} for ${r.guests} guest(s) on ${formatDateForDisplay(r.reservationDate)} at ${r.arrivalTimeLabel} IST?`}
        confirmLabel="Cancel booking"
        busy={busy}
        onConfirm={handleCancel}
        onCancel={() => setCancelOpen(false)}
      />
    </div>
  );
}
