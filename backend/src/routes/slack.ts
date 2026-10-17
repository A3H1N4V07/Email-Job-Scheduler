import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { requireAuth } from '../middleware/requireAuth';
import { buildSlackAuthorizeUrl, connectSlack, disconnectSlack } from '../services/slack';

const router = Router();

//when login cookie not available, comes back
router.get('/connect', requireAuth, (req, res) => {
  const state = jwt.sign({ userId: req.userId }, config.jwtSecret, { expiresIn: '10m' });
  res.redirect(buildSlackAuthorizeUrl(state));
});

router.get('/callback', async (req, res) => {
  const { code, state, error } = req.query as Record<string, string | undefined>;

  if (error || !code || !state) {
    res.redirect(`${config.frontendUrl}/scheduled?slack=cancelled`);
    return;
  }

  try {
    const { userId } = jwt.verify(state, config.jwtSecret) as { userId: string };
    await connectSlack(userId, code);
    res.redirect(`${config.frontendUrl}/scheduled?slack=connected`);
  } catch (err) {
    console.error('[slack] connect failed', err);
    res.redirect(`${config.frontendUrl}/scheduled?slack=error`);
  }
});

router.delete('/', requireAuth, async (req, res) => {
  await disconnectSlack(req.userId!);
  res.json({ ok: true });
});

export default router;
