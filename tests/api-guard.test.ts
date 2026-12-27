import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { guardMutationRequest, readJsonBody } from '@/lib/auth/api-guard';

function request(body: string, type = 'application/json', origin = 'https://cafe.test') {
  return new NextRequest('https://cafe.test/api/account/profile', {
    method: 'POST', body, headers: { host: 'cafe.test', origin, 'content-type': type },
  });
}

describe('Mutation request contract', () => {
  it('accepts same-origin UTF-8 JSON objects', async () => {
    const req = request('{"name":"Café"}', 'application/json; charset=utf-8');
    expect(guardMutationRequest(req)).toBeNull();
    expect(await readJsonBody(req)).toEqual({ ok: true, data: { name: 'Café' } });
  });
  it('rejects other origins and non-JSON media types', () => {
    expect(guardMutationRequest(request('{}', 'application/json', 'https://other.test'))?.status).toBe(403);
    expect(guardMutationRequest(request('{}', 'application/jsonp'))?.status).toBe(415);
  });
  it('limits streamed JSON even when the length is unspecified', async () => {
    const result = await readJsonBody(request(JSON.stringify({ value: 'é'.repeat(524288) })));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.response.status).toBe(413);
  });
  it('rejects invalid body shapes', async () => {
    for (const payload of ['null', '[]', '{']) {
      const result = await readJsonBody(request(payload));
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.response.status).toBe(400);
    }
  });
});
