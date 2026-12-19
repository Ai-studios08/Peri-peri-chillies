import { NextRequest, NextResponse } from 'next/server';
import { guardMutationRequest, readJsonBody } from '@/lib/auth/api-guard';
import { requireApiPermission } from '@/lib/auth/session';
import { recordAuditEvent } from '@/lib/audit';
import {
  createBookingPolicyVersion,
  getActiveBookingPolicy,
  listServiceHours,
  updateServiceHours,
  type ServiceHourRecord,
} from '@/lib/booking/inventory';

export async function GET(req: NextRequest) {
  const auth = requireApiPermission(req, 'settings:manage');
  if (!auth.ok) return auth.response;

  return NextResponse.json({
    policy: getActiveBookingPolicy(),
    serviceHours: listServiceHours(),
  });
}

export async function PATCH(req: NextRequest) {
  const guardError = guardMutationRequest(req);
  if (guardError) return guardError;

  const auth = requireApiPermission(req, 'settings:manage');
  if (!auth.ok) return auth.response;

  const bodyResult = await readJsonBody(req);
  if (!bodyResult.ok) return bodyResult.response;
  const body = bodyResult.data;

  try {
    let serviceHours = listServiceHours();
    if (Array.isArray(body.serviceHours)) {
      serviceHours = updateServiceHours(body.serviceHours as ServiceHourRecord[]);
    }

    let policy = getActiveBookingPolicy();
    if (body.policy && typeof body.policy === 'object') {
      const p = body.policy as Record<string, unknown>;
      const slotIntervalMin = Number(p.slotIntervalMin ?? policy.slotIntervalMin);
      const diningDurationMin = Number(p.diningDurationMin ?? policy.diningDurationMin);
      const turnoverBufferMin = Number(p.turnoverBufferMin ?? policy.turnoverBufferMin);
      const advanceHorizonDays = Number(p.advanceHorizonDays ?? policy.advanceHorizonDays);
      const minNoticeMin = Number(p.minNoticeMin ?? policy.minNoticeMin);
      const minPartySize = Number(p.minPartySize ?? policy.minPartySize);
      const maxOnlinePartySize = Number(p.maxOnlinePartySize ?? policy.maxOnlinePartySize);
      const cancellationCutoffMin = Number(p.cancellationCutoffMin ?? policy.cancellationCutoffMin);

      if (![15, 30, 60].includes(slotIntervalMin)) {
        return NextResponse.json({ error: 'Slot interval must be 15, 30, or 60 minutes.' }, { status: 400 });
      }
      if (diningDurationMin < 30 || diningDurationMin > 360) {
        return NextResponse.json({ error: 'Dining duration must be 30–360 minutes.' }, { status: 400 });
      }
      if (turnoverBufferMin < 0 || turnoverBufferMin > 120) {
        return NextResponse.json({ error: 'Turnover buffer must be 0–120 minutes.' }, { status: 400 });
      }
      if (advanceHorizonDays < 1 || advanceHorizonDays > 180) {
        return NextResponse.json({ error: 'Advance booking horizon must be 1–180 days.' }, { status: 400 });
      }
      if (minPartySize < 1 || maxOnlinePartySize < minPartySize || maxOnlinePartySize > 100) {
        return NextResponse.json({ error: 'Invalid online party limits.' }, { status: 400 });
      }

      policy = createBookingPolicyVersion(
        {
          slotIntervalMin,
          diningDurationMin,
          turnoverBufferMin,
          advanceHorizonDays,
          minNoticeMin,
          minPartySize,
          maxOnlinePartySize,
          cancellationCutoffMin,
          allowInstantConfirmation: Boolean(p.allowInstantConfirmation),
          allowCelebrationInstant: Boolean(p.allowCelebrationInstant),
          enforceBufferInClosing: Boolean(p.enforceBufferInClosing),
          pendingConsumesInventory: Boolean(p.pendingConsumesInventory),
        },
        auth.session.user.id,
      );
    }

    recordAuditEvent({
      actorUserId: auth.session.user.id,
      actorEmail: auth.session.user.email,
      action: 'admin.policies.update',
      entityType: 'booking_policy',
      entityId: String(policy.version),
      summary: `Updated service hours / policy v${policy.version} (instant=${policy.allowInstantConfirmation}, dur=${policy.diningDurationMin}m, buf=${policy.turnoverBufferMin}m)`,
    });

    return NextResponse.json({ policy, serviceHours });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Could not update policy.' },
      { status: 400 },
    );
  }
}
