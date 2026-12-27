import { NextRequest, NextResponse } from 'next/server';
import { requireApiPermission } from '@/lib/auth/session';
import { listUserPage } from '@/lib/repositories/users';

export async function GET(req: NextRequest) {
  const auth = await requireApiPermission(req, 'users:manage');
  if (!auth.ok) return auth.response;

  const params = req.nextUrl.searchParams;
  return NextResponse.json(await listUserPage(Number(params.get('page')), params.get('q') || ''));
}
