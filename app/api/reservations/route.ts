import { NextRequest, NextResponse } from 'next/server';
import { guardMutationRequest, readJsonBody } from '@/lib/auth/api-guard';
import { checkRateLimit, getClientIp } from '@/lib/auth/rate-limit';
import { getSessionFromRequest, requireApiPermission } from '@/lib/auth/session';
import { recordAuditEvent } from '@/lib/audit';
import { getCafeSettings } from '@/lib/repositories/content';
import {
  createReservationRecord,
  listReservationsForUser,
} from '@/lib/repositories/reservations';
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
  const auth = requireApiPermission(req, 'reservation:read_own');
  if (!auth.ok) return auth.response;

  const items = listReservationsForUser(auth.session.user.id);
  return NextResponse.json({ items });
}

/**
 * POST /api/reservations is open to both guests and signed-in customers.
 * Attaches user_id strictly from the trusted server session (never from request body).
 */
export async function POST(req: NextRequest) {
  const guardError = guardMutationRequest(req);
  if (guardError) return guardError;

  const ip = getClientIp(req);
  const rl = checkRateLimit({
    key: `reservation-create:${ip}`,
    limit: 20,
    windowMs: 15 * 60 * 1000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests submitted recently. Please call the cafe or wait a few minutes.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } },
    );
  }

  const bodyResult = await readJsonBody(req);
  if (!bodyResult.ok) return bodyResult.response;
  const body = bodyResult.data;

  const kind = body.kind === 'celebration' ? 'celebration' : 'reservation';
  const session = getSessionFromRequest(req);
  const settings = getCafeSettings();

  const validation = validateReservationInput(
    {
      name: typeof body.name === 'string' ? body.name : '',
      phoneDigits: typeof body.phoneDigits === 'string' ? body.phoneDigits : '',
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
    {
      opens: settings.hoursOpens,
      lastArrival: settings.lastArrival,
      intervalMinutes: settings.intervalMinutes,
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

  const saved = createReservationRecord({
    userId: session?.user.id ?? null,
    kind,
    name: validation.data.name,
    phoneE164: validation.data.phoneE164,
    reservationDate: validation.data.date,
    arrivalTime: validation.data.time,
    arrivalTimeLabel: validation.data.timeLabel,
    guests: validation.data.guests,
    occasion: validation.data.occasion,
    seating: validation.data.seating,
    arrangements: kind === 'celebration' ? arrangements : null,
    notes: validation.data.notes,
  });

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
          notes: saved.notes ?? undefined,
        })
      : formatReservationMessage({
          name: saved.name,
          phoneE164: saved.phoneE164,
          date: saved.reservationDate,
          timeLabel: saved.arrivalTimeLabel,
          guests: saved.guests,
          occasion: saved.occasion,
          seating: saved.seating,
          notes: saved.notes ?? undefined,
          referenceCode: saved.referenceCode,
        });

  const whatsappUrl = buildWhatsAppUrl(message, {
    whatsappNumber: settings.whatsappNumber,
    demoMode: settings.demoMode,
    whatsappConfirmed: settings.whatsappConfirmed,
    allowDemoPreview: settings.allowDemoWhatsappPreview,
  });

  recordAuditEvent({
    actorUserId: session?.user.id ?? null,
    actorEmail: session?.user.email ?? 'guest',
    action: kind === 'celebration' ? 'celebration.created' : 'reservation.created',
    entityType: 'reservation',
    entityId: saved.id,
    summary: `Created ${kind} ${saved.referenceCode} for ${saved.guests} guest(s) on ${saved.reservationDate}`,
  });

  return NextResponse.json(
    {
      reservation: {
        id: saved.id,
        referenceCode: saved.referenceCode,
        kind: saved.kind,
        status: saved.status,
        reservationDate: saved.reservationDate,
        arrivalTimeLabel: saved.arrivalTimeLabel,
        guests: saved.guests,
        occasion: saved.occasion,
        linkedToAccount: saved.userId !== null,
      },
      message,
      whatsappUrl,
    },
    { status: 201 },
  );
}
