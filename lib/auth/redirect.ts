/**
 * Validates post-auth redirect targets so open redirects (e.g. //evil.com, https://...)
 * are always rejected. Allows only same-origin relative paths starting with a single '/'.
 */
export function safeNextPath(raw: unknown, fallback = '/account'): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/')) return fallback;
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) return fallback;
  // Reject control chars, backslashes, or protocol-like sequences inside path
  if (/[\u0000-\u001f\u007f\\]/.test(trimmed)) return fallback;
  try {
    const parsed = new URL(trimmed, 'http://local.invalid');
    if (parsed.origin !== 'http://local.invalid') return fallback;
    // Prevent redirect loops back into auth screens
    if (
      parsed.pathname === '/login' ||
      parsed.pathname === '/register' ||
      parsed.pathname === '/forgot-password' ||
      parsed.pathname === '/reset-password'
    ) {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}
