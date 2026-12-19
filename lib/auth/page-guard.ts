import { redirect } from 'next/navigation';
import { hasPermission, type PermissionAction } from '@/lib/auth/permissions';
import { getCurrentSession, type ActiveSession } from '@/lib/auth/session';

/**
 * Per-page server-side authorization guard for /admin/* Server Components.
 * Next.js App Router renders layout.tsx and page.tsx in parallel, so every
 * admin page MUST verify its specific permission BEFORE executing any DB query
 * to prevent streaming privileged data inside the RSC payload.
 */
export async function requireAdminPageSession(
  nextPath: string,
  permission: PermissionAction = 'admin:access',
): Promise<ActiveSession | null> {
  const session = await getCurrentSession();
  if (!session) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }
  if (!hasPermission(session.user.role, permission)) {
    return null;
  }
  return session;
}
