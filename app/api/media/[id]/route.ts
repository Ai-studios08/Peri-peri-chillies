import fs from 'node:fs';
import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth/session';
import {
  getMediaAssetById,
  resolveDerivativeFilePath,
} from '@/lib/media/storage';

/**
 * Serves controlled media derivatives. Approved assets are publicly readable;
 * draft/archived assets are strictly restricted to signed-in admins.
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const asset = getMediaAssetById(id);
  if (!asset) {
    return NextResponse.json({ error: 'Media not found.' }, { status: 404 });
  }

  if (asset.approvalStatus !== 'approved') {
    const session = getSessionFromRequest(req);
    if (!session || session.user.role !== 'admin') {
      return NextResponse.json({ error: 'Media not found.' }, { status: 404 });
    }
  }

  const derivPath = resolveDerivativeFilePath(asset);
  if (!derivPath) {
    return NextResponse.json({ error: 'Derivative file missing.' }, { status: 404 });
  }

  const bytes = fs.readFileSync(derivPath);
  return new NextResponse(bytes, {
    status: 200,
    headers: {
      'Content-Type': 'image/webp',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control':
        asset.approvalStatus === 'approved'
          ? 'public, max-age=31536000, immutable'
          : 'private, no-store, max-age=0',
    },
  });
}
