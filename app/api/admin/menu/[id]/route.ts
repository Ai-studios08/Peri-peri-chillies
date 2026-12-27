import { NextRequest, NextResponse } from 'next/server';
import { guardMutationRequest, readJsonBody } from '@/lib/auth/api-guard';
import { isAllowedRequestOrigin } from '@/lib/auth/csrf';
import { requireApiPermission } from '@/lib/auth/session';
import { recordAuditEvent } from '@/lib/audit';
import {
  deleteMenuItem,
  getMenuItemById,
  updateMenuItem,
  validateMenuItemInput,
} from '@/lib/repositories/content';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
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

  const { id } = await context.params;
  const updated = await updateMenuItem(id, parsed.data);
  if (!updated) {
    return NextResponse.json({ error: 'Menu item not found.' }, { status: 404 });
  }

  await recordAuditEvent({
    actorUserId: auth.session.user.id,
    actorEmail: auth.session.user.email,
    action: 'admin.menu.update',
    entityType: 'menu_item',
    entityId: updated.id,
    summary: `Updated menu item "${updated.name}" (approved=${updated.approved})`,
  });

  return NextResponse.json({ item: updated });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!isAllowedRequestOrigin(req)) {
    return NextResponse.json({ error: 'Cross-origin request denied.' }, { status: 403 });
  }

  const auth = await requireApiPermission(req, 'menu:manage');
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const existing = await getMenuItemById(id);
  if (!existing) {
    return NextResponse.json({ error: 'Menu item not found.' }, { status: 404 });
  }

  await deleteMenuItem(id);
  await recordAuditEvent({
    actorUserId: auth.session.user.id,
    actorEmail: auth.session.user.email,
    action: 'admin.menu.delete',
    entityType: 'menu_item',
    entityId: id,
    summary: `Deleted menu item "${existing.name}"`,
  });

  return NextResponse.json({ ok: true });
}
