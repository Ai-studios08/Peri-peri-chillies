import fs from 'node:fs';
import path from 'node:path';

export interface LocalEmailRecord {
  to: string;
  subject: string;
  resetUrl: string;
  createdAt: string;
}

/**
 * Local-only capture mailbox for password reset emails.
 * Never logs tokens to stdout/stderr and never returns reset tokens in HTTP responses.
 */
export function writeLocalResetEmail(record: LocalEmailRecord): boolean {
  if (process.env.LOCAL_MAILBOX_ENABLED !== 'true') {
    return false;
  }
  const configured = process.env.LOCAL_MAILBOX_PATH || '.data/dev-mailbox.jsonl';
  const filePath = path.isAbsolute(configured)
    ? configured
    : path.resolve(process.cwd(), configured);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.appendFileSync(filePath, `${JSON.stringify(record)}\n`, {
    encoding: 'utf8',
    mode: 0o600,
  });
  return true;
}
