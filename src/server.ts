import { app } from './app';
import { config } from './core/config';
import { logger } from './core/logger';
import { pool } from './core/db';
import { redis } from './core/redis';
import { setupWorkers } from './core/queue';

const server = app.listen(config.port, async () => {
    logger.info(`🚀 Server running on port ${config.port}`);

    // Test connections
    try {
        await pool.query('SELECT 1');
        logger.info('✅ Database connected');
        const redisPing = await redis.ping();
        logger.info(`✅ Redis connected: ${redisPing}`);

        // Start Workers
        await setupWorkers();

    } catch (err) {
        logger.error('❌ Infrastructure connection failed', err);
        process.exit(1);
    }
});


const shutdown = async () => {
    logger.info('Gracefully shutting down...');
    server.close(async () => {
        await pool.end();
        await redis.quit();
        process.exit(0);
    });
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
