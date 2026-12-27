import { NextRequest, NextResponse } from 'next/server';
import { guardMutationRequest, readJsonBody } from '@/lib/auth/api-guard';
import { requireApiPermission } from '@/lib/auth/session';
import { recordAuditEvent } from '@/lib/audit';
import {
  BookingError,
  createReservationAtomically,
  listReservationsPaginated,
} from '@/lib/booking/service';
import {
  listDiningTables,
  listServiceExceptions,
  getActiveBookingPolicy,
  resolveEffectiveScheduleForDate,
} from '@/lib/booking/inventory';
import { getTodayKolkataDateString } from '@/lib/date-time';
import { validateReservationInput } from '@/lib/validation';
import type { ReservationSource } from '@/lib/constants';

const ALLOWED_MANUAL_SOURCES = new Set<ReservationSource>([
  'phone',
  'whatsapp',
  'walk_in',
  'admin_manual',
]);

export async function GET(req: NextRequest) {
  const auth = await requireApiPermission(req, 'reservation:manage_all');
  if (!auth.ok) return auth.response;

  const sp = req.nextUrl.searchParams;
  const page = Number.parseInt(sp.get('page') || '1', 10);
  const pageSize = Number.parseInt(sp.get('pageSize') || '25', 10);
  const date = sp.get('date') || undefined;
  const status = sp.get('status') || undefined;
  const kind = sp.get('kind') || undefined;
  const source = sp.get('source') || undefined;
  const search = sp.get('search') || undefined;

  const paged = await listReservationsPaginated({
    page: Number.isFinite(page) ? page : 1,
    pageSize: Number.isFinite(pageSize) ? pageSize : 25,
    date,
    status,
    kind,
    source,
    search,
  });

  const diaryDate = date || getTodayKolkataDateString();
  return NextResponse.json({
    ...paged,
    diaryDate,
    schedule: await resolveEffectiveScheduleForDate(diaryDate),
    tables: await listDiningTables(),
    exceptions: await listServiceExceptions({ date: diaryDate }),
    policy: await getActiveBookingPolicy(),
  });
}

export async function POST(req: NextRequest) {
  const guardError = guardMutationRequest(req);
  if (guardError) return guardError;

  const auth = await requireApiPermission(req, 'reservation:manage_all');
  if (!auth.ok) return auth.response;

  const bodyResult = await readJsonBody(req);
  if (!bodyResult.ok) return bodyResult.response;
  const body = bodyResult.data;

  const kind = body.kind === 'celebration' ? 'celebration' : 'reservation';
  const rawSource = typeof body.sourceChannel === 'string' ? body.sourceChannel : 'phone';
  const sourceChannel: ReservationSource = ALLOWED_MANUAL_SOURCES.has(
    rawSource as ReservationSource,
  )
    ? (rawSource as ReservationSource)
    : 'admin_manual';

  const validation = validateReservationInput(
    {
      name: typeof body.name === 'string' ? body.name : '',
      phoneDigits: typeof body.phoneDigits === 'string' ? body.phoneDigits : '',
      email: typeof body.email === 'string' ? body.email : undefined,
      date: typeof body.date === 'string' ? body.date : '',
      time: typeof body.time === 'string' ? body.time : '',
      guests:
        typeof body.guests === 'number' || typeof body.guests === 'string'
          ? body.guests
          : '',
      occasion: typeof body.occasion === 'string' ? body.occasion : undefined,
      seating: typeof body.seating === 'string' ? body.seating : undefined,
      notes: typeof body.notes === 'string' ? body.notes : undefined,
    },
    new Date(),
    { skipSlotCheck: true, maxGuests: 100 },
  );

  if (!validation.valid) {
    return NextResponse.json(
      { error: 'Please check the highlighted fields.', errors: validation.errors },
      { status: 400 },
    );
  }

  const preferredTableIds = Array.isArray(body.preferredTableIds)
    ? body.preferredTableIds.filter((v): v is string => typeof v === 'string' && v.length > 0)
    : undefined;

  const key = (req.headers.get('idempotency-key') || '').trim();
  if (key && !/^[a-zA-Z0-9_-]{16,100}$/.test(key)) {
    return NextResponse.json({ error: 'Invalid submission identifier.' }, { status: 400 });
  }
  try {
    const result = await createReservationAtomically({
      idempotencyScope: key ? 'staff:' + auth.session.user.id : null,
      idempotencyKey: key || null,
      userId: null,
      actorRole: auth.session.user.role,
      kind,
      sourceChannel,
      name: validation.data.name,
      phoneE164: validation.data.phoneE164,
      email: validation.data.email,
      date: validation.data.date,
      time: validation.data.time,
      guests: validation.data.guests,
      occasion: validation.data.occasion,
      seating: validation.data.seating,
      arrangements:
        typeof body.arrangements === 'string' ? body.arrangements.trim().slice(0, 200) : null,
      notes: validation.data.notes || null,
      internalNote:
        typeof body.internalNote === 'string' ? body.internalNote.trim().slice(0, 500) : null,
      confirmImmediatelyByStaff: Boolean(body.confirmImmediately),
      preferredTableIds,
    });

    if (result.replayed) {
      return NextResponse.json({ reservation: result.reservation, replayed: true });
    }
    await recordAuditEvent({
      actorUserId: auth.session.user.id,
      actorEmail: auth.session.user.email,
      action: 'staff.reservation.create',
      entityType: 'reservation',
      entityId: result.reservation.id,
      summary: `Manual ${sourceChannel} entry ${result.reservation.referenceCode} (${result.reservation.status})`,
    });

    return NextResponse.json({ reservation: result.reservation }, { status: 201 });
  } catch (err) {
    if (err instanceof BookingError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.statusCode });
    }
    console.error('booking.write_failed staff');
    return NextResponse.json({ error: 'Could not save booking.' }, { status: 500 });
  }
}
