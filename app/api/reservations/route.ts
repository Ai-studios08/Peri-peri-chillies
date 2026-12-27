import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { guardMutationRequest, readJsonBody } from '@/lib/auth/api-guard';
import {
  canReissueGuestAccess,
  issueGuestAccessToken,
  setGuestReceiptCookie,
} from '@/lib/auth/guest-access';
import { checkRateLimit, getClientIp } from '@/lib/auth/rate-limit';
import { getSessionFromRequest, requireApiPermission } from '@/lib/auth/session';
import { recordAuditEvent } from '@/lib/audit';
import { resolveEffectiveScheduleForDate, getActiveBookingPolicy } from '@/lib/booking/inventory';
import {
  BookingError,
  createReservationAtomically,
} from '@/lib/booking/service';
import { getCafeSettings } from '@/lib/repositories/content';
import { listReservationsForUser } from '@/lib/repositories/reservations';
import { validateReservationInput } from '@/lib/validation';
import {
  buildWhatsAppUrl,
  formatCelebrationMessage,
  formatReservationMessage,
} from '@/lib/whatsapp';

/**
 * GET /api/reservations returns ONLY the signed-in user's own reservations.
 * Guests receive 401; customers never see other users' or anonymous guest rows.
 */
export async function GET(req: NextRequest) {
  const auth = await requireApiPermission(req, 'reservation:read_own');
  if (!auth.ok) return auth.response;

  const page = Math.max(1, Math.min(100000, Math.floor(Number(req.nextUrl.searchParams.get('page'))) || 1));
  const items = await listReservationsForUser(auth.session.user.id, page);
  return NextResponse.json({ items: items.slice(0, 25), page, hasMore: items.length > 25 });
}

/**
 * POST /api/reservations handles both online bookings and explicit WhatsApp requests.
 * Resolves identity, permitted channel, duration, instant eligibility, and idempotency on the server.
 */
