import { readMedia } from '@/lib/media/objects';
import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth/session';
import { getDb } from '@/lib/db';
import { getOriginalsDir, resolveDerivativeFilePath, getMediaAssetById } from '@/lib/media/storage';
import { recipe, variantPath, widths } from '@/lib/media/variants.mjs';

export async function GET(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const missing = () => new NextResponse(null, { status: 404, headers: { 'Cache-Control': 'private, no-store' } });
  const row = await getDb().prepare('SELECT approval_status, width, sha256, version FROM media_assets WHERE id=?').get(id);
  if (!row) return missing();
  const approved = row.approval_status === 'approved';
  if (!approved && (await getSessionFromRequest(req))?.user.role !== 'admin') return missing();

  const params = req.nextUrl.searchParams;
  const version = recipe + '-' + row.version + '-' + String(row.sha256).slice(0, 12);
  if (params.has('v') && params.get('v') !== version) return missing();
  const max = Number(row.width);
  const width = Number(params.get('w') || max);
  if (width !== max && (!widths.includes(width) || width > max)) return missing();
  const format = params.get('f') === 'avif' ? 'avif' : 'webp';
  const file = variantPath(getOriginalsDir(), String(row.sha256), width, format);
  let bytes = await readMedia(getOriginalsDir(), file);
  const prepared = bytes !== null;
  let mime = 'image/' + format;
  if (!bytes) {
    // Allow old v3 uploads to work before their responsive versions are prepared.
    const asset = await getMediaAssetById(id);
    const legacy = asset && resolveDerivativeFilePath(asset);
    if (!legacy) return missing();
    bytes = await readMedia(getOriginalsDir(), legacy);
    if (!bytes) return missing();
    mime = 'image/webp';
  }
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      'Content-Type': mime,
      'Cache-Control': prepared && approved && params.get('v') === version
        ? 'public, max-age=31536000, immutable' : 'private, no-store',
    },
  });
}
