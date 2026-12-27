import { NextRequest, NextResponse } from 'next/server';
import { guardMutationRequest, readJsonBody } from '@/lib/auth/api-guard';
import { requireApiPermission } from '@/lib/auth/session';
import { recordAuditEvent } from '@/lib/audit';
import {
  createGalleryPhoto,
  listAllGalleryPhotos,
  validateGalleryInput,
} from '@/lib/repositories/content';

export async function GET(req: NextRequest) {
  const auth = await requireApiPermission(req, 'gallery:manage');
  if (!auth.ok) return auth.response;

  return NextResponse.json({ items: await listAllGalleryPhotos() });
}

export async function POST(req: NextRequest) {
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

  const created = await createGalleryPhoto(parsed.data);
  await recordAuditEvent({
    actorUserId: auth.session.user.id,
    actorEmail: auth.session.user.email,
    action: 'admin.gallery.create',
    entityType: 'gallery_photo',
    entityId: created.id,
    summary: `Added gallery photo "${created.caption}" (${created.category})`,
  });

  return NextResponse.json({ item: created }, { status: 201 });
}
