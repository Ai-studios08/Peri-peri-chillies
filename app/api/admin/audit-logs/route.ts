import { NextRequest, NextResponse } from 'next/server';
import { requireApiPermission } from '@/lib/auth/session';
import { listAuditLogs } from '@/lib/audit';

export async function GET(req: NextRequest) {
  const auth = await requireApiPermission(req, 'audit:read');
  if (!auth.ok) return auth.response;

  const rawLimit = Number.parseInt(req.nextUrl.searchParams.get('limit') || '120', 10);
  const limit = Number.isFinite(rawLimit) ? rawLimit : 120;
  return NextResponse.json({ items: await listAuditLogs(limit) });
}
