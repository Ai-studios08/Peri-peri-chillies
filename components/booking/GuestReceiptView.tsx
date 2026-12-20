'use client';

import React, { useEffect, useRef, useState } from 'react';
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
  const messageDetails = useRef<HTMLDetailsElement>(null);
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
    window.history.replaceState(null, '', window.location.pathname);

    // A broken or expired link must not fall back to another booking in this browser.
    setData({ reservation: null, whatsappUrl: null, message: '' });
    setExchanging(true);
    const exchange = async () => {
      try {
        const token = decodeURIComponent(hash.slice('#cap='.length));
        if (!token) throw new Error('Missing token');
        const res = await fetch('/api/reservations/receipt', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
        });
        if (!res.ok) throw new Error('Link expired or revoked');
        const { reservationId } = await res.json();
        const receiptRes = await fetch('/api/reservations/receipt', { cache: 'no-store' });
        if (!receiptRes.ok) throw new Error('Receipt unavailable');
        const fresh = (await receiptRes.json()) as GuestReceiptData;
        if (!fresh.reservation || fresh.reservation.id !== reservationId) {
          throw new Error('Receipt no longer active');
        }
        setData(fresh);
        setReschedDate(fresh.reservation.reservationDate);
        setReschedTime(fresh.reservation.arrivalTime);
      } catch {
        setError('We could not open this link. It may have expired. Please contact the café for help.');
      } finally {
        setExchanging(false);
      }
    };
    void exchange();
  }, []);

  if (exchanging) {
    return (
      <div role="status" className="flex items-center justify-center gap-2 py-16 text-sm text-muted">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        <span>Verifying booking access...</span>
      </div>
    );
  }

  if (!data.reservation) {
    return (
      <div className="layout-gap grid grid-cols-1 items-center lg:grid-cols-5">
        <div className="lg:col-span-3">
          <p className="text-xs font-bold tracking-[0.14em] text-chilli uppercase">Guest receipt</p>
          <h1 className="font-display mt-2 max-w-[24ch] text-3xl font-extrabold tracking-tight text-charcoal sm:text-4xl xl:text-5xl">
            No active guest receipt in this browser
          </h1>
          <p className="mt-4 max-w-[60ch] leading-relaxed text-muted">
            {error || 'Open your receipt on the device and browser you used to book. For privacy, a phone number or booking reference alone cannot open a receipt.'}
          </p>
        </div>
        <div className="space-y-4 rounded-2xl border border-border bg-warm-white p-5 shadow-sm sm:p-7 lg:col-span-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-6 shrink-0 text-coffee" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold text-charcoal">Find your booking</h2>
          </div>
          <p className="max-w-[52ch] text-sm leading-relaxed text-muted">
            If you booked while signed in, check your account. For a guest booking, call the café for help.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Link href="/login?next=/account" className="inline-flex min-h-12 items-center justify-center rounded-xl bg-chilli px-4 py-2 text-sm font-bold text-warm-white hover:bg-chilli-dark">
              Sign in to My Bookings
            </Link>
            <a href={`tel:${phoneE164}`} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border bg-cream px-4 py-2 text-sm font-semibold text-charcoal hover:bg-cream-deep">
              <Phone className="size-4 shrink-0 text-chilli" aria-hidden="true" />
              Call {phoneDisplay}
            </a>
          </div>
        </div>
      </div>
    );
  }

  const r = data.reservation;
  const active = r.status === 'confirmed' || r.status === 'pending';

  const handleCancel = async () => {
    if (busy || !r.canCancel) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/reservations/${r.id}/cancel`, { method: 'POST' });
      const payload = (await res.json()) as { error?: string; reservation?: CustomerReservationView };
      if (!res.ok || !payload.reservation) {
        setError(payload.error || 'Could not cancel booking.');
        return;
      }
      setData({ reservation: payload.reservation, whatsappUrl: null, message: '' });
      setReschedOpen(false);
    } catch {
      setError('Refresh your receipt to check the latest status.');
    } finally {
      setBusy(false);
      setCancelOpen(false);
    }
  };

  const handleReschedule = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy || !r.canReschedule) return;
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
      if (refreshed.ok) {
        const fresh = (await refreshed.json()) as GuestReceiptData;
        if (fresh.reservation?.id === r.id) setData(fresh);
      }
    } catch {
      setError('Refresh your receipt to check the latest booking time.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="layout-gap grid grid-cols-1 items-start lg:grid-cols-12">
      <section className="min-w-0 space-y-5 rounded-2xl border border-border bg-warm-white p-4 shadow-sm sm:p-6 lg:col-span-7 xl:p-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono text-xs font-bold text-coffee">Reference: {r.referenceCode}</p>
            <h1 aria-live="polite" className="font-display mt-1 text-2xl font-extrabold text-charcoal sm:text-3xl xl:text-4xl">
              {r.status === 'confirmed'
                ? 'Table confirmed'
                : r.status === 'pending'
                  ? 'Request received'
                  : `Booking ${r.status}`}
            </h1>
          </div>
          <StatusPill status={r.status} />
        </div>

        <dl className="grid grid-cols-2 gap-4 rounded-xl border border-border bg-cream/55 p-3 text-sm sm:grid-cols-3 sm:gap-6 sm:p-5 xl:text-base">
          <div><dt className="text-xs text-muted">Date</dt><dd className="font-semibold text-charcoal">{formatDateForDisplay(r.reservationDate)}</dd></div>
          <div><dt className="text-xs text-muted">Time</dt><dd className="font-semibold text-charcoal">{r.arrivalTimeLabel} IST</dd></div>
          <div><dt className="text-xs text-muted">Guests</dt><dd className="font-semibold text-charcoal">{r.guests}</dd></div>
          <div><dt className="text-xs text-muted">Name</dt><dd className="font-semibold text-charcoal">{r.name}</dd></div>
          <div><dt className="text-xs text-muted">Occasion</dt><dd className="font-semibold text-charcoal">{r.occasion}</dd></div>
          <div><dt className="text-xs text-muted">Channel</dt><dd className="font-semibold capitalize text-charcoal">{r.sourceChannel}</dd></div>
        </dl>

        {r.adminNote && (
          <p className="rounded-xl border border-herb/30 bg-herb/10 px-4 py-3 text-sm text-charcoal">
            <strong>Café note:</strong> {r.adminNote}
          </p>
        )}
      </section>

      <section className="@container min-w-0 space-y-4 rounded-2xl border border-border bg-warm-white p-4 shadow-sm sm:p-6 lg:col-span-5 xl:p-8">
        <h2 className="font-display text-xl font-bold text-charcoal">{active ? 'Manage booking' : 'Booking support'}</h2>
        {error && (
          <p role="alert" className="rounded-xl border border-chilli/30 bg-chilli/5 px-4 py-2.5 text-sm text-chilli">
            {error}
          </p>
        )}
        {(r.canReschedule || r.canCancel) && (
          <div className="grid grid-cols-1 gap-3 @xs:grid-cols-2">
            {r.canReschedule && (
              <button
                type="button"
                aria-expanded={reschedOpen}
                disabled={busy}
                onClick={() => {
                  setReschedDate(r.reservationDate);
                  setReschedTime(r.arrivalTime);
                  setReschedOpen((open) => !open);
                  setError(null);
                }}
                className="min-h-11 rounded-xl border border-border bg-cream px-3 py-2 text-sm font-semibold text-charcoal hover:bg-cream-deep"
              >
                {reschedOpen ? 'Close editor' : 'Reschedule'}
              </button>
            )}
            {r.canCancel && (
              <button
                type="button"
                disabled={busy}
                onClick={() => setCancelOpen(true)}
                className="min-h-11 rounded-xl border border-chilli/40 px-3 py-2 text-sm font-semibold text-chilli hover:bg-chilli/5"
              >
                Cancel booking
              </button>
            )}
          </div>
        )}

        {reschedOpen && r.canReschedule && (
          <form onSubmit={handleReschedule} className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-cream/40 p-3 @sm:grid-cols-2">
            <label className="min-w-0 text-sm font-semibold">
              New date (IST)
              <input
                aria-label="New date in Lucknow"
                type="date"
                min={getTodayKolkataDateString()}
                value={reschedDate}
                onChange={(e) => setReschedDate(e.target.value)}
                className="mt-1 min-h-11 w-full min-w-0 rounded-lg border border-border bg-warm-white px-2 text-base font-normal md:text-sm"
                required
              />
            </label>
            <label className="min-w-0 text-sm font-semibold">
              New arrival (IST)
              <input
                aria-label="New arrival time in Lucknow"
                type="time"
                value={reschedTime}
                onChange={(e) => setReschedTime(e.target.value)}
                className="mt-1 min-h-11 w-full min-w-0 rounded-lg border border-border bg-warm-white px-2 text-base font-normal md:text-sm"
                required
              />
            </label>
            <button type="submit" disabled={busy} className="min-h-11 rounded-lg bg-chilli px-4 text-sm font-bold text-warm-white hover:bg-chilli-dark disabled:opacity-60 @sm:col-span-2">
              Save new time
            </button>
          </form>
        )}

        {active && data.message && (
          <>
            <div className="grid grid-cols-1 gap-3 @md:grid-cols-2">
              {data.whatsappUrl && (
                <a
                  href={data.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-whatsapp px-3 py-2 text-sm font-bold text-warm-white hover:bg-whatsapp-dark"
                >
                  <MessageCircle className="size-4 shrink-0" aria-hidden="true" />
                  <span>Discuss on WhatsApp</span>
                </a>
              )}
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(data.message);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  } catch {
                    if (messageDetails.current) messageDetails.current.open = true;
                    setError('Copy unavailable. Select the message below.');
                  }
                }}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border bg-warm-white px-3 py-2 text-sm font-semibold text-charcoal hover:bg-cream"
              >
                {copied ? <Check className="size-4 text-herb" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
                <span aria-live="polite">{copied ? 'Copied' : 'Copy summary'}</span>
              </button>
            </div>

            <details ref={messageDetails} className="text-sm">
              <summary className="cursor-pointer py-3 font-semibold">Message summary</summary>
              <pre className="font-body whitespace-pre-wrap [overflow-wrap:anywhere]">{data.message}</pre>
            </details>
          </>
        )}
        <p className="max-w-[60ch] text-sm leading-relaxed text-muted">
          Need help from staff? Call <a href={`tel:${phoneE164}`} className="font-semibold text-chilli underline">{phoneDisplay}</a> and share reference <strong>{r.referenceCode}</strong>.
        </p>
      </section>

      <ConfirmDialog
        open={cancelOpen}
        title="Cancel this booking?"
        description={`Cancel ${r.referenceCode} for ${r.guests} guest(s) on ${formatDateForDisplay(r.reservationDate)} at ${r.arrivalTimeLabel} IST?`}
        confirmLabel="Cancel booking"
        cancelLabel="Keep booking"
        busy={busy}
        onConfirm={handleCancel}
        onCancel={() => setCancelOpen(false)}
      />
    </div>
  );
}
