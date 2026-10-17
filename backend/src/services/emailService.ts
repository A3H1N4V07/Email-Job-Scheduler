import { randomUUID } from 'crypto';
import { EmailStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { enqueueEmails } from '../queue/emailQueue';
import { indexEmails, searchEmailIds } from './search';

export interface ScheduleBatchInput {
  sender: string;
  recipients: string[];
  subject: string;
  body: string;
  startTime: Date;
  delayBetweenEmailsSeconds: number;
  hourlyLimit: number;
}

//create on email per , and one delayed BullMQ job per row.
export async function scheduleBatch(userId: string, input: ScheduleBatchInput) {
  const batchId = randomUUID();
  const startMs = input.startTime.getTime();

  const rows = input.recipients.map((recipient, index) => ({
    id: randomUUID(),
    userId,
    batchId,
    sender: input.sender,
    recipient,
    subject: input.subject,
    body: input.body,
    hourlyLimit: input.hourlyLimit,
    scheduledAt: new Date(startMs + index * input.delayBetweenEmailsSeconds * 1000),
  }));

  //save in DB 
  await prisma.email.createMany({ data: rows });

  //Creating delayed job in reddis
  await enqueueEmails(rows);

  //Make searchable
  const saved = await prisma.email.findMany({ where: { batchId } });
  await indexEmails(saved);

  return { batchId, count: rows.length };
}

export type EmailTab = 'scheduled' | 'sent';

export const TAB_STATUSES: Record<EmailTab, EmailStatus[]> = {
  scheduled: [EmailStatus.SCHEDULED, EmailStatus.SENDING],
  sent: [EmailStatus.SENT, EmailStatus.FAILED],
};

export async function listEmails(userId: string, tab: EmailTab, search?: string) {
  const statuses = TAB_STATUSES[tab];
  const where = { userId, status: { in: statuses } };

  if (search) {
    const ids = await searchEmailIds(userId, search, statuses);
    return prisma.email.findMany({
      where: { ...where, id: { in: ids } },
      orderBy: tab === 'scheduled' ? { scheduledAt: 'asc' } : { sentAt: 'desc' },
    });
  }

  return prisma.email.findMany({
    where,
    orderBy: tab === 'scheduled' ? { scheduledAt: 'asc' } : { sentAt: 'desc' },
    take: 500,
  });
}

export async function countEmails(userId: string) {
  const [scheduled, sent] = await Promise.all([
    prisma.email.count({ where: { userId, status: { in: TAB_STATUSES.scheduled } } }),
    prisma.email.count({ where: { userId, status: { in: TAB_STATUSES.sent } } }),
  ]);
  return { scheduled, sent };
}

export function getEmail(userId: string, id: string) {
  return prisma.email.findFirst({ where: { id, userId } });
}
