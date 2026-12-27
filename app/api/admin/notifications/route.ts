import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { guardMutationRequest, readJsonBody } from '@/lib/auth/api-guard';
import { requireApiPermission } from '@/lib/auth/session';
import { recordAuditEvent } from '@/lib/audit';
import { getMailTransportStatus } from '@/lib/notifications/mailer';
import {
  listOutboxItems,
  processOutboxBatch,
  retryOutboxItem,
} from '@/lib/notifications/outbox';

function isAuthorizedByWorkerSecret(req: NextRequest): boolean {
  const configured = process.env.OUTBOX_WORKER_SECRET;
  const provided = req.headers.get('x-outbox-secret');
  if (!configured || !provided || configured.length < 16) return false;
  const a = Buffer.from(configured);
  const b = Buffer.from(provided);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function GET(req: NextRequest) {
  const auth = await requireApiPermission(req, 'notifications:manage');
  if (!auth.ok) return auth.response;

  return NextResponse.json({
    transport: getMailTransportStatus(),
    items: await listOutboxItems(150),
  });
}

export async function POST(req: NextRequest) {
  const workerAuth = isAuthorizedByWorkerSecret(req);
  let actorUserId: string | null = null;
  let actorEmail = 'worker:outbox';

  if (!workerAuth) {
    const guardError = guardMutationRequest(req);
    if (guardError) return guardError;
    const auth = await requireApiPermission(req, 'notifications:manage');
    if (!auth.ok) return auth.response;
    actorUserId = auth.session.user.id;
    actorEmail = auth.session.user.email;
  }

  const bodyResult = await readJsonBody(req).catch(() => ({ ok: true as const, data: {} as Record<string, unknown> }));
  const body = bodyResult.ok ? bodyResult.data : {};

  if (!workerAuth && body.action === 'retry' && typeof body.id === 'string') {
    const item = await retryOutboxItem(body.id);
    if (!item) {
      return NextResponse.json({ error: 'Only failed notifications can be retried.' }, { status: 404 });
    }
    await recordAuditEvent({
      actorUserId,
      actorEmail,
      action: 'admin.notification.retry',
      entityType: 'notification_outbox',
      entityId: item.id,
      summary: `Re-queued failed notification ${item.eventKey}`,
    });
    return NextResponse.json({ item });
  }

  const result = await processOutboxBatch({ limit: 25 });
  await recordAuditEvent({
    actorUserId,
    actorEmail,
    action: 'admin.notification.process',
    entityType: 'notification_outbox',
    entityId: 'batch',
    summary: `Processed ${result.processed} outbox item(s): sent=${result.sent}, retried=${result.retried}, failed=${result.failed}`,
  });

  if (workerAuth) return NextResponse.json({ result });
  return NextResponse.json({
    transport: getMailTransportStatus(),
    result,
    items: await listOutboxItems(150),
  });
}
