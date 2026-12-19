import { NextRequest, NextResponse } from 'next/server';
import { guardMutationRequest, readJsonBody } from '@/lib/auth/api-guard';
import { requireApiPermission } from '@/lib/auth/session';
import { recordAuditEvent } from '@/lib/audit';
import {
  deleteMediaAsset,
  updateMediaAssetApproval,
} from '@/lib/media/storage';
import type { MediaApprovalStatus } from '@/lib/constants';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const guardError = guardMutationRequest(req);
  if (guardError) return guardError;

  const auth = requireApiPermission(req, 'media:manage');
  if (!auth.ok) return auth.response;

  const bodyResult = await readJsonBody(req);
  if (!bodyResult.ok) return bodyResult.response;
  const body = bodyResult.data;

  const { id } = await context.params;
  const status =
    body.approvalStatus === 'approved' ||
    body.approvalStatus === 'draft' ||
    body.approvalStatus === 'archived'
      ? (body.approvalStatus as MediaApprovalStatus)
      : undefined;

  const updated = updateMediaAssetApproval(id, {
    altText: typeof body.altText === 'string' ? body.altText : undefined,
    sourceCredit: typeof body.sourceCredit === 'string' ? body.sourceCredit : undefined,
    rightsNote: typeof body.rightsNote === 'string' ? body.rightsNote : undefined,
    approvalStatus: status,
    actorUserId: auth.session.user.id,
  });

  if (!updated) {
    return NextResponse.json({ error: 'Media asset not found.' }, { status: 404 });
  }

  recordAuditEvent({
    actorUserId: auth.session.user.id,
    actorEmail: auth.session.user.email,
    action: 'admin.media.update',
    entityType: 'media_asset',
    entityId: updated.id,
    summary: `Updated media asset ${updated.id} status=${updated.approvalStatus}`,
  });

  return NextResponse.json({ item: updated });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const guardError = guardMutationRequest(req, { requireJson: false });
  if (guardError) return guardError;

  const auth = requireApiPermission(req, 'media:manage');
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const res = deleteMediaAsset(id);
  if (!res.ok) {
    if (res.code === 'in_use') {
      return NextResponse.json(
        { error: `Cannot delete this image while it is referenced by ${res.referenceCount} item(s).` },
        { status: 409 },
      );
    }
    return NextResponse.json({ error: 'Media asset not found.' }, { status: 404 });
  }

  recordAuditEvent({
    actorUserId: auth.session.user.id,
    actorEmail: auth.session.user.email,
    action: 'admin.media.delete',
    entityType: 'media_asset',
    entityId: id,
    summary: `Deleted media asset ${id}`,
  });
  return NextResponse.json({ ok: true });
}
