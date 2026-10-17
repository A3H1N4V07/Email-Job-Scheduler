import { Queue } from 'bullmq';
import { redis } from '../lib/redis';

export const EMAIL_QUEUE_NAME = 'email-sending';

export interface EmailJobData {
  emailId: string;
}

export const emailQueue = new Queue<EmailJobData>(EMAIL_QUEUE_NAME, {
  connection: redis,
  defaultJobOptions: {
    //Before marking as failed, retrying for few times
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
  },
});

//Adding one delayed job per mail
export async function enqueueEmails(emails: { id: string; scheduledAt: Date }[]) {
  const now = Date.now();
  await emailQueue.addBulk(
    emails.map((email) => ({
      name: 'send-email',
      data: { emailId: email.id },
      opts: {
        jobId: email.id,
        delay: Math.max(0, email.scheduledAt.getTime() - now),
      },
    })),
  );
}
