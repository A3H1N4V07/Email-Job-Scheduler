import { prisma } from '../lib/prisma';
import { redis } from '../lib/redis';
import { config } from '../config';

const SLACK_AUTHORIZE_URL = 'https://slack.com/oauth/v2/authorize';
const SLACK_TOKEN_URL = 'https://slack.com/api/oauth.v2.access';

export function buildSlackAuthorizeUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: config.slack.clientId,
    scope: 'incoming-webhook',
    redirect_uri: config.slack.redirectUri,
    state,
  });
  return `${SLACK_AUTHORIZE_URL}?${params}`;
}

//exchanging OAuth code
export async function connectSlack(userId: string, code: string) {
  const response = await fetch(SLACK_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: config.slack.clientId,
      client_secret: config.slack.clientSecret,
      code,
      redirect_uri: config.slack.redirectUri,
    }),
  });
  const data = await response.json();

  if (!data.ok || !data.incoming_webhook?.url) {
    throw new Error(`Slack OAuth failed: ${data.error ?? 'no webhook returned'}`);
  }

  await prisma.user.update({
    where: { id: userId },
    data: {
      slackWebhookUrl: data.incoming_webhook.url,
      slackChannel: data.incoming_webhook.channel,
    },
  });
}

export async function disconnectSlack(userId: string) {
  await prisma.user.update({
    where: { id: userId },
    data: { slackWebhookUrl: null, slackChannel: null },
  });
}

//posting mess when sender hits its hour limit
export async function notifyRateLimitHit(params: {
  userId: string;
  sender: string;
  limit: number;
  window: string;
  nextWindowStart: Date;
}) {
  try {
    const user = await prisma.user.findUnique({ where: { id: params.userId } });
    if (!user?.slackWebhookUrl) return; //slack not connected--nothing to do

    const flagKey = `slack-notified:${params.userId}:${params.sender}:${params.window}`;
    const firstTime = await redis.set(flagKey, '1', 'EX', 60 * 60, 'NX');
    if (!firstTime) return;

    const text =
      `:warning: Hourly limit reached for *${params.sender}* (${params.limit} emails/hour). ` +
      `Remaining emails are paused until ${params.nextWindowStart.toUTCString()}.`;

    const res = await fetch(user.slackWebhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    });
    if (!res.ok) console.error('[slack] webhook returned', res.status);
  } catch (err) {
    console.error('[slack] failed to notify', err);
  }
}
