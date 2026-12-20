'use client';

import { normalizeIndianPhone } from '@/lib/validation';
import React, { useId, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Loader2,
  Phone,
} from 'lucide-react';
import { businessConfig } from '@/config/business';
import {
  formatDateForDisplay,
  getTodayKolkataDateString,
} from '@/lib/date-time';
import { formatCelebrationMessage } from '@/lib/whatsapp';
import { BookingConfirmation } from './BookingConfirmation';
import { useBookingAvailability } from './useBookingAvailability';
import { useBookingSubmission, type ReservationCafeInfo } from './useBookingSubmission';

const CELEBRATION_OCCASIONS = [
  'Birthday',
  'Anniversary',
  'Kitty Party',
  'Friends Get-together',
  'Other',
] as const;

export function CelebrationForm({
  initialUser = null,
  cafeInfo,
}: {
  initialUser?: { name: string; phoneDigits: string; email?: string } | null;
  cafeInfo?: ReservationCafeInfo;
}) {
  const formId = useId();
  const minDate = useMemo(() => getTodayKolkataDateString(), []);
  const phoneDisplay = cafeInfo?.phoneDisplay ?? businessConfig.phoneDisplay;
  const phoneE164 = cafeInfo?.phoneE164 ?? businessConfig.phoneE164;

  const [channel, setChannel] = useState<'online' | 'whatsapp'>('online');
  const [name, setName] = useState(initialUser?.name ?? '');
  const [phoneDigits, setPhoneDigits] = useState(initialUser?.phoneDigits ?? '');
  const [email, setEmail] = useState(initialUser?.email ?? '');
  const [occasion, setOccasion] = useState<string>('Birthday');
  const [date, setDate] = useState(minDate);
  const [guests, setGuests] = useState('8');
  const [arrangements, setArrangements] = useState('');
  const [notes, setNotes] = useState('');

  const {
    availability, time, setTime, selectedSlot, guestCount, loading, error: availError,
    dateError, guestsError, refresh,
  } = useBookingAvailability({
    kind: 'celebration', sourceChannel: channel, date, guests, hasArrangements: Boolean(arrangements.trim()),
  });
  const {
    receipt, saving, errors, submitError, submit, clearErrors, startOver,
  } = useBookingSubmission(formId, refresh);
  const instantEligible = channel === 'online' && selectedSlot?.mode === 'instant';

  const previewText = useMemo(() => {
    if (channel !== 'whatsapp' || !selectedSlot || guestCount === null) return null;
    const normalized = normalizeIndianPhone(phoneDigits);
    if (!normalized) return null;
    return formatCelebrationMessage({
      name: name.trim() || 'Your Name',
      phoneE164: normalized,
      occasion,
      date,
      timeLabel: selectedSlot.label,
      guests: guestCount,
      arrangements,
      referenceCode: 'PCC-ASSIGNED-ON-SAVE',
    });
  }, [channel, selectedSlot, phoneDigits, name, occasion, date, guestCount, arrangements]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (saving || !selectedSlot || guestCount === null) return;
    await submit({
      kind: 'celebration',
      sourceChannel: channel,
      name, phoneDigits, email: email.trim() || undefined,
      date, time, guests: guestCount, occasion,
      seating: 'No Preference',
      arrangements: arrangements.trim() || undefined,
      notes: notes.trim() || undefined,
    });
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
      onSubmit={handleSubmit}
      onChange={submitError ? clearErrors : undefined}
      aria-busy={saving}
      noValidate
      className="@container min-w-0 space-y-5 rounded-2xl border border-border bg-warm-white p-4 shadow-md sm:p-6 xl:p-8"
    >
      <fieldset className="min-w-0 space-y-2">
        <legend className="text-xs font-bold tracking-[0.14em] text-coffee uppercase">
          Choose enquiry channel
        </legend>
        <div className="grid grid-cols-1 gap-2 @md:grid-cols-2">
          <button
            type="button"
            aria-pressed={channel === 'online'}
            onClick={() => setChannel('online')}
            className={`min-h-[48px] rounded-xl border px-4 py-2.5 text-left text-sm font-bold ${
              channel === 'online'
                ? 'border-chilli bg-chilli/5 text-chilli ring-1 ring-chilli'
                : 'border-border bg-cream/35 text-charcoal'
            }`}
          >
            Enquire online
          </button>
          <button
            type="button"
            aria-pressed={channel === 'whatsapp'}
            onClick={() => setChannel('whatsapp')}
            className={`min-h-[48px] rounded-xl border px-4 py-2.5 text-left text-sm font-bold ${
              channel === 'whatsapp'
                ? 'border-whatsapp bg-whatsapp/8 text-whatsapp-dark ring-1 ring-whatsapp'
                : 'border-border bg-cream/35 text-charcoal'
            }`}
          >
            Enquire via WhatsApp
          </button>
        </div>
        {channel === 'whatsapp' && !cafeInfo?.whatsappConfirmed && (
          <p className="rounded-xl border border-paprika/40 bg-paprika/10 px-3.5 py-2.5 text-sm text-[#7D2E0A]">
            WhatsApp chat is currently unavailable. Save a request here or call {phoneDisplay}.
          </p>
        )}
      </fieldset>

      {submitError && (
        <p id={`${formId}-error`} tabIndex={-1} role="alert" className="flex scroll-mt-28 items-start gap-2 rounded-xl border border-chilli/30 bg-chilli/5 px-3.5 py-2.5 text-sm text-chilli">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{submitError}</span>
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 @md:grid-cols-2">
        <div>
          <label htmlFor={`${formId}-name`} className="mb-1 block text-sm font-semibold text-charcoal">
            Your name *
          </label>
          <input
            id={`${formId}-name`}
            type="text"
            autoComplete="name"
            maxLength={80}
            aria-invalid={Boolean(errors.name)}
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="min-h-11 w-full min-w-0 rounded-xl border border-border bg-cream/35 px-3 text-base text-charcoal md:text-sm"
          />
          {errors.name && <p className="mt-1 text-xs text-chilli">{errors.name}</p>}
        </div>
        <div>
          <label htmlFor={`${formId}-phone`} className="mb-1 block text-sm font-semibold text-charcoal">
            Indian mobile (+91) *
          </label>
          <input
            id={`${formId}-phone`}
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            aria-invalid={Boolean(errors.phoneDigits)}
            required
            value={phoneDigits}
            onChange={(e) => setPhoneDigits(e.target.value)}
            className="min-h-11 w-full min-w-0 rounded-xl border border-border bg-cream/35 px-3 text-base text-charcoal md:text-sm"
          />
          {errors.phoneDigits && <p className="mt-1 text-xs text-chilli">{errors.phoneDigits}</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 @md:grid-cols-2 @2xl:grid-cols-3">
        <div className="@md:col-span-2 @2xl:col-span-1">
          <label htmlFor={`${formId}-occasion`} className="mb-1 block text-sm font-semibold text-charcoal">
            Occasion
          </label>
          <select
            id={`${formId}-occasion`}
            value={occasion}
            onChange={(e) => setOccasion(e.target.value)}
            className="min-h-11 w-full min-w-0 rounded-xl border border-border bg-cream/35 px-3 text-base text-charcoal md:text-sm"
          >
            {CELEBRATION_OCCASIONS.map((o) => (
              <option key={o} value={o}>{o}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${formId}-date`} className="mb-1 block text-sm font-semibold text-charcoal">
            Preferred date (IST) *
          </label>
          <input
            id={`${formId}-date`}
            type="date"
            required
            aria-invalid={Boolean(dateError || errors.date)}
            min={minDate}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="min-h-11 w-full min-w-0 rounded-xl border border-border bg-cream/35 px-3 text-base text-charcoal md:text-sm"
          />
          {date && <p className="mt-1 text-xs text-muted">{formatDateForDisplay(date)}</p>}
          {(dateError || errors.date) && <p className="mt-1 text-xs text-chilli">{dateError || errors.date}</p>}
        </div>
        <div>
          <label htmlFor={`${formId}-guests`} className="mb-1 block text-sm font-semibold text-charcoal">
            Guests *
          </label>
          <input
            id={`${formId}-guests`}
            type="number"
            required
            inputMode="numeric"
            aria-invalid={Boolean(guestsError || errors.guests)}
            min={1}
            max={100}
            value={guests}
            onChange={(e) => setGuests(e.target.value)}
            className="min-h-11 w-full min-w-0 rounded-xl border border-border bg-cream/35 px-3 text-base text-charcoal md:text-sm"
          />
          {(guestsError || errors.guests) && <p className="mt-1 text-xs text-chilli">{guestsError || errors.guests}</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 @md:grid-cols-2">
        <div>
          <label htmlFor={`${formId}-time`} className="mb-1 block text-sm font-semibold text-charcoal">
            Preferred arrival (IST) *
          </label>
          <select
            id={`${formId}-time`}
            value={selectedSlot?.time ?? ''}
            required
            disabled={!selectedSlot}
            onChange={(e) => setTime(e.target.value)}
            className="min-h-11 w-full min-w-0 rounded-xl border border-border bg-cream/35 px-3 text-base text-charcoal md:text-sm"
          >
            {!selectedSlot && <option value="">{loading ? 'Checking times...' : 'No time selected'}</option>}
            {availability?.slots.filter((s) => s.mode !== 'none').map((s) => (
              <option key={s.time} value={s.time}>{s.label} IST</option>
            ))}
          </select>
          {availError && (
            <p role="alert" className="mt-1 text-sm text-chilli">
              {availError}{' '}
              <button type="button" onClick={refresh} className="min-h-11 font-semibold underline">Retry</button>
            </p>
          )}
          {availability && !selectedSlot && (
            <p role="status" className="mt-1 text-sm text-chilli">
              {availability.closedReason || 'No times left. Try another day or call the café.'}
            </p>
          )}
          {errors.time && <p className="mt-1 text-xs text-chilli">{errors.time}</p>}
        </div>
        <div>
          <label htmlFor={`${formId}-email`} className="mb-1 block text-sm font-semibold text-charcoal">
            Email (optional)
          </label>
          <input
            id={`${formId}-email`}
            type="email"
            aria-invalid={Boolean(errors.email)}
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="min-h-11 w-full min-w-0 rounded-xl border border-border bg-cream/35 px-3 text-base text-charcoal md:text-sm"
          />
          {errors.email && <p className="mt-1 text-xs text-chilli">{errors.email}</p>}
        </div>
      </div>

      <div>
        <label htmlFor={`${formId}-arr`} className="mb-1 block text-sm font-semibold text-charcoal">
          Arrangements requested (optional)
        </label>
        <input
          id={`${formId}-arr`}
          type="text"
          maxLength={200}
          value={arrangements}
          onChange={(e) => setArrangements(e.target.value)}
          placeholder="Seating or cake timing"
          className="min-h-11 w-full min-w-0 rounded-xl border border-border bg-cream/35 px-3 text-base text-charcoal md:text-sm"
        />
      </div>

      <div>
        <label htmlFor={`${formId}-notes`} className="mb-1 block text-sm font-semibold text-charcoal">
          Private notes (excluded from WhatsApp)
        </label>
        <textarea
          id={`${formId}-notes`}
          rows={2}
          maxLength={400}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full rounded-xl border border-border bg-cream/35 px-3 py-2 text-base text-charcoal md:text-sm"
        />
      </div>

      {channel === 'whatsapp' && previewText && (
        <pre className="max-h-36 overflow-auto rounded-xl border border-border bg-cream/55 p-3 text-xs whitespace-pre-wrap [overflow-wrap:anywhere] text-charcoal/85">
          {previewText}
        </pre>
      )}

      <p className="text-xs leading-relaxed text-muted">
        {instantEligible
          ? 'This time is eligible for instant confirmation. Check your receipt for the final status.'
          : 'The café will review your request and confirm availability.'}{' '}
        Read our <Link href="/privacy" className="font-semibold text-chilli underline">Privacy Policy</Link> and{' '}
        <Link href="/reservation-terms" className="font-semibold text-chilli underline">Reservation Terms</Link>.
      </p>

      <div className="flex flex-col gap-3 @md:flex-row @md:flex-wrap">
        <button
          type="submit"
          disabled={saving || !selectedSlot}
          className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-base font-bold text-warm-white disabled:opacity-60 ${
            channel === 'whatsapp' ? 'bg-whatsapp hover:bg-whatsapp-dark' : 'bg-chilli hover:bg-chilli-dark'
          }`}
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          <span>{channel === 'whatsapp' ? 'Save WhatsApp request' : instantEligible ? 'Confirm table' : 'Send celebration enquiry'}</span>
        </button>
        <a
          href={`tel:${phoneE164}`}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border bg-cream px-4 py-2 text-sm font-semibold text-charcoal"
        >
          <Phone className="h-4 w-4 text-chilli" aria-hidden="true" />
          <span>Call Cafe</span>
        </a>
      </div>
    </form>
  );
}
