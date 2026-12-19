import { loadLocalEnv, openDatabase, runMigrations } from '../db/migrate.mjs';

/**
 * CLI outbox worker — processes pending notification_outbox rows using the
 * configured SMTP transport or non-production local mailbox.
 * Run on a cron/systemd timer: npm run outbox:process
 */
async function main() {
  loadLocalEnv();
  const { db } = openDatabase();
  try {
    runMigrations(db);
  } finally {
    db.close();
  }

  const tipNotice =
    'Set OUTBOX_WORKER_URL (e.g. http://localhost:3134/api/admin/notifications) and OUTBOX_WORKER_SECRET (16+ chars) to trigger outbox processing from cron/systemd, or click "Process Queue" in /admin/notifications.';
  const url = process.env.OUTBOX_WORKER_URL;
  const secret = process.env.OUTBOX_WORKER_SECRET;
  if (url && secret) {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-outbox-secret': secret,
      },
    });
    const payload = await res.json();
    if (!res.ok) {
      throw new Error(`Outbox endpoint failed (${res.status})`);
    }
    console.log(JSON.stringify(payload.result));
    return;
  }

  console.log(tipNotice);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
