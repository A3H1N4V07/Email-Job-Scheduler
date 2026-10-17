import IORedis from 'ioredis';
import { config } from '../config';

//bullMQ
export const redis = new IORedis(config.redisUrl, { maxRetriesPerRequest: null });
