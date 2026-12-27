import { NextRequest, NextResponse } from 'next/server';
import { isAllowedRequestOrigin, isJsonContentType } from '@/lib/auth/csrf';

export function guardMutationRequest(
  req: NextRequest,
  options?: { requireJson?: boolean },
): NextResponse | null {
  if (!isAllowedRequestOrigin(req)) {
    return NextResponse.json(
      { error: 'Cross-origin request denied.' },
      { status: 403 },
    );
  }
  if (options?.requireJson !== false && !isJsonContentType(req)) {
    return NextResponse.json(
      { error: 'Expected application/json request body.' },
      { status: 415 },
    );
  }
  return null;
}

export async function readJsonBody(
  req: NextRequest,
): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; response: NextResponse }> {
  try {
    // Multipart images have a separate upload limit. Bound JSON before decoding it.
    const maxBytes = 1024 * 1024;
    const tooLarge = () => ({
      ok: false as const,
      response: NextResponse.json({ error: 'JSON request exceeds 1 MB.' }, { status: 413 }),
    });
    if (Number(req.headers.get('content-length')) > maxBytes) return tooLarge();
    const reader = req.body?.getReader();
    if (!reader) throw new Error('Missing body');
    const decoder = new TextDecoder('utf-8', { fatal: true });
    let bytes = 0;
    let text = '';
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > maxBytes) {
          await reader.cancel();
          return tooLarge();
        }
        text += decoder.decode(value, { stream: true });
      }
    } finally {
      reader.releaseLock();
    }
    const parsed: unknown = JSON.parse(text + decoder.decode());
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        ok: false,
        response: NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 }),
      };
    }
    return { ok: true, data: parsed as Record<string, unknown> };
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Malformed JSON body.' }, { status: 400 }),
    };
  }
}

export function isValidEmail(email: string): boolean {
  return email.length <= 160 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function validatePasswordStrength(password: string): string | null {
  if (password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (password.length > 128) {
    return 'Password must be at most 128 characters long.';
  }
  return null;
}
