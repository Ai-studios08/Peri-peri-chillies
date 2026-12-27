import { NextRequest, NextResponse } from 'next/server';
import { getCafeSettings, listPublicMenuItems } from '@/lib/repositories/content';

export const dynamic = 'force-dynamic';

/**
 * Public published-only menu endpoint. Draft or unpriced items are never exposed.
 */
export async function GET(req: NextRequest) {
  const settings = await getCafeSettings();
  const page = Math.min(100000, Math.max(1, Math.floor(Number(req.nextUrl.searchParams.get('page'))) || 1));
  const items = await listPublicMenuItems({ limit: 101, offset: (page - 1) * 100 });
  return NextResponse.json({
    page, hasMore: items.length > 100, items: items.slice(0, 100),
    menuApproved: settings.menuApproved,
    menuPdfUrl: settings.menuPdfUrl,
  });
}
