import { NextRequest, NextResponse } from 'next/server';
import { handleSettingsSave } from '@/lib/admin/settings';
import { requireApiPermission } from '@/lib/auth/session';
import { getCafeSettings } from '@/lib/repositories/content';

export async function GET(req: NextRequest) {
  const auth = await requireApiPermission(req, 'settings:manage');
  if (!auth.ok) return auth.response;

  return NextResponse.json({ settings: await getCafeSettings() });
}

export function PATCH(req: NextRequest) {
  return handleSettingsSave(req, 'settings');
}

export function PUT(req: NextRequest) {
  return handleSettingsSave(req, 'all');
}
