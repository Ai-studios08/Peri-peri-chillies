import { NextRequest, NextResponse } from 'next/server';
import { BookingError, getAvailability } from '@/lib/booking/service';
import { getTodayKolkataDateString, isValidDateFormat } from '@/lib/date-time';
import { parseGuestCount } from '@/lib/validation';

export const dynamic = 'force-dynamic';

/**
 * Public fresh availability endpoint. Returns slots, policy and alternatives ONLY —
 * never guest names, phone numbers, emails, or table IDs.
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const dateParam = sp.get('date') || getTodayKolkataDateString();
  const guestsParam = sp.get('guests') || '2';
  const kind = sp.get('kind') === 'celebration' ? 'celebration' : 'reservation';
  const sourceChannel = sp.get('sourceChannel') === 'whatsapp' ? 'whatsapp' : 'online';
  const seating = sp.get('seating') || 'No Preference';
  const hasCustomArrangements = sp.get('hasArrangements') === 'true';

  if (!isValidDateFormat(dateParam)) {
    return NextResponse.json(
      { error: 'Please provide a valid date in YYYY-MM-DD format.' },
      { status: 400 },
    );
  }
  const guests = parseGuestCount(guestsParam, { min: 1, max: 100 });
  if (guests === null) {
    return NextResponse.json(
      { error: 'Party size must be a whole number from 1 to 100.' },
      { status: 400 },
    );
  }

  try {
    const result = await getAvailability({
      date: dateParam,
      guests,
      kind,
      sourceChannel,
      seating,
      hasCustomArrangements,
    });
    return NextResponse.json(result, {
      headers: { 'Cache-Control': 'private, no-store, max-age=0' },
    });
  } catch (err) {
    if (err instanceof BookingError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: 'Availability could not be loaded right now.' },
      { status: 500 },
    );
  }
}
