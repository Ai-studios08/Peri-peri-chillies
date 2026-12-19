'use client';

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  RefreshCw,
  Users,
} from 'lucide-react';
import { businessConfig } from '@/config/business';
import {
  formatDateForDisplay,
  formatMinutes12Hour,
  getTodayKolkataDateString,
  parseTimeToMinutes,
} from '@/lib/date-time';
import {
  normalizeIndianPhone,
  OCCASION_OPTIONS,
  SEATING_OPTIONS,
  type ValidationErrors,
} from '@/lib/validation';
import { formatReservationMessage } from '@/lib/whatsapp';

export interface ReservationCafeInfo {
  hoursOpens: string;
  hoursCloses: string;
  hoursDisplay: string;
  phoneDisplay: string;
  phoneE164: string;
  whatsappConfirmed: boolean;
  directWhatsappUrl: string | null;
}

interface AvailabilitySlot {
  time: string;
  label: string;
  startUtc: string;
  endUtc: string;
  status: 'available' | 'request_only' | 'unavailable' | 'past';
  mode: 'instant' | 'request' | 'none';
}

interface AvailabilityPayload {
  date: string;
  timezone: 'Asia/Kolkata';
  guests: number;
  isOpen: boolean;
  closedReason: string | null;
  inventoryConfigured: boolean;
  instantConfirmationAvailable: boolean;
  bookingMode: 'instant' | 'request_only' | 'closed';
  opensLocal: string;
  closesLocal: string;
  policy: {
    diningDurationMin: number;
    turnoverBufferMin: number;
    advanceHorizonDays: number;
    minNoticeMin: number;
    maxOnlinePartySize: number;
    cancellationCutoffMin: number;
  };
  slots: AvailabilitySlot[];
  alternatives: Array<{ date: string; time: string; label: string }>;
}

interface ReceiptSummary {
  id: string;
  referenceCode: string;
  sourceChannel: 'online' | 'whatsapp';
  status: string;
  statusHeadline: string;
  reservationDate: string;
  arrivalTimeLabel: string;
  guests: number;
  occasion: string;
  seating: string;
  linkedToAccount: boolean;
  whatsappUrl: string | null;
  message: string;
}

interface ReservationFormProps {
  initialOccasion?: string;
  initialUser?: { name: string; phoneDigits: string; email?: string } | null;
  cafeInfo?: ReservationCafeInfo;
}

function makeKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // randomUUID requires a secure context, getRandomValues also works on LAN previews.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

