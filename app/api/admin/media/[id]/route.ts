import { NextRequest, NextResponse } from 'next/server';
import { guardMutationRequest, readJsonBody } from '@/lib/auth/api-guard';
import { requireApiPermission } from '@/lib/auth/session';
import { recordAuditEvent } from '@/lib/audit';
import {
  deleteMediaAsset,
  updateMediaAssetApproval,
} from '@/lib/media/storage';
import { runInTransaction } from '@/lib/db';
import type { MediaApprovalStatus } from '@/lib/constants';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const guardError = guardMutationRequest(req);
  if (guardError) return guardError;

  const auth = await requireApiPermission(req, 'media:manage');
  if (!auth.ok) return auth.response;

  const bodyResult = await readJsonBody(req);
  if (!bodyResult.ok) return bodyResult.response;
  const body = bodyResult.data;

  const { id } = await context.params;
  if (typeof body.surface === 'string') {
    const surface = body.surface;
    if (!['hero', 'about', 'celebrations', 'auth'].includes(surface)) {
      return NextResponse.json({ error: 'Choose an editorial placement.' }, { status: 400 });
    }
    const ok = await runInTransaction(async db => {
      if (!await db.prepare("SELECT id FROM media_assets WHERE id=? AND approval_status='approved'").get(id)) return false;
      await db.prepare('DELETE FROM media_placements WHERE surface=? AND entity_id IS NULL').run(surface);
      await db.prepare('INSERT INTO media_placements (id, asset_id, surface, created_at) VALUES (?, ?, ?, ?)')
        .run(crypto.randomUUID(), id, surface, new Date().toISOString());
      return true;
    });
    if (!ok) return NextResponse.json({ error: 'Approve this asset before placing it.' }, { status: 409 });
    await recordAuditEvent({ actorUserId: auth.session.user.id, actorEmail: auth.session.user.email,
      action: 'admin.media.place', entityType: 'media_asset', entityId: id, summary: 'Updated ' + surface });
    return NextResponse.json({ ok });
  }
  const status =
    body.approvalStatus === 'approved' ||
    body.approvalStatus === 'draft' ||
    body.approvalStatus === 'archived'
      ? (body.approvalStatus as MediaApprovalStatus)
      : undefined;

  const updated = await updateMediaAssetApproval(id, {
    altText: typeof body.altText === 'string' ? body.altText : undefined,
    sourceCredit: typeof body.sourceCredit === 'string' ? body.sourceCredit : undefined,
    rightsNote: typeof body.rightsNote === 'string' ? body.rightsNote : undefined,
    approvalStatus: status,
    actorUserId: auth.session.user.id,
  });

  if (!updated) {
    return NextResponse.json({ error: 'Media asset not found.' }, { status: 404 });
  }

  await recordAuditEvent({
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

  const auth = await requireApiPermission(req, 'media:manage');
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const res = await deleteMediaAsset(id);
  if (!res.ok) {
    if (res.code === 'in_use') {
      return NextResponse.json(
        { error: `Cannot delete this image while it is referenced by ${res.referenceCount} item(s).` },
        { status: 409 },
      );
    }
    return NextResponse.json({ error: 'Media asset not found.' }, { status: 404 });
  }

  await recordAuditEvent({
    actorUserId: auth.session.user.id,
    actorEmail: auth.session.user.email,
    action: 'admin.media.delete',
    entityType: 'media_asset',
    entityId: id,
    summary: `Deleted media asset ${id}`,
  });
  return NextResponse.json({ ok: true });
}
