import { NextRequest, NextResponse } from 'next/server';
import { guardMutationRequest, readJsonBody } from '@/lib/auth/api-guard';
import { requireApiPermission } from '@/lib/auth/session';
import { recordAuditEvent } from '@/lib/audit';
import { getSiteContent, updateSiteContent, type SiteContentMap } from '@/lib/repositories/content';

export async function GET(req: NextRequest) {
  const auth = requireApiPermission(req, 'content:manage');
  if (!auth.ok) return auth.response;

  return NextResponse.json({ content: getSiteContent() });
}

export async function PATCH(req: NextRequest) {
  const guardError = guardMutationRequest(req);
  if (guardError) return guardError;

  const auth = requireApiPermission(req, 'content:manage');
  if (!auth.ok) return auth.response;

  const bodyResult = await readJsonBody(req);
  if (!bodyResult.ok) return bodyResult.response;

  const updated = updateSiteContent(
    bodyResult.data as Partial<SiteContentMap>,
    auth.session.user.id,
  );
  recordAuditEvent({
    actorUserId: auth.session.user.id,
    actorEmail: auth.session.user.email,
    action: 'admin.content.update',
    entityType: 'site_content',
    entityId: 'homepage',
    summary: 'Updated editable homepage/footer copy',
  });
  return NextResponse.json({ content: updated });
}
