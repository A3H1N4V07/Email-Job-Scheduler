import { redis } from '../lib/redis';

const ONE_HOUR_MS = 60 * 60 * 1000;

export interface RateLimitResult {
  allowed: boolean;
  //current hour window
  window: string;
  //start of next
  nextWindowStart: Date;
  retryAt: Date;
}

/**
 * Counts sends per sender per hour in Redis (key = rate:{sender}:{hour}).
 * When limit passed, the job's position in the overflow decides its future hour:
 */
export async function takeHourlySlot(sender: string, limit: number): Promise<RateLimitResult> {
  const now = Date.now();
  const windowStart = Math.floor(now / ONE_HOUR_MS) * ONE_HOUR_MS;
  const window = new Date(windowStart).toISOString().slice(0, 13);
  const key = `rate:${sender}:${window}`;

  const count = await redis.incr(key);
  if (count === 1) {
    await redis.expire(key, 2 * 60 * 60);
  }

  const nextWindowStart = new Date(windowStart + ONE_HOUR_MS);

  if (count <= limit) {
    return { allowed: true, window, nextWindowStart, retryAt: nextWindowStart };
  }

  const overflowPosition = count - limit;
  const hoursAhead = Math.ceil(overflowPosition / limit);
  return {
    allowed: false,
    window,
    nextWindowStart,
    retryAt: new Date(windowStart + hoursAhead * ONE_HOUR_MS),
  };
}
