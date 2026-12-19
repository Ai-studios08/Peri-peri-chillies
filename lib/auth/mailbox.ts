import { sendEmail } from '@/lib/notifications/mailer';

export interface LocalEmailRecord {
  to: string;
  subject: string;
  resetUrl: string;
  createdAt: string;
}

/**
 * Dispatches password-reset email via the configured SMTP provider, or the
 * non-production local capture mailbox when LOCAL_MAILBOX_ENABLED=true.
 * Never returns reset tokens in HTTP responses or logs them to stdout.
 */
export async function sendPasswordResetEmail(record: LocalEmailRecord): Promise<boolean> {
  const result = await sendEmail({
    to: record.to,
    subject: record.subject,
    text: [
      'A password reset was requested for your Perii Chillies account.',
      '',
      'Open the single-use link below within 30 minutes to choose a new password:',
      record.resetUrl,
      '',
      'If you did not request this reset, you can safely ignore this email.',
    ].join('\n'),
  });
  return result.ok;
}
