import { NextRequest, NextResponse } from 'next/server';
import { requireApiPermission } from '@/lib/auth/session';
import { listAllUsers } from '@/lib/repositories/users';

export async function GET(req: NextRequest) {
  const auth = requireApiPermission(req, 'users:manage');
  if (!auth.ok) return auth.response;

  return NextResponse.json({ items: listAllUsers() });
}
