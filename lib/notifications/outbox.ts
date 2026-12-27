import crypto from 'node:crypto';
import type { Database } from '@/lib/db';
import { getDb } from '@/lib/db';
import { formatDateForDisplay } from '@/lib/date-time';
import { sendEmail, type EmailProvider } from '@/lib/notifications/mailer';

export interface OutboxRecord {
  id: string;
  eventKey: string;
  reservationId: string | null;
  channel: 'email' | 'internal_inbox';
  recipient: string;
  template: string;
  subject: string;
  status: 'pending' | 'sent' | 'failed' | 'cancelled';
  attempts: number;
  maxAttempts: number;
  nextAttemptAt: string;
  lastError: string | null;
  sentAt: string | null;
  createdAt: string;
  updatedAt: string;
}

function mapOutboxRow(row: Record<string, unknown>): OutboxRecord {
  return {
    id: String(row.id),
    eventKey: String(row.event_key),
    reservationId: row.reservation_id ? String(row.reservation_id) : null,
    channel: row.channel as 'email' | 'internal_inbox',
    recipient: String(row.recipient),
    template: String(row.template),
    subject: String(row.subject),
    status: row.status as OutboxRecord['status'],
    attempts: Number(row.attempts),
    maxAttempts: Number(row.max_attempts),
    nextAttemptAt: String(row.next_attempt_at),
    lastError: row.last_error ? String(row.last_error) : null,
    sentAt: row.sent_at ? String(row.sent_at) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

/**
 * Enqueues a reservation notification inside an active DB transaction using a
 * unique event_key so retries/replays never create duplicate emails.
 */
export async function enqueueReservationNotification(
  db: Database,
  input: {
    eventKey: string;
    reservationId: string;
    recipientEmail: string | null;
    referenceCode: string;
    guestName: string;
    status: string;
    reservationDate: string;
    arrivalTimeLabel: string;
    guests: number;
    template: 'booking_received' | 'booking_confirmed' | 'booking_declined' | 'booking_cancelled' | 'booking_rescheduled';
    publicNote?: string | null;
  },
): Promise<void> {
  if (!input.recipientEmail) return;
  const now = new Date().toISOString();
  const formattedDate = formatDateForDisplay(input.reservationDate);
  const subjectMap: Record<typeof input.template, string> = {
    booking_received: `Request received (${input.referenceCode}) — Perii Chillies Ashiyana`,
    booking_confirmed: `Table confirmed (${input.referenceCode}) — Perii Chillies Ashiyana`,
    booking_declined: `Booking update (${input.referenceCode}) — Perii Chillies Ashiyana`,
    booking_cancelled: `Booking cancelled (${input.referenceCode}) — Perii Chillies Ashiyana`,
    booking_rescheduled: `Booking updated (${input.referenceCode}) — Perii Chillies Ashiyana`,
  };
  const bodyLines = [
    `Hello ${input.guestName},`,
    '',
    `Reference: ${input.referenceCode}`,
    `Status: ${input.status.toUpperCase()}`,
    `Date: ${formattedDate}`,
    `Time: ${input.arrivalTimeLabel} IST`,
    `Guests: ${input.guests}`,
    ...(input.publicNote ? ['', `Cafe note: ${input.publicNote}`] : []),
    '',
    'For changes or questions, please visit your account/receipt page or call Perii Chillies – Ashiyana.',
  ];

  await db.prepare(`
    INSERT INTO notification_outbox (
      id, event_key, reservation_id, channel, recipient, template, subject,
      payload_json, status, attempts, max_attempts, next_attempt_at,
      last_error, sent_at, created_at, updated_at
    ) VALUES (?, ?, ?, 'email', ?, ?, ?, ?, 'pending', 0, 5, ?, NULL, NULL, ?, ?)
    ON CONFLICT(event_key) DO NOTHING
  `).run(
    crypto.randomUUID(),
    input.eventKey,
    input.reservationId,
    input.recipientEmail,
    input.template,
    subjectMap[input.template],
    JSON.stringify({ text: bodyLines.join('\n') }),
    now,
    now,
    now,
  );
}

/**
 * Cancels unsent confirmation/update notifications once a booking is cancelled
 * so delayed workers never send stale confirmations.
 */
export async function cancelStaleReservationNotifications(
  db: Database,
  reservationId: string,
  excludeEventKey?: string,
): Promise<number> {
  const now = new Date().toISOString();
  const res = excludeEventKey
    ? await db
        .prepare(`
          UPDATE notification_outbox
          SET status = 'cancelled', updated_at = ?
          WHERE reservation_id = ? AND status IN ('pending', 'failed') AND event_key != ?
        `)
        .run(now, reservationId, excludeEventKey)
    : await db
        .prepare(`
          UPDATE notification_outbox
          SET status = 'cancelled', updated_at = ?
          WHERE reservation_id = ? AND status IN ('pending', 'failed')
        `)
        .run(now, reservationId);
  return Number(res.changes);
}

export async function listOutboxItems(limit = 100): Promise<OutboxRecord[]> {
  const db = getDb();
  const safeLimit = Math.min(Math.max(limit, 1), 250);
  const rows = await db
    .prepare(
      'SELECT * FROM notification_outbox ORDER BY created_at DESC LIMIT ?',
    )
    .all(safeLimit) as Array<Record<string, unknown>>;
  return rows.map(mapOutboxRow);
}

export async function retryOutboxItem(id: string): Promise<OutboxRecord | null> {
  const db = getDb();
  const now = new Date().toISOString();
  const res = await db
    .prepare(`
      UPDATE notification_outbox
      SET status = 'pending', attempts = 0, next_attempt_at = ?, last_error = NULL, updated_at = ?
      WHERE id = ? AND status = 'failed'
    `)
    .run(now, now, id);
  if (Number(res.changes) === 0) return null;
  const row = await db
    .prepare('SELECT * FROM notification_outbox WHERE id = ?')
    .get(id) as Record<string, unknown> | undefined;
  return row ? mapOutboxRow(row) : null;
}

export async function processOutboxBatch(options?: {
  limit?: number;
  now?: Date;
  provider?: EmailProvider;
}): Promise<{ processed: number; sent: number; retried: number; failed: number }> {
  const db = getDb();
  const limit = Math.min(Math.max(options?.limit ?? 20, 1), 100);
  const nowDate = options?.now ?? new Date();
  const nowIso = nowDate.toISOString();

  const dueRows = await db
    .prepare(`
      SELECT * FROM notification_outbox
      WHERE status = 'pending' AND channel = 'email' AND next_attempt_at <= ?
      ORDER BY created_at ASC
      LIMIT ?
    `)
    .all(nowIso, limit) as Array<Record<string, unknown>>;

  let sent = 0;
  let retried = 0;
  let failed = 0;

  for (const row of dueRows) {
    const id = String(row.id);
    // Compare-and-swap the due timestamp before yielding to SMTP. A crashed worker
    // leaves a bounded lease. Never hold a SQLite transaction across network I/O.
    const lease = new Date(nowDate.getTime() + 5 * 60_000).toISOString();
    const claimed = await db.prepare(`
      UPDATE notification_outbox SET next_attempt_at = ?
      WHERE id = ? AND status = 'pending' AND next_attempt_at = ? AND next_attempt_at <= ?
    `).run(lease, id, String(row.next_attempt_at), nowIso);
    if (!claimed.changes) continue;
    const attempts = Number(row.attempts) + 1;
    const maxAttempts = Number(row.max_attempts);
    const template = String(row.template);
    const reservationId = row.reservation_id ? String(row.reservation_id) : null;

    // Guard against sending a stale confirmation if reservation was cancelled after enqueue
    if (reservationId && (template === 'booking_confirmed' || template === 'booking_received')) {
      const rRow = await db
        .prepare('SELECT status FROM reservations WHERE id = ?')
        .get(reservationId) as { status: string } | undefined;
      if (rRow && (rRow.status === 'cancelled' || rRow.status === 'declined')) {
        await db.prepare(
          "UPDATE notification_outbox SET status = 'cancelled', updated_at = ? WHERE id = ?",
        ).run(new Date().toISOString(), id);
        continue;
      }
    }

    let text = '';
    try {
      const parsed = JSON.parse(String(row.payload_json)) as { text?: string };
      text = parsed.text ?? '';
    } catch {
      text = '';
    }

    const result = await sendEmail(
      {
        to: String(row.recipient),
        subject: String(row.subject),
        text,
      },
      options?.provider,
    ).catch(() => ({ ok: false, error: 'Delivery failed' }));

    const updatedAt = new Date().toISOString();
    if (result.ok) {
      await db.prepare(`
        UPDATE notification_outbox
        SET status = 'sent', attempts = ?, sent_at = ?, last_error = NULL, updated_at = ?
        WHERE id = ? AND status = 'pending' AND next_attempt_at = ?
      `).run(attempts, updatedAt, updatedAt, id, lease);
      sent += 1;
    } else if (attempts >= maxAttempts) {
      await db.prepare(`
        UPDATE notification_outbox
        SET status = 'failed', attempts = ?, last_error = ?, updated_at = ?
        WHERE id = ? AND status = 'pending' AND next_attempt_at = ?
      `).run(attempts, (result.error || 'Delivery failed').slice(0, 300), updatedAt, id, lease);
      failed += 1;
    } else {
      const backoffMs = Math.min(60 * 60_000, Math.pow(2, attempts) * 30_000);
      const nextAttemptAt = new Date(nowDate.getTime() + backoffMs).toISOString();
      await db.prepare(`
        UPDATE notification_outbox
        SET attempts = ?, next_attempt_at = ?, last_error = ?, updated_at = ?
        WHERE id = ? AND status = 'pending' AND next_attempt_at = ?
      `).run(attempts, nextAttemptAt, (result.error || 'Retry scheduled').slice(0, 300), updatedAt, id, lease);
      retried += 1;
    }
  }

  return { processed: dueRows.length, sent, retried, failed };
}
