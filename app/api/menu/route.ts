import { NextResponse } from 'next/server';
import { getCafeSettings, listPublicMenuItems } from '@/lib/repositories/content';

export async function GET() {
  const settings = getCafeSettings();
  const items = listPublicMenuItems();
  return NextResponse.json({
    menuApproved: settings.menuApproved,
    demoMode: settings.demoMode,
    items,
  });
}
