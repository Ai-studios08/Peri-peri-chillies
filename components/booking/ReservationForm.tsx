'use client';

import React, { useId, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Calendar,
  Clock,
  Loader2,
  MessageCircle,
  Minus,
  Plus,
  RefreshCw,
  Users,
} from 'lucide-react';
import { businessConfig } from '@/config/business';
import {
  formatDateForDisplay,
  getTodayKolkataDateString,
} from '@/lib/date-time';
import {
  normalizeIndianPhone,
  OCCASION_OPTIONS,
  SEATING_OPTIONS,
} from '@/lib/validation';
import { formatReservationMessage } from '@/lib/whatsapp';
import { BookingConfirmation } from './BookingConfirmation';
import { useBookingAvailability } from './useBookingAvailability';
import { useBookingSubmission, type ReservationCafeInfo } from './useBookingSubmission';

interface ReservationFormProps {
  initialOccasion?: string;
  initialUser?: { name: string; phoneDigits: string; email?: string } | null;
  cafeInfo?: ReservationCafeInfo;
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
  const [name, setName] = useState(initialUser?.name ?? '');
  const [phoneDigits, setPhoneDigits] = useState(initialUser?.phoneDigits ?? '');
  const [email, setEmail] = useState(initialUser?.email ?? '');
  const [occasion, setOccasion] = useState(initialOccasion);
  const [seating, setSeating] = useState<string>(SEATING_OPTIONS[0]);
  const [notes, setNotes] = useState('');

  const [showReview, setShowReview] = useState(false);
  const {
    availability, selectedSlot, time, setTime, guestCount, loading, error: availError,
    refresh, dateError, guestsError,
  } = useBookingAvailability({ kind: 'reservation', sourceChannel: channel, date, guests: guestsInput, seating });
  const {
    saving, errors, submitError, validate, submit, receipt, startOver, clearErrors,
  } = useBookingSubmission(formId, refresh);
  const instantEligible = channel === 'online' && selectedSlot?.mode === 'instant';

  const whatsappPreview = useMemo(() => {
    if (channel !== 'whatsapp' || !selectedSlot || guestCount === null) return null;
    const normalizedPhone = normalizeIndianPhone(phoneDigits);
    if (!normalizedPhone) return null;
    try {
      return formatReservationMessage({
        name: name.trim() || 'Your Name',
        phoneE164: normalizedPhone,
        date,
        timeLabel: selectedSlot.label,
        guests: guestCount,
        occasion,
        seating,
        referenceCode: 'PCT-ASSIGNED-ON-SAVE',
      });
    } catch {
      return null;
    }
  }, [channel, selectedSlot, phoneDigits, name, date, guestCount, occasion, seating]);

  const resetReview = () => {
    setShowReview(false);
    if (submitError) clearErrors();
  };

  const stepGuests = (delta: number) => {
    const next = guestCount === null ? 1 : Math.min(100, Math.max(1, guestCount + delta));
    setGuestsInput(String(next));
    resetReview();
  };

  const handleReviewOrSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (saving || !selectedSlot || guestCount === null) return;
    const input = {
      kind: 'reservation' as const,
      sourceChannel: channel,
      name, phoneDigits, email: email.trim() || undefined,
      date, time, guests: guestCount, occasion, seating,
      notes: notes.trim() || undefined,
    };

    if (!showReview) {
      if (validate(input)) {
        setShowReview(true);
        requestAnimationFrame(() => document.getElementById(`${formId}-review`)?.focus());
      }
      return;
    }

