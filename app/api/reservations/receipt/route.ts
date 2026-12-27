import { NextRequest, NextResponse } from 'next/server';
import { guardMutationRequest, readJsonBody } from '@/lib/auth/api-guard';
import {
  clearGuestReceiptCookie,
  getGuestAccessFromRequest,
  resolveGuestAccessToken,
  revokeGuestTokensForReservation,
  setGuestReceiptCookie,
} from '@/lib/auth/guest-access';
import { getCafeSettings } from '@/lib/repositories/content';
import { getReservationByIdForCustomer } from '@/lib/repositories/reservations';
import {
  buildWhatsAppUrl,
  formatCelebrationMessage,
  formatReservationMessage,
} from '@/lib/whatsapp';

/**
 * GET returns the guest receipt authorized strictly by the scoped HttpOnly capability cookie.
 * Reference + phone alone never authorize access.
 */
export async function GET(req: NextRequest) {
  const cap = await getGuestAccessFromRequest(req);
  if (!cap) {
    return NextResponse.json({ reservation: null }, { status: 200 });
  }
  const reservation = await getReservationByIdForCustomer(cap.reservationId);
  if (!reservation) {
    return NextResponse.json({ reservation: null }, { status: 200 });
  }
  const settings = await getCafeSettings();
  const message =
    reservation.kind === 'celebration'
      ? formatCelebrationMessage({
          name: reservation.name,
          phoneE164: reservation.phoneE164,
          occasion: reservation.occasion,
          date: reservation.reservationDate,
          timeLabel: reservation.arrivalTimeLabel,
          guests: reservation.guests,
          arrangements: reservation.arrangements ?? undefined,
          referenceCode: reservation.referenceCode,
        })
      : formatReservationMessage({
          name: reservation.name,
          phoneE164: reservation.phoneE164,
          date: reservation.reservationDate,
          timeLabel: reservation.arrivalTimeLabel,
          guests: reservation.guests,
          occasion: reservation.occasion,
          seating: reservation.seating,
          referenceCode: reservation.referenceCode,
        });

  return NextResponse.json({
    reservation,
    whatsappUrl: buildWhatsAppUrl(message, {
      whatsappNumber: settings.whatsappNumber,
      whatsappConfirmed: settings.whatsappConfirmed,
    }),
    message,
    expiresAt: cap.expiresAt,
  });
}

/**
 * POST exchanges a valid capability token into an HttpOnly cookie so the token
 * can be removed from URLs / browser history immediately.
 */
export async function POST(req: NextRequest) {
  const guardError = guardMutationRequest(req);
  if (guardError) return guardError;

  const bodyResult = await readJsonBody(req);
  if (!bodyResult.ok) return bodyResult.response;
  const rawToken = typeof bodyResult.data.token === 'string' ? bodyResult.data.token.trim() : '';

  const cap = await resolveGuestAccessToken(rawToken);
  if (!cap) {
    return NextResponse.json(
      { error: 'This booking access link is invalid or expired. Please contact the cafe.' },
      { status: 401 },
    );
  }
  const response = NextResponse.json({ ok: true, reservationId: cap.reservationId });
  setGuestReceiptCookie(response, rawToken, cap.expiresAt);
  return response;
}

/** DELETE revokes the guest receipt capability tokens and clears the cookie. */
export async function DELETE(req: NextRequest) {
  const guardError = guardMutationRequest(req, { requireJson: false });
  if (guardError) return guardError;

  const cap = await getGuestAccessFromRequest(req);
  if (cap) {
    await revokeGuestTokensForReservation(cap.reservationId);
  }
  const response = NextResponse.json({ ok: true });
  clearGuestReceiptCookie(response);
  return response;
}
