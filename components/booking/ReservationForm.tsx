'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Calendar,
  Check,
  Clock,
  Copy,
  Loader2,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  ShieldCheck,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import { businessConfig } from '@/config/business';
import {
  generateArrivalTimeSlots,
  getTodayKolkataDateString,
} from '@/lib/date-time';
import {
  OCCASION_OPTIONS,
  OccasionLabel,
  SEATING_OPTIONS,
  ValidationErrors,
  validateReservationInput,
} from '@/lib/validation';

interface ReservationFormProps {
  initialOccasion?: OccasionLabel;
  prefill?: {
    name: string;
    phoneDigits: string;
    isSignedIn: boolean;
  };
  schedule?: {
    opens: string;
    lastArrival: string;
    intervalMinutes: number;
  };
  cafeInfo?: {
    phoneDisplay: string;
    phoneE164: string;
    whatsappNumber: string;
    whatsappConfirmed: boolean;
    demoMode: boolean;
  };
}

export function ReservationForm({
  initialOccasion = 'Casual Visit',
  prefill,
  schedule,
  cafeInfo,
}: ReservationFormProps) {
  const todayIST = useMemo(() => getTodayKolkataDateString(), []);

  const [name, setName] = useState(prefill?.name ?? '');
  const [phoneDigits, setPhoneDigits] = useState(prefill?.phoneDigits ?? '');
  const [date, setDate] = useState(todayIST);
  const [guestsInput, setGuestsInput] = useState('2');
  const [occasion, setOccasion] = useState<string>(initialOccasion);
  const [seating, setSeating] = useState<string>(SEATING_OPTIONS[0]);
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);

  const timeSlots = useMemo(
    () =>
      generateArrivalTimeSlots({
        selectedDateStr: date,
        opens: schedule?.opens,
        lastArrival: schedule?.lastArrival,
        intervalMinutes: schedule?.intervalMinutes,
      }),
    [date, schedule],
  );

  const firstEnabledSlot = useMemo(
    () => timeSlots.find((s) => !s.disabled)?.value ?? '',
    [timeSlots],
  );

  const [selectedTime, setSelectedTime] = useState<string>(firstEnabledSlot);

  // Keep selectedTime valid whenever date changes
  const activeTime = useMemo(() => {
    const stillValid = timeSlots.some(
      (s) => s.value === selectedTime && !s.disabled,
    );
    return stillValid ? selectedTime : firstEnabledSlot;
  }, [timeSlots, selectedTime, firstEnabledSlot]);

  const [handoff, setHandoff] = useState<{
    message: string;
    whatsappUrl: string | null;
    referenceCode: string;
    linkedToAccount: boolean;
  } | null>(null);

  const numericGuests = Number.parseInt(guestsInput, 10);
  const canDecrement = Number.isFinite(numericGuests) && numericGuests > 1;

  const adjustGuests = (delta: number) => {
    const base = Number.isFinite(numericGuests) ? numericGuests : 1;
    const next = Math.min(100, Math.max(1, base + delta));
    setGuestsInput(String(next));
    if (errors.guests) setErrors((prev) => ({ ...prev, guests: undefined }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setCopied(false);
    setSubmitError(null);

    const result = validateReservationInput(
      {
        name,
        phoneDigits,
        date,
        time: activeTime,
        guests: guestsInput,
        occasion,
        seating,
        notes,
      },
      new Date(),
      schedule,
    );

    if (!result.valid) {
      setErrors(result.errors);
      setHandoff(null);
      return;
    }

    setErrors({});
    setIsSubmitting(true);
    try {
      const response = await fetch('/api/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'reservation',
          name: result.data.name,
          phoneDigits,
          date: result.data.date,
          time: result.data.time,
          guests: result.data.guests,
          occasion: result.data.occasion,
          seating: result.data.seating,
          notes: result.data.notes,
        }),
      });
      const payload = (await response.json()) as {
        error?: string;
        errors?: ValidationErrors;
        message?: string;
        whatsappUrl?: string | null;
        reservation?: { referenceCode: string; linkedToAccount: boolean };
      };
      if (!response.ok || !payload.message || !payload.reservation) {
        if (payload.errors) setErrors(payload.errors);
        setSubmitError(payload.error || 'Could not save your request. Please try again.');
        setHandoff(null);
        return;
      }

      setHandoff({
        message: payload.message,
        whatsappUrl: payload.whatsappUrl ?? null,
        referenceCode: payload.reservation.referenceCode,
        linkedToAccount: payload.reservation.linkedToAccount,
      });
    } catch {
      setSubmitError('Network error while saving your request. Please check your connection and retry.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const copyMessage = async () => {
    if (!handoff) return;
    try {
      await navigator.clipboard.writeText(handoff.message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback ignored gracefully
    }
  };

  const noSlotsLeftToday = timeSlots.every((s) => s.disabled);

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        noValidate
        className="space-y-5 rounded-2xl border border-border bg-warm-white p-5 shadow-sm sm:p-7"
      >
        {/* Full Name */}
        <div>
          <label
            htmlFor="res-name"
            className="mb-1.5 block text-sm font-semibold text-charcoal"
          >
            Full Name <span className="text-chilli">*</span>
          </label>
          <div className="relative">
            <User
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              id="res-name"
              name="name"
              type="text"
              autoComplete="name"
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errors.name) setErrors((p) => ({ ...p, name: undefined }));
              }}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? 'res-name-error' : undefined}
              placeholder="Your full name"
              className="min-h-[46px] w-full rounded-xl border border-border bg-cream/35 py-2.5 pr-3.5 pl-10 text-base text-charcoal placeholder:text-muted/70 focus:border-chilli focus:bg-warm-white focus:outline-none sm:text-sm"
            />
          </div>
          {errors.name && (
            <p id="res-name-error" role="alert" className="mt-1.5 text-xs font-medium text-chilli">
              {errors.name}
            </p>
          )}
        </div>

        {/* Indian Mobile Number */}
        <div>
          <label
            htmlFor="res-phone"
            className="mb-1.5 block text-sm font-semibold text-charcoal"
          >
            Mobile Number <span className="text-chilli">*</span>
          </label>
          <div className="flex overflow-hidden rounded-xl border border-border bg-cream/35 focus-within:border-chilli focus-within:bg-warm-white">
            <span className="inline-flex items-center border-r border-border bg-cream-deep/60 px-3.5 text-sm font-semibold text-charcoal">
              +91
            </span>
            <input
              id="res-phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              maxLength={12}
              required
              value={phoneDigits}
              onChange={(e) => {
                setPhoneDigits(e.target.value);
                if (errors.phoneDigits) {
                  setErrors((p) => ({ ...p, phoneDigits: undefined }));
                }
              }}
              aria-invalid={Boolean(errors.phoneDigits)}
              aria-describedby={errors.phoneDigits ? 'res-phone-error' : undefined}
              placeholder="10-digit WhatsApp mobile number"
              className="min-h-[46px] w-full bg-transparent px-3.5 py-2.5 text-base text-charcoal placeholder:text-muted/70 focus:outline-none sm:text-sm"
            />
          </div>
          {errors.phoneDigits && (
            <p id="res-phone-error" role="alert" className="mt-1.5 text-xs font-medium text-chilli">
              {errors.phoneDigits}
            </p>
          )}
        </div>

        {/* Date + Arrival Time */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="res-date"
              className="mb-1.5 block text-sm font-semibold text-charcoal"
            >
              Reservation Date <span className="text-chilli">*</span>
            </label>
            <div className="relative">
              <Calendar
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                id="res-date"
                name="date"
                type="date"
                min={todayIST}
                required
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  if (errors.date) setErrors((p) => ({ ...p, date: undefined }));
                }}
                aria-invalid={Boolean(errors.date)}
                aria-describedby={errors.date ? 'res-date-error' : undefined}
                className="min-h-[46px] w-full rounded-xl border border-border bg-cream/35 py-2.5 pr-3 pl-10 text-base text-charcoal focus:border-chilli focus:bg-warm-white focus:outline-none sm:text-sm"
              />
            </div>
            {errors.date && (
              <p id="res-date-error" role="alert" className="mt-1.5 text-xs font-medium text-chilli">
                {errors.date}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="res-time"
              className="mb-1.5 block text-sm font-semibold text-charcoal"
            >
              Preferred Arrival Time <span className="text-chilli">*</span>
            </label>
            <div className="relative">
              <Clock
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <select
                id="res-time"
                name="time"
                value={activeTime}
                onChange={(e) => {
                  setSelectedTime(e.target.value);
                  if (errors.time) setErrors((p) => ({ ...p, time: undefined }));
                }}
                disabled={noSlotsLeftToday}
                aria-invalid={Boolean(errors.time)}
                aria-describedby={errors.time ? 'res-time-error' : undefined}
                className="min-h-[46px] w-full rounded-xl border border-border bg-cream/35 py-2.5 pr-8 pl-10 text-base text-charcoal focus:border-chilli focus:bg-warm-white focus:outline-none disabled:opacity-60 sm:text-sm"
              >
                {noSlotsLeftToday ? (
                  <option value="">No arrival slots left today — pick another date</option>
                ) : (
                  timeSlots.map((slot) => (
                    <option
                      key={slot.value}
                      value={slot.value}
                      disabled={slot.disabled}
                    >
                      {slot.label} {slot.disabled ? '(Elapsed)' : ''}
                    </option>
                  ))
                )}
              </select>
            </div>
            {errors.time && (
              <p id="res-time-error" role="alert" className="mt-1.5 text-xs font-medium text-chilli">
                {errors.time}
              </p>
            )}
          </div>
        </div>

        {/* Exact Guest Count */}
        <div>
          <label
            htmlFor="res-guests"
            className="mb-1.5 block text-sm font-semibold text-charcoal"
          >
            Number of Guests <span className="text-chilli">*</span>
          </label>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => adjustGuests(-1)}
              disabled={!canDecrement}
              aria-label="Decrease guest count"
              className="inline-flex min-h-[46px] min-w-[46px] items-center justify-center rounded-xl border border-border bg-cream/50 text-charcoal transition hover:bg-cream-deep disabled:opacity-40"
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="relative flex-1">
              <Users
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                id="res-guests"
                name="guests"
                type="number"
                inputMode="numeric"
                min={1}
                max={100}
                step={1}
                required
                value={guestsInput}
                onChange={(e) => {
                  setGuestsInput(e.target.value);
                  if (errors.guests) setErrors((p) => ({ ...p, guests: undefined }));
                }}
                aria-invalid={Boolean(errors.guests)}
                aria-describedby={errors.guests ? 'res-guests-error' : undefined}
                className="min-h-[46px] w-full rounded-xl border border-border bg-cream/35 py-2.5 pr-3.5 pl-10 text-base font-semibold text-charcoal focus:border-chilli focus:bg-warm-white focus:outline-none sm:text-sm"
              />
            </div>
            <button
              type="button"
              onClick={() => adjustGuests(1)}
              aria-label="Increase guest count"
              className="inline-flex min-h-[46px] min-w-[46px] items-center justify-center rounded-xl border border-border bg-cream/50 text-charcoal transition hover:bg-cream-deep"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          {errors.guests && (
            <p id="res-guests-error" role="alert" className="mt-1.5 text-xs font-medium text-chilli">
              {errors.guests}
            </p>
          )}
        </div>

        {/* Optional Occasion & Seating */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="res-occasion"
              className="mb-1.5 block text-sm font-semibold text-charcoal"
            >
              Occasion
            </label>
            <div className="relative">
              <Sparkles
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <select
                id="res-occasion"
                name="occasion"
                value={occasion}
                onChange={(e) => setOccasion(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-border bg-cream/35 py-2.5 pr-8 pl-10 text-base text-charcoal focus:border-chilli focus:bg-warm-white focus:outline-none sm:text-sm"
              >
                {OCCASION_OPTIONS.map((opt) => (
                  <option key={opt.slug} value={opt.label}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="res-seating"
              className="mb-1.5 block text-sm font-semibold text-charcoal"
            >
              Seating Preference
            </label>
            <select
              id="res-seating"
              name="seating"
              value={seating}
              onChange={(e) => setSeating(e.target.value)}
              className="min-h-[46px] w-full rounded-xl border border-border bg-cream/35 px-3.5 py-2.5 text-base text-charcoal focus:border-chilli focus:bg-warm-white focus:outline-none sm:text-sm"
            >
              {SEATING_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Special Requests */}
        <div>
          <label
            htmlFor="res-notes"
            className="mb-1.5 block text-sm font-semibold text-charcoal"
          >
            Special Requests (Optional)
          </label>
          <textarea
            id="res-notes"
            name="notes"
            rows={3}
            maxLength={350}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Any timing note, group setup question or dietary question..."
            className="w-full rounded-xl border border-border bg-cream/35 px-3.5 py-2.5 text-base text-charcoal placeholder:text-muted/70 focus:border-chilli focus:bg-warm-white focus:outline-none sm:text-sm"
          />
        </div>

        {submitError && (
          <p
            role="alert"
            className="rounded-xl border border-chilli/30 bg-chilli/5 px-4 py-3 text-sm font-medium text-chilli"
          >
            {submitError}
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting || noSlotsLeftToday}
          className="flex min-h-[50px] w-full items-center justify-center gap-2.5 rounded-xl bg-whatsapp px-5 py-3 text-base font-bold text-warm-white shadow-sm transition hover:bg-whatsapp-dark active:scale-[0.99] disabled:opacity-60"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              <span>Saving request...</span>
            </>
          ) : (
            <>
              <MessageCircle className="h-5 w-5" aria-hidden="true" />
              <span>Save & Prepare WhatsApp Request</span>
            </>
          )}
        </button>

        <p className="flex items-start gap-2 text-xs leading-relaxed text-muted">
          <ShieldCheck
            className="mt-0.5 h-4 w-4 shrink-0 text-herb"
            aria-hidden="true"
          />
          <span>
            Your request is saved locally for cafe review and prepares a pre-filled WhatsApp message.{' '}
            {!prefill?.isSignedIn && (
              <>
                <Link href="/login?next=/reservation" className="font-semibold text-chilli underline">
                  Sign in
                </Link>{' '}
                to track or cancel requests later.
              </>
            )}
          </span>
        </p>
      </form>

      {/* Interactive WhatsApp handoff card */}
      {handoff && (
        <div
          role="region"
          aria-live="polite"
          aria-label="WhatsApp reservation handoff"
          className="animate-soft-reveal rounded-2xl border-2 border-whatsapp/40 bg-warm-white p-5 shadow-md sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-charcoal">
              Request saved — send it in WhatsApp
            </h2>
            <span className="rounded-full bg-cream-deep px-3 py-1 font-mono text-xs font-bold text-coffee">
              Ref: {handoff.referenceCode}
            </span>
          </div>
          <p className="mt-1.5 text-sm text-muted">
            Your message is ready below. Opening WhatsApp pre-fills this text — press <strong>Send</strong> inside WhatsApp to notify the team. Your reservation is subject to confirmation from Perii Chillies.
            {handoff.linkedToAccount && (
              <>
                {' '}Track status anytime in{' '}
                <Link href="/account" className="font-semibold text-chilli underline">
                  My Bookings
                </Link>
                .
              </>
            )}
          </p>

          {(cafeInfo ? cafeInfo.demoMode && !cafeInfo.whatsappConfirmed : businessConfig.demoMode && !businessConfig.whatsappConfirmed) && (
            <p className="mt-2 rounded-lg border border-paprika/30 bg-cream px-3 py-2 text-xs text-charcoal">
              <strong>Demo notice:</strong> Provisional number{' '}
              <code>+{cafeInfo?.whatsappNumber ?? businessConfig.whatsappNumber}</code> is awaiting final owner WhatsApp confirmation before public launch.
            </p>
          )}

          <pre className="mt-4 max-h-60 overflow-auto rounded-xl border border-border bg-cream/60 p-3.5 font-mono text-xs leading-relaxed whitespace-pre-wrap text-charcoal">
            {handoff.message}
          </pre>

          <div className="mt-4 flex flex-wrap gap-3">
            {handoff.whatsappUrl && (
              <a
                href={handoff.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-whatsapp px-5 py-2.5 text-sm font-bold text-warm-white shadow-sm transition hover:bg-whatsapp-dark sm:flex-none"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>Open in WhatsApp</span>
              </a>
            )}

            <button
              type="button"
              onClick={copyMessage}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-border bg-cream px-4 py-2.5 text-sm font-semibold text-charcoal transition hover:bg-cream-deep"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-whatsapp" aria-hidden="true" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 text-muted" aria-hidden="true" />
                  <span>Copy Booking Details</span>
                </>
              )}
            </button>

            <a
              href={`tel:${cafeInfo?.phoneE164 ?? businessConfig.phoneE164}`}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-border bg-warm-white px-4 py-2.5 text-sm font-semibold text-charcoal transition hover:bg-cream-deep"
            >
              <Phone className="h-4 w-4 text-chilli" aria-hidden="true" />
              <span>Call Cafe</span>
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