    await submit(input);
    setShowReview(false);
  };

  if (receipt) {
    return (
      <BookingConfirmation
        receipt={receipt}
        phoneDisplay={phoneDisplay}
        phoneE164={phoneE164}
        onStartOver={startOver}
      />
    );
  }

  return (
    <form
      onSubmit={handleReviewOrSubmit}
      onChange={resetReview}
      aria-busy={saving}
      noValidate
      className="@container min-w-0 space-y-5 rounded-2xl border border-border bg-warm-white p-4 shadow-md sm:space-y-6 sm:p-6 xl:p-8"
    >
      {/* Explicit Booking Channel Selector */}
      <fieldset className="min-w-0 space-y-2.5">
        <legend className="text-xs font-bold tracking-[0.14em] text-coffee uppercase">
          Choose how to book
        </legend>
        <div className="grid grid-cols-1 gap-2.5 @md:grid-cols-2">
          <button
            type="button"
            onClick={() => {
              setChannel('online');
              resetReview();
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
              resetReview();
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
          id={`${formId}-error`}
          tabIndex={-1}
          role="alert"
          className="flex scroll-mt-28 items-start gap-2.5 rounded-xl border border-chilli/40 bg-chilli/8 px-4 py-3 text-sm text-chilli"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{submitError}</span>
        </div>
      )}

      {/* Step 1: Date, Guests, Live IST Availability */}
      <div className="grid grid-cols-1 gap-4 @md:grid-cols-2">
        <div>
          <label htmlFor={`${formId}-date`} className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-charcoal">
            <Calendar className="h-4 w-4 text-chilli" aria-hidden="true" />
            <span>Date (IST)</span>
          </label>
          <input
            id={`${formId}-date`}
            type="date"
            required
            aria-invalid={Boolean(dateError || errors.date)}
            min={minDate}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="min-h-[46px] w-full min-w-0 rounded-xl border border-border bg-cream/35 px-3 text-base text-charcoal focus:border-chilli focus:bg-warm-white md:text-sm"
          />
          {date && (
            <p className="mt-1 text-xs text-muted">{formatDateForDisplay(date)} · Asia/Kolkata (IST)</p>
          )}
          {(dateError || errors.date) && <p className="mt-1 text-xs font-medium text-chilli">{dateError || errors.date}</p>}
        </div>

        <div>
          <label htmlFor={`${formId}-guests`} className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-charcoal">
            <Users className="h-4 w-4 text-chilli" aria-hidden="true" />
            <span>Party size</span>
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={guestCount === 1}
              onClick={() => stepGuests(-1)}
              aria-label="Decrease guest count"
              className="inline-flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-xl border border-border bg-cream text-charcoal hover:bg-cream-deep disabled:opacity-50"
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>
            <input
              id={`${formId}-guests`}
              type="number"
              inputMode="numeric"
              required
              aria-invalid={Boolean(guestsError || errors.guests)}
              min={1}
              max={100}
              value={guestsInput}
              onChange={(e) => setGuestsInput(e.target.value)}
              className="min-h-[46px] w-full min-w-0 rounded-xl border border-border bg-cream/35 px-3 text-center text-base font-bold text-charcoal focus:border-chilli focus:bg-warm-white focus:outline-none"
            />
            <button
              type="button"
              disabled={guestCount === 100}
              onClick={() => stepGuests(1)}
              aria-label="Increase guest count"
              className="inline-flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-xl border border-border bg-cream text-charcoal hover:bg-cream-deep disabled:opacity-50"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          {(guestsError || errors.guests) && <p className="mt-1 text-xs font-medium text-chilli">{guestsError || errors.guests}</p>}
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
              instantEligible
                ? 'bg-herb/15 text-herb'
                : selectedSlot
                  ? 'bg-cream-deep text-coffee'
                  : 'bg-chilli/10 text-chilli'
            }`}>
              {instantEligible
                ? 'Instant confirmation available'
                : selectedSlot
                  ? 'Café confirmation needed'
                  : 'No times available'}
            </span>
          )}
        </div>

        {loading && (
          <div role="status" className="flex items-center gap-2 rounded-xl bg-cream/60 px-4 py-4 text-sm text-muted">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Checking live times for {formatDateForDisplay(date)}...</span>
          </div>
        )}

        {availError && !loading && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-chilli/30 bg-chilli/5 px-4 py-3 text-sm text-chilli">
            <span>{availError}</span>
            <button
              type="button"
              onClick={refresh}
              className="inline-flex min-h-11 items-center gap-1 rounded-lg bg-warm-white px-3 text-xs font-bold text-charcoal"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        )}

        {availability && !selectedSlot && (
          <div className="space-y-3 rounded-xl border border-border bg-cream/60 p-4 text-sm text-charcoal">
            <p className="font-semibold">{availability.closedReason || 'No times left on this date. Try another day.'}</p>
            {availability.alternatives.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {availability.alternatives.map((alt) => (
                  <button
                    key={`${alt.date}-${alt.time}`}
                    type="button"
                    onClick={() => {
                      resetReview();
                      setDate(alt.date);
                      setTime(alt.time);
                    }}
                    className="min-h-11 rounded-lg border border-border bg-warm-white px-3 py-1.5 text-xs font-semibold text-charcoal hover:border-chilli hover:text-chilli"
                  >
                    {formatDateForDisplay(alt.date)} · {alt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {availability && selectedSlot && (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(4.75rem,1fr))] gap-2 @md:grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))]">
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
                    resetReview();
                  }}
                  className={`min-h-11 rounded-lg border px-1 text-xs font-semibold tabular-nums transition @md:text-sm ${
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

      <h2 className="border-t border-border pt-5 text-xs font-bold tracking-[0.14em] text-coffee uppercase">Guest details</h2>
      <div className="grid grid-cols-1 gap-4 @md:grid-cols-2 @4xl:grid-cols-3">
        <div>
          <label htmlFor={`${formId}-name`} className="mb-1.5 block text-sm font-semibold text-charcoal">
            Full name *
          </label>
          <input
            id={`${formId}-name`}
            type="text"
            maxLength={80}
            aria-invalid={Boolean(errors.name)}
            autoComplete="name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your full name"
            className="min-h-[46px] w-full min-w-0 rounded-xl border border-border bg-cream/35 px-3 text-base text-charcoal focus:border-chilli focus:bg-warm-white md:text-sm"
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
              aria-invalid={Boolean(errors.phoneDigits)}
              autoComplete="tel-national"
              required
              value={phoneDigits}
              onChange={(e) => setPhoneDigits(e.target.value)}
              placeholder="98765 43210"
              className="min-h-[46px] w-full min-w-0 rounded-r-xl border border-border bg-cream/35 px-3 text-base text-charcoal focus:border-chilli focus:bg-warm-white md:text-sm"
            />
          </div>
          {errors.phoneDigits && <p className="mt-1 text-xs font-medium text-chilli">{errors.phoneDigits}</p>}
        </div>

        <div>
          <label htmlFor={`${formId}-email`} className="mb-1.5 block text-sm font-semibold text-charcoal">
            Email (optional)
          </label>
          <input
            id={`${formId}-email`}
            type="email"
            aria-invalid={Boolean(errors.email)}
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="min-h-[46px] w-full min-w-0 rounded-xl border border-border bg-cream/35 px-3 text-base text-charcoal focus:border-chilli focus:bg-warm-white md:text-sm"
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
            className="min-h-[46px] w-full min-w-0 rounded-xl border border-border bg-cream/35 px-3 text-base text-charcoal focus:border-chilli focus:bg-warm-white md:text-sm"
          >
            {OCCASION_OPTIONS.map((opt) => (
              <option key={opt.slug} value={opt.label}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={`${formId}-seating`} className="mb-1.5 block text-sm font-semibold text-charcoal">
            Seating preference
          </label>
          <select
            id={`${formId}-seating`}
            value={seating}
            onChange={(e) => setSeating(e.target.value)}
            className="min-h-[46px] w-full min-w-0 rounded-xl border border-border bg-cream/35 px-3 text-base text-charcoal focus:border-chilli focus:bg-warm-white md:text-sm"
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
            Private notes (optional)
          </label>
          <input
            id={`${formId}-notes`}
            type="text"
            maxLength={300}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Allergies, high chair, etc."
            className="min-h-[46px] w-full min-w-0 rounded-xl border border-border bg-cream/35 px-3 text-base text-charcoal focus:border-chilli focus:bg-warm-white md:text-sm"
          />
        </div>
      </div>

      {showReview && selectedSlot && (
        <div id={`${formId}-review`} tabIndex={-1} className="scroll-mt-28 space-y-3 rounded-xl border border-coffee/30 bg-cream/65 p-4 text-sm">
          <p className="font-display text-base font-bold text-charcoal">Review before submitting</p>
          <p className="text-charcoal/90">
            <strong>{guestCount} guest{guestCount === 1 ? '' : 's'}</strong> on{' '}
            <strong>{formatDateForDisplay(date)}</strong> at{' '}
            <strong>{selectedSlot.label} IST</strong> ({occasion}, {seating}).
          </p>
          <p className="text-xs text-muted">
            {channel === 'whatsapp'
              ? 'We save one pending reference in our booking diary first so staff can locate it, then show your pre-filled WhatsApp message (excluding private notes).'
              : instantEligible
                ? 'Submitting immediately reserves an eligible table in our diary.'
                : 'Submitting saves a pending booking request in our diary. The cafe will confirm availability.'}
          </p>
          {channel === 'whatsapp' && whatsappPreview && (
            <pre className="max-h-40 overflow-auto rounded-lg border border-border bg-warm-white p-3 text-xs whitespace-pre-wrap [overflow-wrap:anywhere] text-charcoal/85">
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

      <div className="flex flex-col gap-3 @md:flex-row @md:flex-wrap @md:items-center">
        <button
          type="submit"
          disabled={saving || loading || !selectedSlot}
          className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 py-3 text-base font-bold text-warm-white shadow-sm transition disabled:opacity-60 ${
            channel === 'whatsapp'
              ? 'bg-whatsapp hover:bg-whatsapp-dark'
              : 'bg-chilli hover:bg-chilli-dark'
          }`}
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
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
            onClick={resetReview}
            className="inline-flex min-h-12 items-center justify-center rounded-xl border border-border bg-cream px-4 py-2 text-sm font-semibold text-charcoal"
          >
            Edit details
          </button>
        )}
      </div>
    </form>
  );
}
