//schedules many emails at same time
import { prisma } from '../src/lib/prisma';
import { config } from '../src/config';
import { scheduleBatch } from '../src/services/emailService';

async function main() {
  const count = Number(process.argv[2]) || 1000;
  const hourlyLimit = Number(process.argv[3]) || config.defaultHourlyLimit;

  const user = await prisma.user.findFirst({ orderBy: { createdAt: 'desc' } });
  if (!user) throw new Error('No user found - log in through the frontend first');

  const sender = config.senders[0]?.user;
  if (!sender) throw new Error('ETHEREAL_SENDERS is empty');

  const recipients = Array.from({ length: count }, (_, i) => `lead${i + 1}@example.com`);

  const result = await scheduleBatch(user.id, {
    sender,
    recipients,
    subject: `Load test (${count} emails)`,
    body: 'Hello! This is a load test email.',
    startTime: new Date(),
    delayBetweenEmailsSeconds: 0, //all at same moment
    hourlyLimit,
  });

  console.log(`Scheduled ${result.count} emails from ${sender} with limit ${hourlyLimit}/hour`);
  console.log('Watch them at http://localhost:4000/admin/queues');
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
