import { Pool } from 'pg';
import { Kysely, PostgresDialect } from 'kysely';
import { config } from './config';
import { Database } from './db.types';

export const pool = new Pool({
    connectionString: config.db.url,
    ssl: config.env === 'production' || config.db.url.includes('sslmode=require') || config.db.url.includes('neon.tech') || config.db.url.includes('aws') ? { rejectUnauthorized: false } : undefined
});

export const db = new Kysely<Database>({
    dialect: new PostgresDialect({
        pool,
    }),
});
