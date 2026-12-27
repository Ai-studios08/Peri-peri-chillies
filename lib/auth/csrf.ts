import type { NextRequest } from 'next/server';

function parseAllowedOrigins(): Set<string> {
  const configured = process.env.ALLOWED_ORIGINS || '';
  const origins = new Set<string>();
  for (const raw of configured.split(',')) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    try {
      origins.add(new URL(trimmed).origin);
    } catch {
      // Ignore malformed entries
    }
  }
  return origins;
}

/**
 * Verifies state-changing API requests originate from the same host or an explicitly
 * configured ALLOWED_ORIGINS entry. Rejects cross-origin browser submissions (CSRF defense).
 */
export function isAllowedRequestOrigin(req: NextRequest): boolean {
  const secFetchSite = req.headers.get('sec-fetch-site');
  if (secFetchSite === 'cross-site') {
    return false;
  }

  const originHeader = req.headers.get('origin');
  const refererHeader = req.headers.get('referer');
  const host = req.headers.get('host');

  if (!originHeader && !refererHeader) {
    // Same-origin non-browser CLI/test callers without Origin/Referer are allowed when
    // using JSON Content-Type (enforced separately in requireJsonBody) unless Sec-Fetch-Site is cross-site.
    return secFetchSite !== 'cross-site';
  }

  let candidateOrigin: string | null = null;
  const raw = originHeader || refererHeader;
  if (raw) {
    try {
      candidateOrigin = new URL(raw).origin;
    } catch {
      return false;
    }
  }
  if (!candidateOrigin) return false;

  const allowed = parseAllowedOrigins();
  if (allowed.has(candidateOrigin)) {
    return true;
  }

  if (host) {
    const candidateUrl = new URL(candidateOrigin);
    if (candidateUrl.host.toLowerCase() === host.toLowerCase()) {
      return true;
    }
  }

  return false;
}

export function isJsonContentType(req: NextRequest): boolean {
  const contentType = req.headers.get('content-type') || '';
  return contentType.split(';', 1)[0].trim().toLowerCase() === 'application/json';
}
