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
  Phone,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import { businessConfig } from '@/config/business';
import {
  generateArrivalTimeSlots,
  getTodayKolkataDateString,
} from '@/lib/date-time';
import { ValidationErrors, validateReservationInput } from '@/lib/validation';

const CELEBRATION_TYPES = [
  'Birthday',
  'Anniversary',
  'Kitty Party',
  'Friends Get-together',
  'Other',
] as const;

interface CelebrationFormProps {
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
  phoneE164?: string;
}

export function CelebrationForm({
  prefill,
  schedule,
  phoneE164 = businessConfig.phoneE164,
}: CelebrationFormProps) {
  const todayIST = useMemo(() => getTodayKolkataDateString(), []);

  const [name, setName] = useState(prefill?.name ?? '');
  const [phoneDigits, setPhoneDigits] = useState(prefill?.phoneDigits ?? '');
  const [occasion, setOccasion] = useState<string>('Birthday');
  const [date, setDate] = useState(todayIST);
  const [guestsInput, setGuestsInput] = useState('8');
  const [arrangements, setArrangements] = useState('');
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
  const activeTime = useMemo(() => {
    const valid = timeSlots.some(
      (s) => s.value === selectedTime && !s.disabled,
    );
    return valid ? selectedTime : firstEnabledSlot;
  }, [timeSlots, selectedTime, firstEnabledSlot]);

  const noSlotsLeftToday = timeSlots.every((s) => s.disabled);

  const [handoff, setHandoff] = useState<{
    message: string;
    whatsappUrl: string | null;
    referenceCode: string;
    linkedToAccount: boolean;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setCopied(false);
    setSubmitError(null);

    const check = validateReservationInput(
      {
        name,
        phoneDigits,
        date,
        time: activeTime,
        guests: guestsInput,
        occasion,
        notes,
      },
      new Date(),
      schedule,
    );

    if (!check.valid) {
      setErrors(check.errors);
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
          kind: 'celebration',
          name: check.data.name,
          phoneDigits,
          date: check.data.date,
          time: check.data.time,
          guests: check.data.guests,
          occasion,
          arrangements,
          notes: check.data.notes,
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
        setSubmitError(payload.error || 'Could not save your celebration enquiry.');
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
      setSubmitError('Network error while saving your enquiry. Please try again.');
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
      // Clipboard API unavailable
    }
  };

  return (
    <div className="space-y-5">
      <form
        onSubmit={handleSubmit}
        noValidate
        className="space-y-4 rounded-2xl border border-border bg-warm-white p-5 shadow-sm sm:p-7"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="cel-name"
              className="mb-1.5 block text-sm font-semibold text-charcoal"
            >
              Your Name <span className="text-chilli">*</span>
            </label>
            <div className="relative">
              <User
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                id="cel-name"
                type="text"
                autoComplete="name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full name"
                className="min-h-[46px] w-full rounded-xl border border-border bg-cream/35 py-2.5 pr-3 pl-10 text-sm text-charcoal focus:border-chilli focus:bg-warm-white focus:outline-none"
              />
            </div>
            {errors.name && (
              <p role="alert" className="mt-1 text-xs font-medium text-chilli">
                {errors.name}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="cel-phone"
              className="mb-1.5 block text-sm font-semibold text-charcoal"
            >
              Mobile Number <span className="text-chilli">*</span>
            </label>
            <div className="flex overflow-hidden rounded-xl border border-border bg-cream/35 focus-within:border-chilli focus-within:bg-warm-white">
              <span className="inline-flex items-center border-r border-border bg-cream-deep/60 px-3 text-sm font-semibold text-charcoal">
                +91
              </span>
              <input
                id="cel-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                maxLength={12}
                required
                value={phoneDigits}
                onChange={(e) => setPhoneDigits(e.target.value)}
                placeholder="10-digit mobile"
                className="min-h-[46px] w-full bg-transparent px-3 py-2.5 text-sm text-charcoal focus:outline-none"
              />
            </div>
            {errors.phoneDigits && (
              <p role="alert" className="mt-1 text-xs font-medium text-chilli">
                {errors.phoneDigits}
              </p>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="cel-occasion"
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
                id="cel-occasion"
                value={occasion}
                onChange={(e) => setOccasion(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-border bg-cream/35 py-2.5 pr-8 pl-10 text-sm text-charcoal focus:border-chilli focus:bg-warm-white focus:outline-none"
              >
                {CELEBRATION_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="cel-guests"
              className="mb-1.5 block text-sm font-semibold text-charcoal"
            >
              Exact Number of Guests <span className="text-chilli">*</span>
            </label>
            <div className="relative">
              <Users
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                id="cel-guests"
                type="number"
                inputMode="numeric"
                min={1}
                max={100}
                step={1}
                required
                value={guestsInput}
                onChange={(e) => setGuestsInput(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-border bg-cream/35 py-2.5 pr-3 pl-10 text-sm text-charcoal focus:border-chilli focus:bg-warm-white focus:outline-none"
              />
            </div>
            {errors.guests && (
              <p role="alert" className="mt-1 text-xs font-medium text-chilli">
                {errors.guests}
              </p>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="cel-date"
              className="mb-1.5 block text-sm font-semibold text-charcoal"
            >
              Preferred Date <span className="text-chilli">*</span>
            </label>
            <div className="relative">
              <Calendar
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                id="cel-date"
                type="date"
                min={todayIST}
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-border bg-cream/35 py-2.5 pr-3 pl-10 text-sm text-charcoal focus:border-chilli focus:bg-warm-white focus:outline-none"
              />
            </div>
            {errors.date && (
              <p role="alert" className="mt-1 text-xs font-medium text-chilli">
                {errors.date}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="cel-time"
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
                id="cel-time"
                value={activeTime}
                disabled={noSlotsLeftToday}
                onChange={(e) => setSelectedTime(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-border bg-cream/35 py-2.5 pr-8 pl-10 text-sm text-charcoal focus:border-chilli focus:bg-warm-white focus:outline-none disabled:opacity-60"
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
              <p role="alert" className="mt-1 text-xs font-medium text-chilli">
                {errors.time}
              </p>
            )}
          </div>
        </div>

        <div>
          <label
            htmlFor="cel-arrangements"
            className="mb-1.5 block text-sm font-semibold text-charcoal"
          >
            Special Arrangements Requested
          </label>
          <input
            id="cel-arrangements"
            type="text"
            maxLength={200}
            value={arrangements}
            onChange={(e) => setArrangements(e.target.value)}
            placeholder="e.g. seating together for 8, open-air preference if available"
            className="min-h-[46px] w-full rounded-xl border border-border bg-cream/35 px-3.5 py-2.5 text-sm text-charcoal placeholder:text-muted/70 focus:border-chilli focus:bg-warm-white focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="cel-notes"
            className="mb-1.5 block text-sm font-semibold text-charcoal"
          >
            Additional Notes
          </label>
          <textarea
            id="cel-notes"
            rows={2}
            maxLength={300}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Any timing flexibility or questions for the cafe team..."
            className="w-full rounded-xl border border-border bg-cream/35 px-3.5 py-2.5 text-sm text-charcoal placeholder:text-muted/70 focus:border-chilli focus:bg-warm-white focus:outline-none"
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

        <div className="flex flex-col gap-3 pt-1 sm:flex-row">
          <button
            type="submit"
            disabled={isSubmitting || noSlotsLeftToday}
            className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-whatsapp px-5 py-3 text-sm font-bold text-warm-white shadow-sm transition hover:bg-whatsapp-dark disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Saving enquiry...</span>
              </>
            ) : (
              <>
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>Plan Your Celebration</span>
              </>
            )}
          </button>

          <a
            href={`tel:${phoneE164}`}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-border bg-cream px-5 py-3 text-sm font-semibold text-charcoal transition hover:bg-cream-deep"
          >
            <Phone className="h-4 w-4 text-chilli" aria-hidden="true" />
            <span>Call Cafe</span>
          </a>
        </div>

        <p className="text-xs text-muted">
          All celebration seating and special arrangements depend on cafe confirmation and current availability.
          {!prefill?.isSignedIn && (
            <>
              {' '}
              <Link href="/login?next=/celebrations" className="font-semibold text-chilli underline">
                Sign in
              </Link>{' '}
              to track your enquiry status online.
            </>
          )}
        </p>
      </form>

      {handoff && (
        <div
          role="region"
          aria-live="polite"
          className="animate-soft-reveal rounded-2xl border-2 border-whatsapp/40 bg-warm-white p-5 shadow-md"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-charcoal">
              Enquiry saved — send in WhatsApp
            </h3>
            <span className="rounded-full bg-cream-deep px-3 py-1 font-mono text-xs font-bold text-coffee">
              Ref: {handoff.referenceCode}
            </span>
          </div>
          <p className="mt-1 text-xs text-muted sm:text-sm">
            Press Send inside WhatsApp to deliver your enquiry. All arrangements are subject to cafe confirmation.
            {handoff.linkedToAccount && (
              <>
                {' '}View status in{' '}
                <Link href="/account" className="font-semibold text-chilli underline">
                  My Bookings
                </Link>
                .
              </>
            )}
          </p>
          <pre className="mt-3 max-h-52 overflow-auto rounded-xl border border-border bg-cream/60 p-3 font-mono text-xs whitespace-pre-wrap text-charcoal">
            {handoff.message}
          </pre>
          <div className="mt-4 flex flex-wrap gap-3">
            {handoff.whatsappUrl && (
              <a
                href={handoff.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-whatsapp px-4 py-2.5 text-sm font-bold text-warm-white hover:bg-whatsapp-dark"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>Open in WhatsApp</span>
              </a>
            )}
            <button
              type="button"
              onClick={copyMessage}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-cream px-4 py-2.5 text-sm font-semibold text-charcoal hover:bg-cream-deep"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-whatsapp" aria-hidden="true" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 text-muted" aria-hidden="true" />
                  <span>Copy Enquiry</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
