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

export function checkRateLimit(options: {
  key: string;
  limit: number;
  windowMs: number;
  nowMs?: number;
}): RateLimitResult {
  const { key, limit, windowMs, nowMs = Date.now() } = options;
  const db = getDb();

  // Opportunistic cleanup of expired buckets keeps table compact
  db.prepare('DELETE FROM rate_limits WHERE reset_at <= ?').run(nowMs);

  const row = db
    .prepare('SELECT count, reset_at FROM rate_limits WHERE key = ?')
    .get(key) as { count: number; reset_at: number } | undefined;

  if (!row || row.reset_at <= nowMs) {
    const resetAt = nowMs + windowMs;
    db.prepare(`
      INSERT INTO rate_limits (key, count, reset_at)
      VALUES (?, 1, ?)
      ON CONFLICT(key) DO UPDATE SET count = 1, reset_at = excluded.reset_at
    `).run(key, resetAt);
    return {
      allowed: true,
      remaining: Math.max(0, limit - 1),
      retryAfterSeconds: Math.ceil(windowMs / 1000),
    };
  }

  const nextCount = row.count + 1;
  db.prepare('UPDATE rate_limits SET count = ? WHERE key = ?').run(nextCount, key);

  const retryAfterSeconds = Math.max(1, Math.ceil((row.reset_at - nowMs) / 1000));
  return {
    allowed: nextCount <= limit,
    remaining: Math.max(0, limit - nextCount),
    retryAfterSeconds,
  };
}
