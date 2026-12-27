import { NextRequest, NextResponse } from 'next/server';
import { guardMutationRequest } from '@/lib/auth/api-guard';
import { requireApiPermission } from '@/lib/auth/session';
import { recordAuditEvent } from '@/lib/audit';
import { ingestMediaUpload, listMediaAssets } from '@/lib/media/storage';

export async function GET(req: NextRequest) {
  const auth = await requireApiPermission(req, 'media:manage');
  if (!auth.ok) return auth.response;

  return NextResponse.json({ items: await listMediaAssets() });
}

export async function POST(req: NextRequest) {
  // Multipart upload: verify Origin CSRF guard without forcing application/json Content-Type
  const guardError = guardMutationRequest(req, { requireJson: false });
  if (guardError) return guardError;

  const auth = await requireApiPermission(req, 'media:manage');
  if (!auth.ok) return auth.response;

  try {
    const length = Number(req.headers.get('content-length'));
    if (!length || length > 5 * 1024 * 1024 + 65536) {
      return NextResponse.json({ error: 'Choose an image up to 5 MiB.' }, { status: 413 });
    }
    const formData = await req.formData();
    const source = formData.get('sourceKind');
    const file = formData.get('file');
    const altText = String(formData.get('altText') || '');
    const sourceCredit = String(formData.get('sourceCredit') || '');
    const rightsNote = String(formData.get('rightsNote') || '') || null;

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Choose an image file to upload.' }, { status: 400 });
    }

    const arrayBuf = await file.arrayBuffer();
    const result = await ingestMediaUpload({
      bytes: Buffer.from(arrayBuf),
      filename: file.name,
      sourceKind: source === 'photo' || source === 'illustration' ? source : 'unverified',
      providerModel: String(formData.get('providerModel') || ''),
      mimeType: file.type,
      altText,
      sourceCredit,
      rightsNote,
      actorUserId: auth.session.user.id,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    await recordAuditEvent({
      actorUserId: auth.session.user.id,
      actorEmail: auth.session.user.email,
      action: 'admin.media.upload',
      entityType: 'media_asset',
      entityId: result.asset.id,
      summary: `Uploaded draft media asset ${result.asset.id} (${result.asset.width}x${result.asset.height})`,
    });

    return NextResponse.json({ item: result.asset }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Failed to process uploaded image.' }, { status: 400 });
  }
}
