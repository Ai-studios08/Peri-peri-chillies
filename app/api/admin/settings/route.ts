import { NextRequest, NextResponse } from 'next/server';
import { guardMutationRequest, readJsonBody } from '@/lib/auth/api-guard';
import { requireApiPermission } from '@/lib/auth/session';
import { recordAuditEvent } from '@/lib/audit';
import {
  getCafeSettings,
  updateCafeSettings,
  validateCafeSettingsInput,
} from '@/lib/repositories/content';

export async function GET(req: NextRequest) {
  const auth = requireApiPermission(req, 'settings:manage');
  if (!auth.ok) return auth.response;

  return NextResponse.json({ settings: getCafeSettings() });
}

export async function PATCH(req: NextRequest) {
  const guardError = guardMutationRequest(req);
  if (guardError) return guardError;

  const auth = requireApiPermission(req, 'settings:manage');
  if (!auth.ok) return auth.response;

  const bodyResult = await readJsonBody(req);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = validateCafeSettingsInput(bodyResult.data);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const updated = updateCafeSettings(parsed.data);
  recordAuditEvent({
    actorUserId: auth.session.user.id,
    actorEmail: auth.session.user.email,
    action: 'admin.settings.update',
    entityType: 'cafe_settings',
    entityId: '1',
    summary: `Updated cafe settings (menuApproved=${updated.menuApproved}, whatsappConfirmed=${updated.whatsappConfirmed}, inventoryEnabled=${updated.inventoryEnabled}, publicLaunch=${updated.publicLaunchApproved})`,
  });

  return NextResponse.json({ settings: updated });
}
