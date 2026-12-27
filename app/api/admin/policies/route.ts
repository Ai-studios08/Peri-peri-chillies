import { NextRequest, NextResponse } from 'next/server';
import { handleSettingsSave } from '@/lib/admin/settings';
import { requireApiPermission } from '@/lib/auth/session';
import { getActiveBookingPolicy, listServiceHours } from '@/lib/booking/inventory';

export async function GET(req: NextRequest) {
  const auth = await requireApiPermission(req, 'settings:manage');
  if (!auth.ok) return auth.response;

  return NextResponse.json({
    policy: await getActiveBookingPolicy(),
    serviceHours: await listServiceHours(),
  });
}

export function PATCH(req: NextRequest) {
  return handleSettingsSave(req, 'policies');
}
