"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.idempotency = void 0;
const redis_1 = require("../core/redis");
const logger_1 = require("../core/logger");
const idempotency = async (req, res, next) => {
    const accountId = req.user?.userId;
    const idempotencyKey = req.headers['idempotency-key'];
    if (!idempotencyKey) {
        return next(); // Or strict: res.status(400).json(...)
    }
    const key = `idempotency:${accountId}:${idempotencyKey}`;
    try {
        // 1. Check Redis Cache
        const cached = await redis_1.redis.get(key);
        if (cached) {
            logger_1.logger.info(`Idempotency hit: ${key}`);
            const result = JSON.parse(cached);
            return res.status(result.status).set(result.headers).json(result.body);
        }
        // 2. Wrap res.json/res.send to capture response
        const originalJson = res.json;
        const originalSend = res.send;
        res.json = function (body) {
            // Save to Redis (TTL 24h)
            const responseData = {
                status: res.statusCode,
                headers: res.getHeaders(),
                body: body
            };
            redis_1.redis.set(key, JSON.stringify(responseData), 'EX', 60 * 60 * 24).catch((err) => logger_1.logger.error('Redis save failed', err));
            return originalJson.call(this, body);
        };
        next();
    }
    catch (err) {
        logger_1.logger.error('Idempotency error', err);
        next();
    }
};
exports.idempotency = idempotency;
