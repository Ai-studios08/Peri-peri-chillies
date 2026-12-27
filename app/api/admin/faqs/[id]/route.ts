import { NextRequest, NextResponse } from 'next/server';
import { guardMutationRequest, readJsonBody } from '@/lib/auth/api-guard';
import { isAllowedRequestOrigin } from '@/lib/auth/csrf';
import { requireApiPermission } from '@/lib/auth/session';
import { recordAuditEvent } from '@/lib/audit';
import {
  deleteFaq,
  getFaqById,
  updateFaq,
  validateFaqInput,
} from '@/lib/repositories/content';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const guardError = guardMutationRequest(req);
  if (guardError) return guardError;

  const auth = await requireApiPermission(req, 'faq:manage');
  if (!auth.ok) return auth.response;

  const bodyResult = await readJsonBody(req);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = validateFaqInput(bodyResult.data);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const { id } = await context.params;
  const updated = await updateFaq(id, parsed.data);
  if (!updated) {
    return NextResponse.json({ error: 'FAQ not found.' }, { status: 404 });
  }

  await recordAuditEvent({
    actorUserId: auth.session.user.id,
    actorEmail: auth.session.user.email,
    action: 'admin.faq.update',
    entityType: 'faq',
    entityId: updated.id,
    summary: `Updated FAQ "${updated.question.slice(0, 60)}"`,
  });

  return NextResponse.json({ item: updated });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!isAllowedRequestOrigin(req)) {
    return NextResponse.json({ error: 'Cross-origin request denied.' }, { status: 403 });
  }

  const auth = await requireApiPermission(req, 'faq:manage');
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const existing = await getFaqById(id);
  if (!existing) {
    return NextResponse.json({ error: 'FAQ not found.' }, { status: 404 });
  }

  await deleteFaq(id);
  await recordAuditEvent({
    actorUserId: auth.session.user.id,
    actorEmail: auth.session.user.email,
    action: 'admin.faq.delete',
    entityType: 'faq',
    entityId: id,
    summary: `Deleted FAQ "${existing.question.slice(0, 60)}"`,
  });

  return NextResponse.json({ ok: true });
}
