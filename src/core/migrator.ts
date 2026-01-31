import * as path from 'path';
import { Pool } from 'pg';
import { promises as fs } from 'fs';
import {
    Kysely,
    Migrator,
    PostgresDialect,
    FileMigrationProvider,
} from 'kysely';
import { config } from './config';
import { logger } from './logger';

async function migrateToLatest() {
    const db = new Kysely<any>({
        dialect: new PostgresDialect({
            pool: new Pool({
                connectionString: config.db.url,
                ssl: config.env === 'production' || config.db.url.includes('sslmode=require') || config.db.url.includes('neon.tech') || config.db.url.includes('aws') ? { rejectUnauthorized: false } : undefined
            }),
        }),
    });

    const migrator = new Migrator({
        db,
        provider: new FileMigrationProvider({
            fs,
            path,
            migrationFolder: path.join(__dirname, '../../migrations'),
        }),
    });

    logger.info('Running migrations...');

    const { error, results } = await migrator.migrateToLatest();

    results?.forEach((it) => {
        if (it.status === 'Success') {
            logger.info(`migration "${it.migrationName}" was executed successfully`);
        } else if (it.status === 'Error') {
            logger.error(`failed to execute migration "${it.migrationName}"`);
        }
    });

    if (error) {
        logger.error('failed to migrate');
        logger.error(error);
        process.exit(1);
    }

    await db.destroy();
}

migrateToLatest();
