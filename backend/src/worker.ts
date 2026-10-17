import { DelayedError, Job, Worker } from 'bullmq';
import { EmailStatus } from '@prisma/client';
import { config } from './config';
import { prisma } from './lib/prisma';
import { redis } from './lib/redis';
import { EMAIL_QUEUE_NAME, EmailJobData } from './queue/emailQueue';
import { sendMail } from './services/mailer';
import { takeHourlySlot } from './services/rateLimiter';
import { notifyRateLimitHit } from './services/slack';
import { indexEmails } from './services/search';

async function processEmailJob(job: Job<EmailJobData>, token?: string) {
  const { emailId } = job.data;

  //Idempotency check
  const email = await prisma.email.findUnique({ where: { id: emailId } });
  if (!email || email.status !== EmailStatus.SCHEDULED) {
    return { skipped: true, reason: `status is ${email?.status ?? 'missing'}` };
  }

  //Redis counter
  const slot = await takeHourlySlot(email.sender, email.hourlyLimit);
  if (!slot.allowed) {
    //Limit reached
    const updated = await prisma.email.update({
      where: { id: email.id },
      data: { scheduledAt: slot.retryAt },
    });
    await indexEmails([updated]);
    await notifyRateLimitHit({
      userId: email.userId,
      sender: email.sender,
      limit: email.hourlyLimit,
      window: slot.window,
      nextWindowStart: slot.nextWindowStart,
    });

    await job.moveToDelayed(slot.retryAt.getTime(), token);
    //Not completed , not failed
    throw new DelayedError();
  }

  //Atomicity
  const claim = await prisma.email.updateMany({
    where: { id: email.id, status: EmailStatus.SCHEDULED },
    data: { status: EmailStatus.SENDING },
  });
  if (claim.count === 0) {
    return { skipped: true, reason: 'claimed by another worker' };
  }

  //Sending via Ethereal SMTP
  try {
    const result = await sendMail({
      from: email.sender,
      to: email.recipient,
      subject: email.subject,
      body: email.body,
    });

    const sent = await prisma.email.update({
      where: { id: email.id },
      data: { status: EmailStatus.SENT, sentAt: new Date(), previewUrl: result.previewUrl, error: null },
    });
    await indexEmails([sent]);
    console.log(`[worker] sent ${email.id} -> ${email.recipient}`);
    return { messageId: result.messageId };
  } catch (err) {
    await prisma.email.update({
      where: { id: email.id },
      data: { status: EmailStatus.SCHEDULED, error: (err as Error).message },
    });
    throw err;
  }
}

const worker = new Worker<EmailJobData>(EMAIL_QUEUE_NAME, processEmailJob, {
  connection: redis,
  concurrency: config.workerConcurrency,
  limiter: { max: 1, duration: config.minDelayBetweenSendsMs },
});

//Mark email as failed after last retry
worker.on('failed', async (job, err) => {
  if (!job) return;
  const maxAttempts = job.opts.attempts ?? 1;
  if (job.attemptsMade < maxAttempts) return;

  const failed = await prisma.email.update({
    where: { id: job.data.emailId },
    data: { status: EmailStatus.FAILED, error: err.message },
  });
  await indexEmails([failed]);
  console.error(`[worker] email ${job.data.emailId} failed: ${err.message}`);
});

worker.on('ready', () => {
  console.log(
    `[worker] listening on "${EMAIL_QUEUE_NAME}" ` +
      `(concurrency=${config.workerConcurrency}, minDelay=${config.minDelayBetweenSendsMs}ms)`,
  );
});

//Running jobs finishing before shutdown
async function shutdown() {
  console.log('[worker] shutting down...');
  await worker.close();
  await prisma.$disconnect();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
