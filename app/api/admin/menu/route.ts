import { NextRequest, NextResponse } from 'next/server';
import { guardMutationRequest, readJsonBody } from '@/lib/auth/api-guard';
import { requireApiPermission } from '@/lib/auth/session';
import { recordAuditEvent } from '@/lib/audit';
import {
  createMenuItem,
  listAllMenuItems,
  validateMenuItemInput,
} from '@/lib/repositories/content';

export async function GET(req: NextRequest) {
  const auth = await requireApiPermission(req, 'menu:manage');
  if (!auth.ok) return auth.response;

  return NextResponse.json({ items: await listAllMenuItems() });
}

export async function POST(req: NextRequest) {
  const guardError = guardMutationRequest(req);
  if (guardError) return guardError;

  const auth = await requireApiPermission(req, 'menu:manage');
  if (!auth.ok) return auth.response;

  const bodyResult = await readJsonBody(req);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = await validateMenuItemInput(bodyResult.data);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const created = await createMenuItem(parsed.data);
  await recordAuditEvent({
    actorUserId: auth.session.user.id,
    actorEmail: auth.session.user.email,
    action: 'admin.menu.create',
    entityType: 'menu_item',
    entityId: created.id,
    summary: `Created menu item "${created.name}" (${created.category})`,
  });

  return NextResponse.json({ item: created }, { status: 201 });
}
