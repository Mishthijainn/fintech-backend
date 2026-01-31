import { Queue, Worker } from 'bullmq';
import { config } from './config';
import { logger } from './logger';

const redisUrl = new URL(config.redis.url);

export const webhookQueue = new Queue('webhook-events', {
    connection: {
        host: redisUrl.hostname,
        port: parseInt(redisUrl.port || '6379'),
        password: redisUrl.password || undefined,
        tls: redisUrl.protocol === 'rediss:' ? { rejectUnauthorized: false } : undefined
    }
});

export const setupWorkers = () => {
    // We will attach workers here or in a separate file to keep this clean
};
