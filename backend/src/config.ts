import 'dotenv/config';

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing env variable: ${name}`);
  return value;
}

function number(name: string, fallback: number): number {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

export interface SenderAccount {
  user: string;
  pass: string;
}

function parseSenders(raw: string): SenderAccount[] {
  return raw
    .split(',')
    .map((pair) => pair.trim())
    .filter(Boolean)
    .map((pair) => {
      const [user, pass] = pair.split(':');
      return { user, pass };
    });
}

const frontendUrl = process.env.FRONTEND_URL ?? 'http://localhost:5173';

export const config = {
  port: number('PORT', 4000),
  frontendUrl,
  jwtSecret: required('JWT_SECRET'),
  // Hosted on HTTPS -> cookies get the Secure flag
  secureCookies: frontendUrl.startsWith('https://'),
  // Free hosting has no separate worker service, so the API can run the worker too
  runWorkerInApi: process.env.RUN_WORKER_IN_API === 'true',

  redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
  elasticsearchUrl: process.env.ELASTICSEARCH_URL ?? 'http://localhost:9200',
  // Needed for Elastic Cloud, empty for local Docker
  elasticsearchApiKey: process.env.ELASTICSEARCH_API_KEY ?? '',

  workerConcurrency: number('WORKER_CONCURRENCY', 5),
  minDelayBetweenSendsMs: number('MIN_DELAY_BETWEEN_SENDS_MS', 2000),
  defaultHourlyLimit: number('MAX_EMAILS_PER_HOUR_PER_SENDER', 50),

  senders: parseSenders(process.env.ETHEREAL_SENDERS ?? ''),

  google: {
    clientId: process.env.GOOGLE_CLIENT_ID ?? '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '',
    redirectUri: process.env.GOOGLE_REDIRECT_URI ?? '',
  },

  slack: {
    clientId: process.env.SLACK_CLIENT_ID ?? '',
    clientSecret: process.env.SLACK_CLIENT_SECRET ?? '',
    redirectUri: process.env.SLACK_REDIRECT_URI ?? '',
  },
};
