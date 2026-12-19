import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import tls from 'node:tls';

export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface EmailSendResult {
  ok: boolean;
  provider: string;
  error?: string;
}

export type EmailProvider = (mail: OutgoingEmail) => Promise<EmailSendResult>;

/**
 * Local-only file mailbox capture strictly gated off in production unless
 * ALLOW_LOCAL_MAILBOX_IN_PROD is explicitly NOT used — public production
 * deployments must configure SMTP_* or EMAIL_WEBHOOK_URL.
 */
function canUseLocalMailbox(): boolean {
  if (process.env.LOCAL_MAILBOX_ENABLED !== 'true') return false;
  if (process.env.NODE_ENV === 'production' && process.env.LOCAL_MAILBOX_ALLOW_LOCAL_BUILD !== 'true') {
    return false;
  }
  return true;
}

function writeLocalMailbox(record: {
  to: string;
  subject: string;
  text: string;
  resetUrl?: string;
  createdAt: string;
}): boolean {
  if (!canUseLocalMailbox()) return false;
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

function readSmtpReply(socket: net.Socket | tls.TLSSocket): Promise<string> {
  return new Promise((resolve, reject) => {
    let buffer = '';
    const onData = (chunk: Buffer) => {
      buffer += chunk.toString('utf8');
      const lines = buffer.split(/\r?\n/);
      // Final line of an SMTP response has a space after the 3-digit code
      for (const line of lines) {
        if (/^\d{3} /.test(line)) {
          cleanup();
          resolve(buffer);
          return;
        }
      }
    };
    const onError = (err: Error) => {
      cleanup();
      reject(err);
    };
    const onTimeout = () => {
      cleanup();
      reject(new Error('SMTP connection timed out.'));
    };
    const cleanup = () => {
      socket.off('data', onData);
      socket.off('error', onError);
      socket.off('timeout', onTimeout);
    };
    socket.on('data', onData);
    socket.on('error', onError);
    socket.on('timeout', onTimeout);
  });
}

async function smtpCommand(
  socket: net.Socket | tls.TLSSocket,
  command: string,
  expectedPrefix: string,
): Promise<string> {
  socket.write(`${command}\r\n`);
  const reply = await readSmtpReply(socket);
  if (!reply.startsWith(expectedPrefix)) {
    // AUTH continuations contain credentials. Never persist commands or remote text.
    throw new Error('SMTP command rejected');
  }
  return reply;
}

function dotStuff(body: string): string {
  return body.replace(/\r?\n/g, '\r\n').replace(/^\./gm, '..');
}

async function sendViaSmtp(mail: OutgoingEmail): Promise<EmailSendResult> {
  const host = process.env.SMTP_HOST?.trim();
  const port = Number.parseInt(process.env.SMTP_PORT || '587', 10);
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS || '';
  const from = process.env.EMAIL_FROM?.trim();
  const useTls = process.env.SMTP_SECURE === 'true' || port === 465;

  if (!host || !from || !Number.isFinite(port)) {
    return { ok: false, provider: 'smtp', error: 'SMTP_HOST or EMAIL_FROM not configured.' };
  }

  if (!useTls && process.env.SMTP_STARTTLS === 'false' && (user || pass || process.env.NODE_ENV === 'production')) {
    return { ok: false, provider: 'smtp', error: 'SMTP requires TLS.' };
  }
  let socket: net.Socket | tls.TLSSocket | null = null;
  try {
    socket = useTls
      ? tls.connect({ host, port, servername: host, timeout: 10_000 })
      : net.connect({ host, port, timeout: 10_000 });
    socket.setTimeout(10_000);

    const greeting = await readSmtpReply(socket);
    if (!greeting.startsWith('220')) {
      throw new Error(`Unexpected SMTP greeting: ${greeting.trim().slice(0, 120)}`);
    }

    await smtpCommand(socket, 'EHLO periichillies.local', '250');

    if (!useTls && process.env.SMTP_STARTTLS !== 'false') {
      await smtpCommand(socket, 'STARTTLS', '220');
      socket = tls.connect({ socket, servername: host, timeout: 10_000 });
      socket.setTimeout(10_000);
      await smtpCommand(socket, 'EHLO periichillies.local', '250');
    }

    if (user && pass) {
      await smtpCommand(socket, 'AUTH LOGIN', '334');
      await smtpCommand(socket, Buffer.from(user).toString('base64'), '334');
      await smtpCommand(socket, Buffer.from(pass).toString('base64'), '235');
    }

    const fromAddr = /<([^>]+)>/.exec(from)?.[1] || from;
    await smtpCommand(socket, `MAIL FROM:<${fromAddr}>`, '250');
    await smtpCommand(socket, `RCPT TO:<${mail.to}>`, '250');
    await smtpCommand(socket, 'DATA', '354');

    const safeSubject = mail.subject.replace(/[\r\n]/g, ' ');
    const message = [
      `From: ${from}`,
      `To: ${mail.to}`,
      `Subject: ${safeSubject}`,
      `Date: ${new Date().toUTCString()}`,
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset=UTF-8',
      '',
      dotStuff(mail.text),
      '.',
      '',
    ].join('\r\n');
    socket.write(message);
    const dataReply = await readSmtpReply(socket);
    if (!dataReply.startsWith('250')) {
      throw new Error(`SMTP DATA rejected: ${dataReply.trim().slice(0, 120)}`);
    }

    await smtpCommand(socket, 'QUIT', '221').catch(() => undefined);
    return { ok: true, provider: 'smtp' };
  } catch {
    return {
      ok: false,
      provider: 'smtp',
      error: 'SMTP delivery failed. Check TLS, credentials and the provider delivery log.',
    };
  } finally {
    if (socket) {
      socket.destroy();
    }
  }
}

export async function sendEmail(
  mail: OutgoingEmail,
  overrideProvider?: EmailProvider,
): Promise<EmailSendResult> {
  if (overrideProvider) {
    return overrideProvider(mail);
  }

  if (process.env.SMTP_HOST?.trim() && process.env.EMAIL_FROM?.trim()) {
    return sendViaSmtp(mail);
  }

  if (canUseLocalMailbox()) {
    const resetMatch = /https?:\/\/\S+\/reset-password[?#]token=[^\s]+/.exec(mail.text);
    const wrote = writeLocalMailbox({
      to: mail.to,
      subject: mail.subject,
      text: mail.text,
      ...(resetMatch ? { resetUrl: resetMatch[0] } : {}),
      createdAt: new Date().toISOString(),
    });
    if (wrote) {
      return { ok: true, provider: 'local_mailbox' };
    }
  }

  return {
    ok: false,
    provider: 'unconfigured',
    error: 'No email transport configured (set SMTP_HOST & EMAIL_FROM, or enable LOCAL_MAILBOX_ENABLED in local dev).',
  };
}

export function getMailTransportStatus(): {
  configured: boolean;
  mode: 'smtp' | 'local_mailbox' | 'unconfigured';
} {
  if (process.env.SMTP_HOST?.trim() && process.env.EMAIL_FROM?.trim()) {
    return { configured: true, mode: 'smtp' };
  }
  if (canUseLocalMailbox()) {
    return { configured: true, mode: 'local_mailbox' };
  }
  return { configured: false, mode: 'unconfigured' };
}
