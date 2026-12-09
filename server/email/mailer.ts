import nodemailer from 'nodemailer';
import type { Email, Mailer } from './layout.js';

/**
 * Sends TechMtaani's emails from the info@techmtaani.online mailbox (Namecheap Private
 * Email) over SMTP. Needs SMTP_PASSWORD in Vercel (that mailbox's password). Optional:
 * SMTP_USER (default info@techmtaani.online), SMTP_HOST (default mail.privateemail.com),
 * SMTP_PORT (default 465), EMAIL_FROM, EMAIL_REPLY_TO. Or set RESEND_API_KEY to send
 * through Resend. With neither, mailer() returns null and nothing is sent.
 *
 * The mailbox accepts only about 15-20 messages an hour, so callers keep batches small.
 */
export const SITE_URL = process.env.SITE_URL || 'https://techmtaani.online';
const SMTP_USER = process.env.SMTP_USER || 'info@techmtaani.online';
const FROM = process.env.EMAIL_FROM || `TechMtaani <${SMTP_USER}>`;
const REPLY_TO = process.env.EMAIL_REPLY_TO || SMTP_USER;

function smtpMailer(): Mailer {
  const port = Number(process.env.SMTP_PORT || 465);
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'mail.privateemail.com',
    port,
    secure: port === 465,
    auth: { user: SMTP_USER, pass: process.env.SMTP_PASSWORD },
    connectionTimeout: 10_000,
    socketTimeout: 15_000,
  });
  return async (email: Email) => {
    await transport.sendMail({
      from: FROM,
      replyTo: REPLY_TO,
      to: email.to,
      subject: email.subject,
      html: email.html,
      text: email.text,
      headers: email.headers,
    });
  };
}

async function sendWithResend(email: Email): Promise<void> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: FROM,
      reply_to: REPLY_TO,
      to: [email.to],
      subject: email.subject,
      html: email.html,
      text: email.text,
      headers: email.headers,
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 300)}`);
}

export function mailer(): Mailer | null {
  if (process.env.SMTP_PASSWORD) return smtpMailer();
  if (process.env.RESEND_API_KEY) return sendWithResend;
  return null;
}
