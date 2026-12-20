'use client';

import { useRef, useState } from 'react';
import { validateReservationInput, type ReservationFormInput, type ValidationErrors } from '@/lib/validation';

export interface ReservationCafeInfo {
  hoursOpens: string;
  hoursCloses: string;
  hoursDisplay: string;
  phoneDisplay: string;
  phoneE164: string;
  whatsappConfirmed: boolean;
  directWhatsappUrl: string | null;
}

interface BookingInput extends ReservationFormInput {
  kind: 'reservation' | 'celebration';
  sourceChannel: 'online' | 'whatsapp';
  arrangements?: string;
}

export interface ReceiptSummary {
  kind: BookingInput['kind'];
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

export function useBookingSubmission(formId: string, refresh: () => void) {
  const [receipt, setReceipt] = useState<ReceiptSummary | null>(null);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const bookingKey = useRef<string | null>(null);

  const report = (fields: ValidationErrors, message: string) => {
    setErrors(fields);
    setSubmitError(message);
    const first = Object.keys(fields)[0];
    const field = first === 'phoneDigits' ? 'phone' : first;
    requestAnimationFrame(() => {
      const input = document.getElementById(`${formId}-${field}`);
      const summary = document.getElementById(`${formId}-error`);
      (input?.matches(':enabled') ? input : summary)?.focus();
    });
  };

  const clearErrors = () => {
    setErrors({});
    setSubmitError(null);
  };

  const validate = (input: BookingInput) => {
    // Live slots already account for exceptions to the café's weekly hours.
    const check = validateReservationInput(input, new Date(), { skipSlotCheck: true });
    if (!check.valid) {
      report(check.errors, 'Please check the highlighted fields.');
      return false;
    }
    clearErrors();
    return true;
  };

  const submit = async (input: BookingInput) => {
    if (saving || !validate(input)) return;
    setSaving(true);
    try {
      // Retain one key through retries, including a response lost after a successful write.
      bookingKey.current ??= makeKey();
      const res = await fetch('/api/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': bookingKey.current },
        body: JSON.stringify({ ...input, idempotencyKey: bookingKey.current }),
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
        report(payload.errors ?? {}, payload.error || 'Could not save your booking. Please try again.');
        if (payload.errors?.time || payload.code?.startsWith('slot_')) refresh();
        return;
      }
      setReceipt({
        ...payload.reservation,
        whatsappUrl: payload.whatsappUrl ?? null,
        message: payload.message ?? '',
      });
    } catch {
      report({}, 'Connection error. Your details are still here. Submit again to retry safely.');
    } finally {
      setSaving(false);
    }
  };

  const startOver = () => {
    bookingKey.current = null;
    clearErrors();
    setReceipt(null);
    refresh();
  };

  return { receipt, saving, errors, submitError, validate, submit, clearErrors, startOver };
}
