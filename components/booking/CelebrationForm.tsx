'use client';

import { normalizeIndianPhone } from '@/lib/validation';
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  MessageCircle,
  Phone,
} from 'lucide-react';
import { businessConfig } from '@/config/business';
import {
  formatDateForDisplay,
  getTodayKolkataDateString,
} from '@/lib/date-time';
import { type ValidationErrors } from '@/lib/validation';
import { formatCelebrationMessage } from '@/lib/whatsapp';
import type { ReservationCafeInfo } from '@/components/booking/ReservationForm';

const CELEBRATION_OCCASIONS = [
  'Birthday',
  'Anniversary',
  'Kitty Party',
  'Friends Get-together',
  'Other',
] as const;

interface AvailabilitySlot {
  time: string;
  label: string;
  mode: 'instant' | 'request' | 'none';
}

interface ReceiptData {
  id: string;
  referenceCode: string;
  sourceChannel: 'online' | 'whatsapp';
  status: string;
  statusHeadline: string;
  reservationDate: string;
  arrivalTimeLabel: string;
  guests: number;
  occasion: string;
  linkedToAccount: boolean;
  whatsappUrl: string | null;
  message: string;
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
  const [time, setTime] = useState('');
  const [guests, setGuests] = useState('8');
  const [arrangements, setArrangements] = useState('');
  const [notes, setNotes] = useState('');

  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const hasArrangements = Boolean(arrangements.trim());
  const [copied, setCopied] = useState(false);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const idemRef = useRef<string>(makeKey());

  const loadSlots = useCallback(async (targetDate: string, guestCount: string, signal: AbortSignal) => {
    setLoadingSlots(true);
    try {
      const g = Math.min(100, Math.max(1, Number.parseInt(guestCount, 10) || 8));
      const res = await fetch(
        `/api/availability?date=${encodeURIComponent(targetDate)}&guests=${g}&kind=celebration&hasArrangements=${hasArrangements}`,
        { cache: 'no-store', signal },
      );
      if (signal.aborted) return;
      if (!res.ok) throw new Error('Availability failed');
      const data = (await res.json()) as { slots: AvailabilitySlot[] };
      if (signal.aborted) return;
      setSlots(data.slots);
      setTime((prev) =>
        prev && data.slots.some((s) => s.time === prev && s.mode !== 'none')
          ? prev
          : data.slots.find((s) => s.mode !== 'none')?.time ?? '',
      );
    } catch {
      if (signal.aborted) return;
      setSlots([]);
      setTime('');
    } finally {
      if (!signal.aborted) setLoadingSlots(false);
    }
  }, [hasArrangements]);

