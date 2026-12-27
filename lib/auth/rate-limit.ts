import type { NextRequest } from 'next/server';
import { getDb } from '@/lib/db';

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim().slice(0, 64) || 'local';
  }
  const realIp = req.headers.get('x-real-ip');
  return realIp?.trim().slice(0, 64) || 'local';
}

export async function checkRateLimit(options: {
  key: string;
  limit: number;
  windowMs: number;
  nowMs?: number;
}): Promise<RateLimitResult> {
  const { key, limit, windowMs, nowMs = Date.now() } = options;
  const db = getDb();

  // Opportunistic cleanup of expired buckets keeps table compact
  await db.prepare('DELETE FROM rate_limits WHERE reset_at <= ?').run(nowMs);

  const row = await db.prepare(`
    INSERT INTO rate_limits (key, count, reset_at) VALUES (?, 1, ?)
    ON CONFLICT(key) DO UPDATE SET count = rate_limits.count + 1
    RETURNING count, reset_at
  `).get(key, nowMs + windowMs) as { count: number; reset_at: number };
  return {
    allowed: row.count <= limit,
    remaining: Math.max(0, limit - row.count),
    retryAfterSeconds: Math.max(1, Math.ceil((row.reset_at - nowMs) / 1000)),
  };
}
