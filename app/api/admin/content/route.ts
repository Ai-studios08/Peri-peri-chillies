import { NextRequest, NextResponse } from 'next/server';
import { handleSettingsSave } from '@/lib/admin/settings';
import { requireApiPermission } from '@/lib/auth/session';
import { getSiteContent } from '@/lib/repositories/content';

export async function GET(req: NextRequest) {
  const auth = await requireApiPermission(req, 'content:manage');
  if (!auth.ok) return auth.response;

  return NextResponse.json({ content: await getSiteContent() });
}

export function PATCH(req: NextRequest) {
  return handleSettingsSave(req, 'content');
}