  useEffect(() => {
    const controller = new AbortController();
    setLoadingSlots(true);
    const timer = setTimeout(() => loadSlots(date, guests, controller.signal), 150);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [date, guests, loadSlots]);

  const previewText = useMemo(() => {
    if (channel !== 'whatsapp') return null;
    const slotLabel = slots.find((s) => s.time === time)?.label || time || '7:00 PM';
    const normalized = normalizeIndianPhone(phoneDigits);
    if (!normalized || !time) return null;
    try {
      return formatCelebrationMessage({
        name: name.trim() || 'Your Name',
        phoneE164: normalized,
        occasion,
        date,
        timeLabel: slotLabel,
        guests: Number.parseInt(guests, 10) || 8,
        arrangements,
        referenceCode: 'PCC-ASSIGNED-ON-SAVE',
      });
    } catch {
      return null;
    }
  }, [channel, slots, time, phoneDigits, name, occasion, date, guests, arrangements]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setSubmitError(null);
    setErrors({});
    try {
      const res = await fetch('/api/reservations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idemRef.current,
        },
        body: JSON.stringify({
          kind: 'celebration',
          sourceChannel: channel,
          name,
          phoneDigits,
          email: email.trim() || undefined,
          date,
          time,
          guests: Number.parseInt(guests, 10) || 8,
          occasion,
          seating: 'No Preference',
          arrangements: arrangements.trim() || undefined,
          notes: notes.trim() || undefined,
          idempotencyKey: idemRef.current,
        }),
      });
      const payload = (await res.json()) as {
        error?: string;
        errors?: ValidationErrors;
        reservation?: Omit<ReceiptData, 'whatsappUrl' | 'message'>;
        whatsappUrl?: string | null;
        message?: string;
      };
      if (!res.ok || !payload.reservation) {
        if (payload.errors) setErrors(payload.errors);
        setSubmitError(payload.error || 'Could not submit your enquiry.');
        return;
      }
      setReceipt({
        ...payload.reservation,
        whatsappUrl: payload.whatsappUrl ?? null,
        message: payload.message ?? '',
      });
    } catch {
      setSubmitError('Network error while saving your enquiry. Tap submit again to retry safely.');
    } finally {
      setSaving(false);
    }
  };

  if (receipt) {
    return (
      <div className="space-y-4 rounded-2xl border border-border bg-warm-white p-6 shadow-md" role="status" aria-live="polite">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-herb" aria-hidden="true" />
          <div>
            <p className="font-mono text-xs font-bold text-coffee">Reference: {receipt.referenceCode}</p>
            <h2 className="font-display mt-1 text-2xl font-bold text-charcoal">{receipt.statusHeadline}</h2>
            <p className="mt-1 text-sm text-muted">
              {receipt.status === 'confirmed' ? 'Your table is confirmed. Contact us for special arrangements.' : 'The café will review space, setup and timing. Keep your reference.'}
            </p>
          </div>
        </div>
        <details className="text-sm">
          <summary className="cursor-pointer py-2 font-semibold">View or copy the saved message</summary>
          <pre className="whitespace-pre-wrap break-words font-body">{receipt.message}</pre>
        </details>
        <div className="flex flex-wrap gap-3">
          <Link
            href={receipt.linkedToAccount ? '/account' : '/reservations/receipt'}
            className="inline-flex min-h-[44px] items-center rounded-xl bg-chilli px-5 py-2 text-sm font-bold text-warm-white"
          >
            {receipt.linkedToAccount ? 'View in My Account' : 'Open Receipt'}
          </Link>
          {receipt.whatsappUrl && (
            <a
              href={receipt.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-whatsapp px-5 py-2 text-sm font-bold text-warm-white"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>Discuss on WhatsApp</span>
            </a>
          )}
          <button
            type="button"
            onClick={async () => {
              try { await navigator.clipboard.writeText(receipt.message); }
              catch { setCopied(false); return; }
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-border bg-cream px-4 py-2 text-sm font-semibold text-charcoal"
          >
            {copied ? <Check className="h-4 w-4 text-herb" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
          <a
            href={`tel:${phoneE164}`}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-border bg-warm-white px-4 py-2 text-sm font-semibold text-charcoal"
          >
            <Phone className="h-4 w-4 text-chilli" aria-hidden="true" />
            <span>Call {phoneDisplay}</span>
          </a>
        </div>
        <button
          type="button"
          onClick={() => {
            idemRef.current = makeKey();
            setReceipt(null);
          }}
          className="text-xs font-semibold text-coffee underline"
        >
          Send another enquiry
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5 rounded-2xl border border-border bg-warm-white p-6 shadow-md">
      <fieldset className="space-y-2">
        <legend className="text-xs font-bold tracking-[0.14em] text-coffee uppercase">
          Choose enquiry channel
        </legend>
        <div className="grid gap-2 sm:grid-cols-2">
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
      </fieldset>

      {submitError && (
        <p role="alert" className="flex items-start gap-2 rounded-xl border border-chilli/30 bg-chilli/5 px-3.5 py-2.5 text-sm text-chilli">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{submitError}</span>
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${formId}-name`} className="mb-1 block text-sm font-semibold text-charcoal">
            Your name *
          </label>
          <input
            id={`${formId}-name`}
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-border bg-cream/35 px-3.5 text-sm text-charcoal"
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
            required
            value={phoneDigits}
            onChange={(e) => setPhoneDigits(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-border bg-cream/35 px-3.5 text-sm text-charcoal"
          />
          {errors.phoneDigits && <p className="mt-1 text-xs text-chilli">{errors.phoneDigits}</p>}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor={`${formId}-occasion`} className="mb-1 block text-sm font-semibold text-charcoal">
            Occasion
          </label>
          <select
            id={`${formId}-occasion`}
            value={occasion}
            onChange={(e) => setOccasion(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-border bg-cream/35 px-3 text-sm text-charcoal"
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
            min={minDate}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-border bg-cream/35 px-3 text-sm text-charcoal"
          />
          <p className="mt-1 text-[11px] text-muted">{formatDateForDisplay(date)}</p>
        </div>
        <div>
          <label htmlFor={`${formId}-guests`} className="mb-1 block text-sm font-semibold text-charcoal">
            Guests *
          </label>
          <input
            id={`${formId}-guests`}
            type="number"
            min={1}
            max={100}
            value={guests}
            onChange={(e) => setGuests(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-border bg-cream/35 px-3 text-sm text-charcoal"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${formId}-time`} className="mb-1 block text-sm font-semibold text-charcoal">
            Preferred arrival (IST) *
          </label>
          <select
            id={`${formId}-time`}
            value={time}
            disabled={loadingSlots}
            onChange={(e) => setTime(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-border bg-cream/35 px-3 text-sm text-charcoal"
          >
            {slots.filter((s) => s.mode !== 'none').map((s) => (
              <option key={s.time} value={s.time}>{s.label} IST</option>
            ))}
          </select>
          {!loadingSlots && !time && <p role="status" className="text-sm text-chilli">No times available. Try another day or call the café.</p>}
          {errors.time && <p className="mt-1 text-xs text-chilli">{errors.time}</p>}
        </div>
        <div>
          <label htmlFor={`${formId}-email`} className="mb-1 block text-sm font-semibold text-charcoal">
            Email (optional)
          </label>
          <input
            id={`${formId}-email`}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-border bg-cream/35 px-3.5 text-sm text-charcoal"
          />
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
          placeholder="Seating setup, cake timing, group food preference..."
          className="min-h-[44px] w-full rounded-xl border border-border bg-cream/35 px-3.5 text-sm text-charcoal"
        />
      </div>

      <div>
        <label htmlFor={`${formId}-notes`} className="mb-1 block text-sm font-semibold text-charcoal">
          Additional notes (private, not included in WhatsApp links)
        </label>
        <textarea
          id={`${formId}-notes`}
          rows={2}
          maxLength={400}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full rounded-xl border border-border bg-cream/35 px-3.5 py-2 text-sm text-charcoal"
        />
      </div>

      {channel === 'whatsapp' && previewText && (
        <pre className="max-h-36 overflow-auto rounded-xl border border-border bg-cream/55 p-3 text-xs whitespace-pre-wrap text-charcoal/85">
          {previewText}
        </pre>
      )}

      <p className="text-xs text-muted">
        All celebration enquiries are saved as pending requests and depend on cafe confirmation.
      </p>

      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={saving || loadingSlots || !date || !time}
          className={`inline-flex min-h-[46px] items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-bold text-warm-white disabled:opacity-60 ${
            channel === 'whatsapp' ? 'bg-whatsapp hover:bg-whatsapp-dark' : 'bg-chilli hover:bg-chilli-dark'
          }`}
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          <span>{channel === 'whatsapp' ? 'Save WhatsApp request' : 'Send celebration enquiry'}</span>
        </button>
        <a
          href={`tel:${phoneE164}`}
          className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-border bg-cream px-4 py-2 text-sm font-semibold text-charcoal"
        >
          <Phone className="h-4 w-4 text-chilli" aria-hidden="true" />
          <span>Call Cafe</span>
        </a>
      </div>
    </form>
  );
}
