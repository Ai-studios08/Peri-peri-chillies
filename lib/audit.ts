import crypto from 'node:crypto';
import { getDb } from '@/lib/db';

export interface AuditEventInput {
  actorUserId: string | null;
  actorEmail: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
}

export interface AuditLogEntry {
  id: string;
  actorUserId: string | null;
  actorEmail: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  createdAt: string;
}

/**
 * Persists a concise, non-secret audit record for sensitive auth and admin operations.
 * Never pass passwords, reset tokens, session tokens, or full phone PII into summary.
 */
export async function recordAuditEvent(input: AuditEventInput): Promise<void> {
  const db = getDb();
  await db.prepare(`
    INSERT INTO audit_logs (
      id, actor_user_id, actor_email, action, entity_type, entity_id, summary, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    crypto.randomUUID(),
    input.actorUserId,
    input.actorEmail,
    input.action,
    input.entityType,
    input.entityId ?? null,
    input.summary.slice(0, 400),
    new Date().toISOString(),
  );
}

export async function listAuditLogs(limit = 100): Promise<AuditLogEntry[]> {
  const safeLimit = Math.min(250, Math.max(1, Math.floor(limit)));
  const db = getDb();
  const rows = await db
    .prepare(`
      SELECT id, actor_user_id, actor_email, action, entity_type, entity_id, summary, created_at
      FROM audit_logs
      ORDER BY created_at DESC
      LIMIT ?
    `)
    .all(safeLimit) as Array<{
    id: string;
    actor_user_id: string | null;
    actor_email: string | null;
    action: string;
    entity_type: string;
    entity_id: string | null;
    summary: string;
    created_at: string;
  }>;

  return rows.map((row) => ({
    id: row.id,
    actorUserId: row.actor_user_id,
    actorEmail: row.actor_email,
    action: row.action,
    entityType: row.entity_type,
    entityId: row.entity_id,
    summary: row.summary,
    createdAt: row.created_at,
  }));
}
