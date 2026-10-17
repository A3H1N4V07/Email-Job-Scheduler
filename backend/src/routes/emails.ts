import { Router } from 'express';
import { config } from '../config';
import { requireAuth } from '../middleware/requireAuth';
import { getSenderAddresses, isKnownSender } from '../services/mailer';
import {
  countEmails,
  EmailTab,
  getEmail,
  listEmails,
  scheduleBatch,
} from '../services/emailService';

const router = Router();
router.use(requireAuth);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

//ethereal accnts
router.get('/senders', (_req, res) => {
  res.json({ senders: getSenderAddresses(), defaultHourlyLimit: config.defaultHourlyLimit });
});

router.post('/schedule', async (req, res) => {
  const { sender, recipients, subject, body, startTime, delayBetweenEmailsSeconds, hourlyLimit } =
    req.body ?? {};

  //validation part
  if (!subject?.trim() || !body?.trim()) {
    res.status(400).json({ message: 'Subject and body are required' });
    return;
  }
  if (!isKnownSender(sender)) {
    res.status(400).json({ message: 'Please choose a valid sender' });
    return;
  }
  if (!Array.isArray(recipients)) {
    res.status(400).json({ message: 'recipients must be an array' });
    return;
  }
  const cleanRecipients = [
    ...new Set(
      recipients.map((r: unknown) => String(r).trim().toLowerCase()).filter((r) => EMAIL_REGEX.test(r)),
    ),
  ];
  if (cleanRecipients.length === 0) {
    res.status(400).json({ message: 'No valid recipient email addresses' });
    return;
  }

  const start = startTime ? new Date(startTime) : new Date();
  if (Number.isNaN(start.getTime())) {
    res.status(400).json({ message: 'Invalid start time' });
    return;
  }

  const delay = Number(delayBetweenEmailsSeconds) || 0;
  const limit = Number(hourlyLimit) > 0 ? Number(hourlyLimit) : config.defaultHourlyLimit;

  const result = await scheduleBatch(req.userId!, {
    sender,
    recipients: cleanRecipients,
    subject: subject.trim(),
    body,
    startTime: start,
    delayBetweenEmailsSeconds: Math.max(0, delay),
    hourlyLimit: limit,
  });

  res.status(201).json(result);
});

router.get('/', async (req, res) => {
  const tab: EmailTab = req.query.tab === 'sent' ? 'sent' : 'scheduled';
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const emails = await listEmails(req.userId!, tab, search || undefined);
  res.json({ emails });
});

router.get('/counts', async (req, res) => {
  res.json(await countEmails(req.userId!));
});

router.get('/:id', async (req, res) => {
  const email = await getEmail(req.userId!, req.params.id);
  if (!email) {
    res.status(404).json({ message: 'Email not found' });
    return;
  }
  res.json({ email });
});

export default router;
