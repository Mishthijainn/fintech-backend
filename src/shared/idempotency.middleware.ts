import { Request, Response, NextFunction } from 'express';
import { redis } from '../core/redis';
import { logger } from '../core/logger';
import { db } from '../core/db';

export const idempotency = async (req: Request, res: Response, next: NextFunction) => {
    const accountId = (req as any).user?.userId;
    const idempotencyKey = req.headers['idempotency-key'] as string;

    if (!idempotencyKey) {
        return next(); // Or strict: res.status(400).json(...)
    }

    const key = `idempotency:${accountId}:${idempotencyKey}`;

    try {
        // 1. Check Redis Cache
        const cached = await redis.get(key);
        if (cached) {
            logger.info(`Idempotency hit: ${key}`);
            const result = JSON.parse(cached);
            return res.status(result.status).set(result.headers).json(result.body);
        }

        // 2. Wrap res.json/res.send to capture response
        const originalJson = res.json;
        const originalSend = res.send;

        (res as any).json = function (body: any) {
            // Save to Redis (TTL 24h)
            const responseData = {
                status: res.statusCode,
                headers: res.getHeaders(),
                body: body
            };
            redis.set(key, JSON.stringify(responseData), 'EX', 60 * 60 * 24).catch((err: any) => logger.error('Redis save failed', err));

            return originalJson.call(this, body);
        };

        next();
    } catch (err) {
        logger.error('Idempotency error', err);
        next();
    }
};
