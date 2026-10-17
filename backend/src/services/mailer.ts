import nodemailer, { Transporter } from 'nodemailer';
import { config } from '../config';

//one SMTP transporter
const transporters = new Map<string, Transporter>();

for (const sender of config.senders) {
  transporters.set(
    sender.user,
    nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      auth: { user: sender.user, pass: sender.pass },
    }),
  );
}

export function getSenderAddresses(): string[] {
  return config.senders.map((s) => s.user);
}

export function isKnownSender(address: string): boolean {
  return transporters.has(address);
}

interface MailInput {
  from: string;
  to: string;
  subject: string;
  body: string;
}

export async function sendMail({ from, to, subject, body }: MailInput) {
  const transporter = transporters.get(from);
  if (!transporter) throw new Error(`Unknown sender: ${from}`);

  const info = await transporter.sendMail({ from, to, subject, text: body });

  return {
    messageId: info.messageId,
    //ethereal gives url
    previewUrl: nodemailer.getTestMessageUrl(info) || null,
  };
}
