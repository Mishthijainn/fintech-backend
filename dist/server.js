"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const app_1 = require("./app");
const config_1 = require("./core/config");
const logger_1 = require("./core/logger");
const db_1 = require("./core/db");
const redis_1 = require("./core/redis");
const queue_1 = require("./core/queue");
const server = app_1.app.listen(config_1.config.port, async () => {
    logger_1.logger.info(`🚀 Server running on port ${config_1.config.port}`);
    // Test connections
    try {
        await db_1.pool.query('SELECT 1');
        logger_1.logger.info('✅ Database connected');
        const redisPing = await redis_1.redis.ping();
        logger_1.logger.info(`✅ Redis connected: ${redisPing}`);
        // Start Workers
        await (0, queue_1.setupWorkers)();
    }
    catch (err) {
        logger_1.logger.error('❌ Infrastructure connection failed', err);
        process.exit(1);
    }
});
const shutdown = async () => {
    logger_1.logger.info('Gracefully shutting down...');
    server.close(async () => {
        await db_1.pool.end();
        await redis_1.redis.quit();
        process.exit(0);
    });
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
