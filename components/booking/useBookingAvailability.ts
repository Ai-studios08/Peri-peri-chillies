'use client';

import { useEffect, useState } from 'react';
import type { AvailabilityResponse } from '@/lib/booking/service';
import { isValidDateFormat } from '@/lib/date-time';
import { parseGuestCount } from '@/lib/validation';

interface AvailabilityOptions {
  kind: 'reservation' | 'celebration';
  sourceChannel: 'online' | 'whatsapp';
  date: string;
  guests: string;
  seating?: string;
  hasArrangements?: boolean;
}

interface SlotResult {
  query: string;
  response?: AvailabilityResponse;
  error?: string;
}

export function useBookingAvailability({
  kind, sourceChannel, date, guests, seating, hasArrangements,
}: AvailabilityOptions) {
  const guestCount = parseGuestCount(guests);
  const validDate = isValidDateFormat(date);
  const params = new URLSearchParams({ kind, sourceChannel, date, guests: String(guestCount) });
  if (seating) params.set('seating', seating);
  if (hasArrangements) params.set('hasArrangements', 'true');
  const query = validDate && guestCount !== null ? params.toString() : '';

  const [time, setTime] = useState('');
  const [result, setResult] = useState<SlotResult | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setResult(null);
    if (!query) return;
    const controller = new AbortController();
    const { signal } = controller;
    // A quick series of taps on the guest counter needs only one lookup.
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/availability?${query}`, { cache: 'no-store', signal });
        const data = (await res.json()) as AvailabilityResponse & { error?: string };
        if (signal.aborted) return;
        if (!res.ok) {
          setResult({ query, error: data.error || 'Could not load available times.' });
          return;
        }
        const options = data.slots.filter((slot) => slot.mode !== 'none');
        setTime((prev) => options.some((slot) => slot.time === prev) ? prev : options[0]?.time ?? '');
        setResult({ query, response: data });
      } catch {
        if (!signal.aborted) setResult({ query, error: 'Could not check times. Check your connection and retry.' });
      }
    }, 150);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, attempt]);

  // A newly edited form must never display or submit the previous query's slots.
  const current = result?.query === query ? result : null;
  const availability = current?.response;
  const selectedSlot = availability?.slots.find((slot) => slot.time === time && slot.mode !== 'none');

  return {
    time, setTime, selectedSlot, availability, guestCount,
    dateError: validDate ? null : 'Choose a date to see available times.',
    guestsError: guestCount === null ? 'Enter a whole number of guests from 1 to 100.' : null,
    loading: Boolean(query && !current),
    error: current?.error,
    refresh: () => {
      setResult(null);
      setAttempt((value) => value + 1);
    },
  };
}
