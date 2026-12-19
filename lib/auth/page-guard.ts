import { redirect } from 'next/navigation';
import { getCurrentSession, type ActiveSession } from '@/lib/auth/session';

/**
 * Per-page server-side authorization guard for /admin/* Server Components.
 * Next.js App Router renders layout.tsx and page.tsx in parallel, so every
 * admin page MUST verify admin role BEFORE executing any database query to
 * prevent streaming privileged data inside the RSC payload.
 */
export async function requireAdminPageSession(
  nextPath: string,
): Promise<ActiveSession | null> {
  const session = await getCurrentSession();
  if (!session) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }
  if (session.user.role !== 'admin') {
    return null;
  }
  return session;
}
