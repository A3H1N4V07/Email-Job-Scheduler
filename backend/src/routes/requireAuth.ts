import { Router } from 'express';
import { randomBytes } from 'crypto';
import { config } from '../config';
import { prisma } from '../lib/prisma';
import { auth_cookie, createSessionToken, requireAuth } from '../middleware/requireAuth';

const router = Router();

const STATE_COOKIE = 'oauth_state';

//Sending user to google consent screen
router.get('/google', (_req, res) => {
  const state = randomBytes(16).toString('hex');
  res.cookie(STATE_COOKIE, state, { httpOnly: true, sameSite: 'lax', secure: config.secureCookies, maxAge: 10 * 60 * 1000 });

  const params = new URLSearchParams({
    client_id: config.google.clientId,
    redirect_uri: config.google.redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    prompt: 'select_account',
    state,
  });
  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
});

//Google back wd code -- exchange--reading profile --log in
router.get('/google/callback', async (req, res) => {
  const { code, state } = req.query as { code?: string; state?: string };

  if (!code || !state || state !== req.cookies[STATE_COOKIE]) {
    res.redirect(`${config.frontendUrl}/login?error=oauth`);
    return;
  }
  res.clearCookie(STATE_COOKIE);

  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: config.google.clientId,
        client_secret: config.google.clientSecret,
        redirect_uri: config.google.redirectUri,
        grant_type: 'authorization_code',
      }),
    });
    const tokens = await tokenRes.json();
    if (!tokens.access_token) throw new Error(tokens.error_description ?? 'No access token');

    const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    const profile = (await profileRes.json()) as {
      sub: string;
      email: string;
      name: string;
      picture?: string;
    };

    const user = await prisma.user.upsert({
      where: { googleId: profile.sub },
      create: {
        googleId: profile.sub,
        email: profile.email,
        name: profile.name,
        avatarUrl: profile.picture,
      },
      update: { name: profile.name, avatarUrl: profile.picture },
    });

    res.cookie(auth_cookie, createSessionToken(user.id), {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.secureCookies,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.redirect(config.frontendUrl);
  } catch (err) {
    console.error('[auth] Google login failed', err);
    res.redirect(`${config.frontendUrl}/login?error=oauth`);
  }
});

//Current user
router.get('/me', requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.userId } });
  if (!user) {
    res.status(401).json({ message: 'User not found' });
    return;
  }
  res.json({
    id: user.id,
    name: user.name,
    email: user.email,
    avatarUrl: user.avatarUrl,
    slackConnected: Boolean(user.slackWebhookUrl),
    slackChannel: user.slackChannel,
  });
});

router.post('/logout', (_req, res) => {
  res.clearCookie(auth_cookie);
  res.json({ ok: true });
});

export default router;