export async function POST(req: NextRequest) {
  const guardError = guardMutationRequest(req);
  if (guardError) return guardError;

  const ip = getClientIp(req);
  const rl = await checkRateLimit({
    key: `reservation-create:${ip}`,
    limit: 20,
    windowMs: 15 * 60 * 1000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests submitted recently. Please wait a few minutes or call the cafe.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } },
    );
  }

  const bodyResult = await readJsonBody(req);
  if (!bodyResult.ok) return bodyResult.response;
  const body = bodyResult.data;

  const kind = body.kind === 'celebration' ? 'celebration' : 'reservation';
  const requestedChannel = body.sourceChannel === 'whatsapp' ? 'whatsapp' : 'online';
  const session = await getSessionFromRequest(req);

  const policy = await getActiveBookingPolicy();
  const dateStr = typeof body.date === 'string' ? body.date : '';
  const schedule = dateStr ? await resolveEffectiveScheduleForDate(dateStr) : undefined;

  const validation = validateReservationInput(
    {
      name: typeof body.name === 'string' ? body.name : '',
      phoneDigits: typeof body.phoneDigits === 'string' ? body.phoneDigits : '',
      email: typeof body.email === 'string' ? body.email : undefined,
      date: dateStr,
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
    {
      opens: schedule?.opensLocal,
      lastArrival: schedule?.lastArrivalLocal,
      intervalMinutes: policy.slotIntervalMin,
      minNoticeMinutes: policy.minNoticeMin,
      maxGuests: 100,
    },
  );

  if (!validation.valid) {
    return NextResponse.json(
      { error: 'Please check the highlighted fields.', errors: validation.errors },
      { status: 400 },
    );
  }

  const arrangements =
    typeof body.arrangements === 'string'
      ? body.arrangements.trim().slice(0, 200)
      : null;

  const headerKey = req.headers.get('idempotency-key')?.trim();
  const bodyKey = typeof body.idempotencyKey === 'string' ? body.idempotencyKey.trim() : '';
  const idemKey = (headerKey || bodyKey).slice(0, 120) || null;
  // A new receipt cookie and a mobile network change must not change retry identity.
  // The browser supplies a random UUID. Store only its digest for anonymous retries.
  if (!session && idemKey && !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(idemKey)) {
    return NextResponse.json({ error: 'A random UUID is required for guest retries.' }, { status: 400 });
  }
  const idemScope = session ? `user:${session.user.id}` : 'anonymous';

  try {
    const result = await createReservationAtomically({
      userId: session?.user.id ?? null,
      actorRole: session ? session.user.role : 'guest',
      kind,
      sourceChannel: requestedChannel,
      name: validation.data.name,
      phoneE164: validation.data.phoneE164,
      email: validation.data.email,
      date: validation.data.date,
      time: validation.data.time,
      guests: validation.data.guests,
      occasion: validation.data.occasion,
      seating: validation.data.seating,
      arrangements,
      notes: validation.data.notes || null,
      idempotencyScope: idemKey ? idemScope : null,
      idempotencyKey: !session && idemKey ? crypto.createHash('sha256').update(idemKey).digest('hex') : idemKey,
    });

    const settings = await getCafeSettings();
    const saved = result.reservation;

    if (!session && result.replayed && !await canReissueGuestAccess(saved.id)) {
      return NextResponse.json({ error: 'Receipt access was revoked. Please call the café.' }, { status: 403 });
    }
    const message =
      kind === 'celebration'
        ? formatCelebrationMessage({
            name: saved.name,
            phoneE164: saved.phoneE164,
            occasion: saved.occasion,
            date: saved.reservationDate,
            timeLabel: saved.arrivalTimeLabel,
            guests: saved.guests,
            arrangements: saved.arrangements ?? undefined,
            referenceCode: saved.referenceCode,
          })
        : formatReservationMessage({
            name: saved.name,
            phoneE164: saved.phoneE164,
            date: saved.reservationDate,
            timeLabel: saved.arrivalTimeLabel,
            guests: saved.guests,
            occasion: saved.occasion,
            seating: saved.seating,
            referenceCode: saved.referenceCode,
          });

    const whatsappUrl = buildWhatsAppUrl(message, {
      whatsappNumber: settings.whatsappNumber,
      whatsappConfirmed: settings.whatsappConfirmed,
    });

    if (!result.replayed) {
      await recordAuditEvent({
        actorUserId: session?.user.id ?? null,
        actorEmail: session ? session.user.email : 'guest',
        action: kind === 'celebration' ? 'celebration.created' : 'reservation.created',
        entityType: 'reservation',
        entityId: saved.id,
        summary: `Saved ${saved.referenceCode} via ${requestedChannel} (${saved.status}, ${saved.guests} guests)`,
      });
    }

    const statusHeadline =
      saved.status === 'confirmed'
        ? 'Table confirmed'
        : saved.status !== 'pending' ? 'Booking ' + saved.status
        : requestedChannel === 'whatsapp' && whatsappUrl
          ? 'Request saved. Open WhatsApp to send your message.'
          : 'Request received. The café will confirm availability.';

    const response = NextResponse.json(
      {
        reservation: {
          id: saved.id,
          referenceCode: saved.referenceCode,
          kind: saved.kind,
          sourceChannel: saved.sourceChannel,
          status: saved.status,
          statusHeadline,
          reservationDate: saved.reservationDate,
          arrivalTime: saved.arrivalTime,
          arrivalTimeLabel: saved.arrivalTimeLabel,
          guests: saved.guests,
          occasion: saved.occasion,
          seating: saved.seating,
          arrangements: saved.arrangements,
          version: saved.version,
          linkedToAccount: saved.userId !== null,
          canCancel: saved.canCancel,
          canReschedule: saved.canReschedule,
        },
        replayed: result.replayed,
        instantConfirmed: result.instantConfirmed,
        whatsappConfigured: whatsappUrl !== null,
        whatsappUrl,
        message,
        receiptPath: '/reservations/receipt',
      },
      { status: result.replayed ? 200 : 201 },
    );

    if (!session) {
      const cap = await issueGuestAccessToken(saved.id, 'manage');
      setGuestReceiptCookie(response, cap.token, cap.expiresAt);
    }

    return response;
  } catch (err) {
    if (err instanceof BookingError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.statusCode },
      );
    }
    const correlationId = crypto.randomUUID().slice(0, 8);
    console.error(`[booking-create:${correlationId}]`, 'Booking write failed');
    return NextResponse.json(
      {
        error: 'We could not save your booking right now. Please try again or call the cafe.',
        correlationId,
      },
      { status: 500 },
    );
  }
}