export function ReservationForm({
  initialOccasion = 'Casual Visit',
  initialUser = null,
  cafeInfo,
}: ReservationFormProps) {
  const formId = useId();
  const minDate = useMemo(() => getTodayKolkataDateString(), []);
  const phoneDisplay = cafeInfo?.phoneDisplay ?? businessConfig.phoneDisplay;
  const phoneE164 = cafeInfo?.phoneE164 ?? businessConfig.phoneE164;
  const directWa = cafeInfo?.directWhatsappUrl ?? null;

  const [channel, setChannel] = useState<'online' | 'whatsapp'>('online');
  const [date, setDate] = useState(minDate);
  const [guestsInput, setGuestsInput] = useState('2');
  const [time, setTime] = useState('');
  const [name, setName] = useState(initialUser?.name ?? '');
  const [phoneDigits, setPhoneDigits] = useState(initialUser?.phoneDigits ?? '');
  const [email, setEmail] = useState(initialUser?.email ?? '');
  const [occasion, setOccasion] = useState(initialOccasion);
  const [seating, setSeating] = useState<string>(SEATING_OPTIONS[0]);
  const [notes, setNotes] = useState('');

  const [availability, setAvailability] = useState<AvailabilityPayload | null>(null);
  const [loadingAvail, setLoadingAvail] = useState(false);
  const [availError, setAvailError] = useState<string | null>(null);

  const [errors, setErrors] = useState<ValidationErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const latestRequest = useRef(0);
  const [copied, setCopied] = useState(false);
  const [receipt, setReceipt] = useState<ReceiptSummary | null>(null);
  const [showReview, setShowReview] = useState(false);

  const idemKeyRef = useRef<string>(makeKey());
  const errorSummaryRef = useRef<HTMLDivElement>(null);

  const guestsNum = Number.parseInt(guestsInput, 10);
  const validGuests = Number.isSafeInteger(guestsNum) && guestsNum >= 1 && guestsNum <= 100 ? guestsNum : 2;

  const fetchAvailability = useCallback(async (targetDate: string, targetGuests: number, targetSeating: string) => {
    const request = ++latestRequest.current;
    setLoadingAvail(true);
    setAvailError(null);
    try {
      const sp = new URLSearchParams({
        date: targetDate,
        guests: String(targetGuests),
        kind: 'reservation',
        seating: targetSeating,
      });
      const res = await fetch(`/api/availability?${sp.toString()}`, { cache: 'no-store' });
      const data = (await res.json()) as AvailabilityPayload & { error?: string };
      if (request !== latestRequest.current) return;
      if (!res.ok) {
        setAvailError(data.error || 'Could not load available times.');
        setAvailability(null);
        return;
      }
      setAvailability(data);
      // Preserve previously selected time if still selectable; otherwise pick first open slot
      setTime((prev) => {
        if (prev && data.slots.some((s) => s.time === prev && s.mode !== 'none')) {
          return prev;
        }
        return data.slots.find((s) => s.mode !== 'none')?.time ?? '';
      });
    } catch {
      if (request !== latestRequest.current) return;
      setAvailError('You appear to be offline or the server could not be reached. Please retry.');
      setAvailability(null);
    } finally {
      if (request === latestRequest.current) setLoadingAvail(false);
    }
  }, []);

  useEffect(() => {
    if (!date) { latestRequest.current++; setAvailability(null); setLoadingAvail(false); return; }
    fetchAvailability(date, validGuests, seating);
  }, [date, validGuests, seating, fetchAvailability]);

  const selectedSlot = availability?.slots.find((s) => s.time === time && s.mode !== 'none') ?? null;

  const whatsappPreview = useMemo(() => {
    if (channel !== 'whatsapp' || !selectedSlot) return null;
    const normalizedPhone = normalizeIndianPhone(phoneDigits);
    if (!normalizedPhone) return null;
    try {
      return formatReservationMessage({
        name: name.trim() || 'Your Name',
        phoneE164: normalizedPhone,
        date,
        timeLabel: selectedSlot.label,
        guests: validGuests,
        occasion,
        seating,
        referenceCode: 'PCT-ASSIGNED-ON-SAVE',
      });
    } catch {
      return null;
    }
  }, [channel, selectedSlot, phoneDigits, name, date, validGuests, occasion, seating]);

  const stepGuests = (delta: number) => {
    const next = Math.min(100, Math.max(1, validGuests + delta));
    setGuestsInput(String(next));
    setShowReview(false);
  };

  const handleReviewOrSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitError(null);
    setErrors({});

    if (!time || !selectedSlot) {
      setErrors({ time: 'Select an available arrival time.' });
      return;
    }
    if (name.trim().length < 2) {
      setErrors({ name: 'Enter your full name (at least 2 characters).' });
      return;
    }
    if (!normalizeIndianPhone(phoneDigits)) {
      setErrors({ phoneDigits: 'Enter a valid 10-digit Indian mobile number starting with 6–9.' });
      return;
    }
    if (!showReview) {
      setShowReview(true);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/reservations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idemKeyRef.current,
        },
        body: JSON.stringify({
          kind: 'reservation',
          sourceChannel: channel,
          name,
          phoneDigits,
          email: email.trim() || undefined,
          date,
          time,
          guests: validGuests,
          occasion,
          seating,
          notes: notes.trim() || undefined,
          idempotencyKey: idemKeyRef.current,
        }),
      });
      const payload = (await res.json()) as {
        error?: string;
        code?: string;
        errors?: ValidationErrors;
        reservation?: Omit<ReceiptSummary, 'whatsappUrl' | 'message'>;
        whatsappUrl?: string | null;
        message?: string;
      };

      if (!res.ok || !payload.reservation) {
        if (payload.errors) setErrors(payload.errors);
        setSubmitError(payload.error || 'Could not complete your booking. Please try again.');
        setShowReview(false);
        if (payload.code === 'slot_sold_out' || payload.code === 'slot_elapsed' || payload.code === 'slot_blocked') {
          await fetchAvailability(date, validGuests, seating);
        }
        errorSummaryRef.current?.focus();
        return;
      }

      setReceipt({
        ...payload.reservation,
        whatsappUrl: payload.whatsappUrl ?? null,
        message: payload.message ?? '',
      });
      setShowReview(false);
    } catch {
      setSubmitError('Connection error while saving your booking. Your details are still here — tap again to retry safely.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopy = async () => {
    if (!receipt?.message) return;
    try {
      await navigator.clipboard.writeText(receipt.message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const startNewBooking = () => {
    idemKeyRef.current = makeKey();
    setReceipt(null);
    setShowReview(false);
    setSubmitError(null);
    fetchAvailability(date, validGuests, seating);
  };

  if (receipt) {
    const isConfirmed = receipt.status === 'confirmed';
    return (
      <div className="space-y-5 rounded-2xl border border-border bg-warm-white p-6 shadow-md sm:p-8" role="status" aria-live="polite">
        <div className="flex items-start gap-3">
          <span className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${isConfirmed ? 'bg-herb/15 text-herb' : 'bg-paprika/15 text-[#9B3B0D]'}`}>
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-bold tracking-[0.12em] text-coffee uppercase">
              Reference: <span className="font-mono text-charcoal">{receipt.referenceCode}</span>
            </p>
            <h2 className="font-display mt-1 text-2xl font-extrabold text-charcoal">
              {receipt.statusHeadline}
            </h2>
            <p className="mt-1 text-sm text-muted">
              {isConfirmed
                ? 'Your table is reserved in our diary. No WhatsApp message is needed.'
                : receipt.sourceChannel === 'whatsapp' && receipt.whatsappUrl
                  ? 'Your request is saved once under this reference. Open WhatsApp below and tap Send to chat with the cafe.'
                  : 'No WhatsApp message is required. We have saved your request and the cafe will confirm availability.'}
            </p>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-cream/55 p-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs font-semibold text-muted">Date</dt>
            <dd className="mt-0.5 font-semibold text-charcoal">{formatDateForDisplay(receipt.reservationDate)}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-muted">Time</dt>
            <dd className="mt-0.5 font-semibold text-charcoal">{receipt.arrivalTimeLabel} IST</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-muted">Guests</dt>
            <dd className="mt-0.5 font-semibold text-charcoal">{receipt.guests}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-muted">Status</dt>
            <dd className="mt-0.5 font-semibold capitalize text-charcoal">{receipt.status}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-muted">Occasion</dt>
            <dd className="mt-0.5 font-semibold text-charcoal">{receipt.occasion}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-muted">Channel</dt>
            <dd className="mt-0.5 font-semibold capitalize text-charcoal">{receipt.sourceChannel}</dd>
          </div>
        </dl>

        <details className="text-sm">
          <summary className="cursor-pointer py-2 font-semibold">View or copy the saved message</summary>
          <pre className="whitespace-pre-wrap break-words font-body">{receipt.message}</pre>
        </details>
        <div className="flex flex-wrap gap-3">
          {receipt.linkedToAccount ? (
            <Link
              href="/account"
              className="inline-flex min-h-[46px] items-center justify-center rounded-xl bg-chilli px-5 py-2.5 text-sm font-bold text-warm-white hover:bg-chilli-dark"
            >
              Manage in My Account
            </Link>
          ) : (
            <Link
              href="/reservations/receipt"
              className="inline-flex min-h-[46px] items-center justify-center rounded-xl bg-chilli px-5 py-2.5 text-sm font-bold text-warm-white hover:bg-chilli-dark"
            >
              Open Booking Receipt
            </Link>
          )}

          {receipt.whatsappUrl && (
            <a
              href={receipt.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-whatsapp px-5 py-2.5 text-sm font-bold text-warm-white hover:bg-whatsapp-dark"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>{receipt.sourceChannel === 'whatsapp' ? 'Open WhatsApp to Send' : 'Discuss on WhatsApp'}</span>
            </a>
          )}

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-cream px-4 py-2 text-sm font-semibold text-charcoal hover:bg-cream-deep"
          >
            {copied ? <Check className="h-4 w-4 text-herb" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
            <span>{copied ? 'Copied' : 'Copy Summary'}</span>
          </button>

          <a
            href={`tel:${phoneE164}`}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-warm-white px-4 py-2 text-sm font-semibold text-charcoal hover:bg-cream-deep"
          >
            <Phone className="h-4 w-4 text-chilli" aria-hidden="true" />
            <span>Call {phoneDisplay}</span>
          </a>
        </div>

        <button
          type="button"
          onClick={startNewBooking}
          className="text-xs font-semibold text-coffee underline hover:text-chilli"
        >
          Start a different booking
        </button>
      </div>
    );
  }

  const instantEligible = Boolean(availability?.instantConfirmationAvailable);

  return (
    <form
      onSubmit={handleReviewOrSubmit}
      noValidate
      className="space-y-6 rounded-2xl border border-border bg-warm-white p-5 shadow-md sm:p-7"
    >
      {/* Explicit Booking Channel Selector */}
      <fieldset className="space-y-2.5">
        <legend className="text-xs font-bold tracking-[0.14em] text-coffee uppercase">
          Choose how to book
        </legend>
        <div className="grid gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => {
              setChannel('online');
              setShowReview(false);
            }}
            aria-pressed={channel === 'online'}
            className={`flex min-h-[56px] flex-col items-start rounded-xl border p-3.5 text-left transition ${
              channel === 'online'
                ? 'border-chilli bg-chilli/5 ring-1 ring-chilli'
                : 'border-border bg-cream/35 hover:border-coffee/40'
            }`}
          >
            <span className="text-sm font-bold text-charcoal">Book online</span>
            <span className="mt-0.5 text-xs text-muted">
              Finish directly here — no WhatsApp required.
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setChannel('whatsapp');
              setShowReview(false);
            }}
            aria-pressed={channel === 'whatsapp'}
            className={`flex min-h-[56px] flex-col items-start rounded-xl border p-3.5 text-left transition ${
              channel === 'whatsapp'
                ? 'border-whatsapp bg-whatsapp/8 ring-1 ring-whatsapp'
                : 'border-border bg-cream/35 hover:border-coffee/40'
            }`}
          >
            <span className="flex items-center gap-1.5 text-sm font-bold text-charcoal">
              <MessageCircle className="h-4 w-4 text-whatsapp" aria-hidden="true" />
              <span>Book via WhatsApp</span>
            </span>
            <span className="mt-0.5 text-xs text-muted">
              Save a reference, then choose whether to send a message.
            </span>
          </button>
        </div>

        {channel === 'whatsapp' && directWa && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-whatsapp/30 bg-whatsapp/5 px-3.5 py-2.5 text-xs text-charcoal">
            <span>Prefer to just ask a question without saving a booking?</span>
            <a
              href={directWa}
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-whatsapp-dark underline"
            >
              Chat directly on WhatsApp
            </a>
          </div>
        )}

        {channel === 'whatsapp' && !cafeInfo?.whatsappConfirmed && (
          <p className="rounded-xl border border-paprika/40 bg-paprika/10 px-3.5 py-2.5 text-xs text-[#7D2E0A]">
            WhatsApp chat destination is not yet confirmed by the cafe owner. You can still submit your request here to save a reference and call {phoneDisplay}.
          </p>
        )}
      </fieldset>

      {submitError && (
        <div
          ref={errorSummaryRef}
          tabIndex={-1}
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-chilli/40 bg-chilli/8 px-4 py-3 text-sm text-chilli"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{submitError}</span>
        </div>
      )}

      {/* Step 1: Date, Guests, Live IST Availability */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${formId}-date`} className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-charcoal">
            <Calendar className="h-4 w-4 text-chilli" aria-hidden="true" />
            <span>Date (IST)</span>
          </label>
          <input
            id={`${formId}-date`}
            type="date"
            min={minDate}
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setShowReview(false);
            }}
            className="min-h-[46px] w-full rounded-xl border border-border bg-cream/35 px-3.5 text-sm text-charcoal focus:border-chilli focus:bg-warm-white focus:outline-none"
          />
          {date && (
            <p className="mt-1 text-xs text-muted">{formatDateForDisplay(date)} · Asia/Kolkata (IST)</p>
          )}
          {errors.date && <p className="mt-1 text-xs font-medium text-chilli">{errors.date}</p>}
        </div>

        <div>
          <label htmlFor={`${formId}-guests`} className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-charcoal">
            <Users className="h-4 w-4 text-chilli" aria-hidden="true" />
            <span>Party size</span>
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => stepGuests(-1)}
              aria-label="Decrease guest count"
              className="inline-flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-xl border border-border bg-cream text-charcoal hover:bg-cream-deep"
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>
            <input
              id={`${formId}-guests`}
              type="number"
              inputMode="numeric"
              min={1}
              max={100}
              value={guestsInput}
              onChange={(e) => {
                setGuestsInput(e.target.value);
                setShowReview(false);
              }}
              className="min-h-[46px] w-full rounded-xl border border-border bg-cream/35 px-3 text-center text-base font-bold text-charcoal focus:border-chilli focus:bg-warm-white focus:outline-none"
            />
            <button
              type="button"
              onClick={() => stepGuests(1)}
              aria-label="Increase guest count"
              className="inline-flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-xl border border-border bg-cream text-charcoal hover:bg-cream-deep"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          {errors.guests && <p className="mt-1 text-xs font-medium text-chilli">{errors.guests}</p>}
        </div>
      </div>

      {/* Live Slots */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-charcoal">
            <Clock className="h-4 w-4 text-chilli" aria-hidden="true" />
            <span>Arrival time (IST)</span>
          </p>
          {availability && (
            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
              availability.instantConfirmationAvailable
                ? 'bg-herb/15 text-herb'
                : availability.isOpen
                  ? 'bg-cream-deep text-coffee'
                  : 'bg-chilli/10 text-chilli'
            }`}>
              {availability.instantConfirmationAvailable
                ? 'Instant confirmation available'
                : availability.isOpen
                  ? 'Manual cafe confirmation'
                  : 'Closed'}
            </span>
          )}
        </div>

        {loadingAvail && (
          <div className="flex items-center gap-2 rounded-xl bg-cream/60 px-4 py-4 text-sm text-muted">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Checking live times for {formatDateForDisplay(date)}...</span>
          </div>
        )}

        {availError && !loadingAvail && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-chilli/30 bg-chilli/5 px-4 py-3 text-sm text-chilli">
            <span>{availError}</span>
            <button
              type="button"
              onClick={() => fetchAvailability(date, validGuests, seating)}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-warm-white px-3 text-xs font-bold text-charcoal"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        )}

        {!loadingAvail && !availError && availability && !availability.isOpen && (
          <div className="space-y-3 rounded-xl border border-border bg-cream/60 p-4 text-sm text-charcoal">
            <p className="font-semibold">{availability.closedReason || 'No bookings available on this date.'}</p>
            {availability.alternatives.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {availability.alternatives.map((alt) => (
                  <button
                    key={`${alt.date}-${alt.time}`}
                    type="button"
                    onClick={() => {
                      setDate(alt.date);
                      setTime(alt.time);
                    }}
                    className="rounded-lg border border-border bg-warm-white px-3 py-1.5 text-xs font-semibold text-charcoal hover:border-chilli hover:text-chilli"
                  >
                    {formatDateForDisplay(alt.date)} · {alt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {!loadingAvail && !availError && availability && availability.isOpen && (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
            {availability.slots.map((slot) => {
              const disabled = slot.mode === 'none';
              const active = time === slot.time && !disabled;
              return (
                <button
                  key={slot.time}
                  type="button"
                  disabled={disabled}
                  aria-pressed={active}
                  onClick={() => {
                    setTime(slot.time);
                    setShowReview(false);
                  }}
                  className={`min-h-[42px] rounded-lg border px-2 text-xs font-semibold transition ${
                    active
                      ? 'border-chilli bg-chilli text-warm-white'
                      : disabled
                        ? 'cursor-not-allowed border-border/50 bg-cream/40 text-muted/60 line-through'
                        : 'border-border bg-warm-white text-charcoal hover:border-chilli/60'
                  }`}
                >
                  {slot.label}
                </button>
              );
            })}
          </div>
        )}
        {errors.time && <p className="text-xs font-medium text-chilli">{errors.time}</p>}
      </div>

      {/* Step 2: Guest details */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${formId}-name`} className="mb-1.5 block text-sm font-semibold text-charcoal">
            Full name *
          </label>
          <input
            id={`${formId}-name`}
            type="text"
            autoComplete="name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your full name"
            className="min-h-[46px] w-full rounded-xl border border-border bg-cream/35 px-3.5 text-sm text-charcoal focus:border-chilli focus:bg-warm-white focus:outline-none"
          />
          {errors.name && <p className="mt-1 text-xs font-medium text-chilli">{errors.name}</p>}
        </div>

        <div>
          <label htmlFor={`${formId}-phone`} className="mb-1.5 block text-sm font-semibold text-charcoal">
            Indian mobile number *
          </label>
          <div className="flex">
            <span className="inline-flex min-h-[46px] items-center rounded-l-xl border border-r-0 border-border bg-cream px-3 text-sm font-semibold text-muted">
              +91
            </span>
            <input
              id={`${formId}-phone`}
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              required
              value={phoneDigits}
              onChange={(e) => setPhoneDigits(e.target.value)}
              placeholder="98765 43210"
              className="min-h-[46px] w-full rounded-r-xl border border-border bg-cream/35 px-3.5 text-sm text-charcoal focus:border-chilli focus:bg-warm-white focus:outline-none"
            />
          </div>
          {errors.phoneDigits && <p className="mt-1 text-xs font-medium text-chilli">{errors.phoneDigits}</p>}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${formId}-email`} className="mb-1.5 block text-sm font-semibold text-charcoal">
            Email (optional, for booking updates)
          </label>
          <input
            id={`${formId}-email`}
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="min-h-[46px] w-full rounded-xl border border-border bg-cream/35 px-3.5 text-sm text-charcoal focus:border-chilli focus:bg-warm-white focus:outline-none"
          />
          {errors.email && <p className="mt-1 text-xs font-medium text-chilli">{errors.email}</p>}
        </div>

        <div>
          <label htmlFor={`${formId}-occasion`} className="mb-1.5 block text-sm font-semibold text-charcoal">
            Occasion
          </label>
          <select
            id={`${formId}-occasion`}
            value={occasion}
            onChange={(e) => setOccasion(e.target.value)}
            className="min-h-[46px] w-full rounded-xl border border-border bg-cream/35 px-3.5 text-sm text-charcoal focus:border-chilli focus:bg-warm-white focus:outline-none"
          >
            {OCCASION_OPTIONS.map((opt) => (
              <option key={opt.slug} value={opt.label}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${formId}-seating`} className="mb-1.5 block text-sm font-semibold text-charcoal">
            Seating preference
          </label>
          <select
            id={`${formId}-seating`}
            value={seating}
            onChange={(e) => setSeating(e.target.value)}
            className="min-h-[46px] w-full rounded-xl border border-border bg-cream/35 px-3.5 text-sm text-charcoal focus:border-chilli focus:bg-warm-white focus:outline-none"
          >
            {SEATING_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={`${formId}-notes`} className="mb-1.5 block text-sm font-semibold text-charcoal">
            Notes (optional, kept private from WhatsApp links)
          </label>
          <input
            id={`${formId}-notes`}
            type="text"
            maxLength={300}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Allergies, seating request, high chair..."
            className="min-h-[46px] w-full rounded-xl border border-border bg-cream/35 px-3.5 text-sm text-charcoal focus:border-chilli focus:bg-warm-white focus:outline-none"
          />
        </div>
      </div>

      {showReview && selectedSlot && (
        <div className="space-y-3 rounded-xl border border-coffee/30 bg-cream/65 p-4 text-sm">
          <p className="font-display text-base font-bold text-charcoal">Review before submitting</p>
          <p className="text-charcoal/90">
            <strong>{validGuests} guest{validGuests === 1 ? '' : 's'}</strong> on{' '}
            <strong>{formatDateForDisplay(date)}</strong> at{' '}
            <strong>{formatMinutes12Hour(parseTimeToMinutes(time))} IST</strong> ({occasion}, {seating}).
          </p>
          <p className="text-xs text-muted">
            {channel === 'whatsapp'
              ? 'We save one pending reference in our booking diary first so staff can locate it, then show your pre-filled WhatsApp message (excluding private notes).'
              : instantEligible
                ? 'Submitting immediately reserves an eligible table in our diary.'
                : 'Submitting saves a pending booking request in our diary. The cafe will confirm availability.'}
          </p>
          {channel === 'whatsapp' && whatsappPreview && (
            <pre className="max-h-40 overflow-auto rounded-lg border border-border bg-warm-white p-3 text-xs whitespace-pre-wrap text-charcoal/85">
              {whatsappPreview}
            </pre>
          )}
        </div>
      )}

      <p className="text-xs leading-relaxed text-muted">
        Your booking details are saved securely in our cafe diary to manage this reservation. See our{' '}
        <Link href="/privacy" className="font-semibold text-chilli underline">
          Privacy Policy
        </Link>{' '}
        and{' '}
        <Link href="/reservation-terms" className="font-semibold text-chilli underline">
          Reservation Terms
        </Link>
        .
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={isSubmitting || loadingAvail || !selectedSlot}
          className={`inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl px-6 py-3 text-base font-bold text-warm-white shadow-sm transition disabled:opacity-60 sm:flex-none ${
            channel === 'whatsapp'
              ? 'bg-whatsapp hover:bg-whatsapp-dark'
              : 'bg-chilli hover:bg-chilli-dark'
          }`}
        >
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          <span>
            {!showReview
              ? 'Review booking'
              : channel === 'whatsapp'
                ? 'Save WhatsApp request'
                : instantEligible
                  ? 'Confirm table'
                  : 'Send booking request'}
          </span>
        </button>

        {showReview && (
          <button
            type="button"
            onClick={() => setShowReview(false)}
            className="inline-flex min-h-[48px] items-center rounded-xl border border-border bg-cream px-4 py-2 text-sm font-semibold text-charcoal"
          >
            Edit details
          </button>
        )}
      </div>
    </form>
  );
}
