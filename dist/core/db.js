"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.db = exports.pool = void 0;
const pg_1 = require("pg");
const kysely_1 = require("kysely");
const config_1 = require("./config");
exports.pool = new pg_1.Pool({
    connectionString: config_1.config.db.url,
    ssl: config_1.config.env === 'production' || config_1.config.db.url.includes('sslmode=require') || config_1.config.db.url.includes('neon.tech') || config_1.config.db.url.includes('aws') ? { rejectUnauthorized: false } : undefined
});
exports.db = new kysely_1.Kysely({
    dialect: new kysely_1.PostgresDialect({
        pool: exports.pool,
    }),
});
