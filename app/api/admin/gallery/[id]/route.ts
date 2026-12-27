import { NextRequest, NextResponse } from 'next/server';
import { guardMutationRequest, readJsonBody } from '@/lib/auth/api-guard';
import { isAllowedRequestOrigin } from '@/lib/auth/csrf';
import { requireApiPermission } from '@/lib/auth/session';
import { recordAuditEvent } from '@/lib/audit';
import {
  deleteGalleryPhoto,
  getGalleryPhotoById,
  updateGalleryPhoto,
  validateGalleryInput,
} from '@/lib/repositories/content';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const guardError = guardMutationRequest(req);
  if (guardError) return guardError;

  const auth = await requireApiPermission(req, 'gallery:manage');
  if (!auth.ok) return auth.response;

  const bodyResult = await readJsonBody(req);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = await validateGalleryInput(bodyResult.data);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const { id } = await context.params;
  const updated = await updateGalleryPhoto(id, parsed.data);
  if (!updated) {
    return NextResponse.json({ error: 'Gallery photo not found.' }, { status: 404 });
  }

  await recordAuditEvent({
    actorUserId: auth.session.user.id,
    actorEmail: auth.session.user.email,
    action: 'admin.gallery.update',
    entityType: 'gallery_photo',
    entityId: updated.id,
    summary: `Updated gallery photo "${updated.caption}" (${updated.sourceStatus})`,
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

  const auth = await requireApiPermission(req, 'gallery:manage');
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const existing = await getGalleryPhotoById(id);
  if (!existing) {
    return NextResponse.json({ error: 'Gallery photo not found.' }, { status: 404 });
  }

  await deleteGalleryPhoto(id);
  await recordAuditEvent({
    actorUserId: auth.session.user.id,
    actorEmail: auth.session.user.email,
    action: 'admin.gallery.delete',
    entityType: 'gallery_photo',
    entityId: id,
    summary: `Deleted gallery photo "${existing.caption}"`,
  });

  return NextResponse.json({ ok: true });
}
