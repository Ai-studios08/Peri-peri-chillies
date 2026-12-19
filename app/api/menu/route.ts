import { NextResponse } from 'next/server';
import { getCafeSettings, listPublicMenuItems } from '@/lib/repositories/content';

export const dynamic = 'force-dynamic';

/**
 * Public published-only menu endpoint. Draft or unpriced items are never exposed.
 */
export async function GET() {
  const settings = getCafeSettings();
  const items = listPublicMenuItems();
  return NextResponse.json({
    items,
    menuApproved: settings.menuApproved,
    menuPdfUrl: settings.menuPdfUrl,
  });
}
