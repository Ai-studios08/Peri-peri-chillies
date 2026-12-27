import { NextRequest, NextResponse } from 'next/server';
import { isAllowedRequestOrigin } from '@/lib/auth/csrf';
import {
  SESSION_COOKIE_NAME,
  clearSessionCookie,
  getSessionFromRequest,
  revokeSessionByToken,
} from '@/lib/auth/session';
import { recordAuditEvent } from '@/lib/audit';

export async function POST(req: NextRequest) {
  if (!isAllowedRequestOrigin(req)) {
    return NextResponse.json(
      { error: 'Cross-origin request denied.' },
      { status: 403 },
    );
  }

  const session = await getSessionFromRequest(req);
  const rawToken = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  await revokeSessionByToken(rawToken);

  if (session) {
    await recordAuditEvent({
      actorUserId: session.user.id,
      actorEmail: session.user.email,
      action: 'auth.logout',
      entityType: 'user',
      entityId: session.user.id,
      summary: 'User signed out and revoked active session',
    });
  }

  const response = NextResponse.json({ ok: true });
  clearSessionCookie(response);
  return response;
}
