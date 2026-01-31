"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const path = __importStar(require("path"));
const pg_1 = require("pg");
const fs_1 = require("fs");
const kysely_1 = require("kysely");
const config_1 = require("./config");
const logger_1 = require("./logger");
async function migrateToLatest() {
    const db = new kysely_1.Kysely({
        dialect: new kysely_1.PostgresDialect({
            pool: new pg_1.Pool({
                connectionString: config_1.config.db.url,
                ssl: config_1.config.env === 'production' || config_1.config.db.url.includes('sslmode=require') || config_1.config.db.url.includes('neon.tech') || config_1.config.db.url.includes('aws') ? { rejectUnauthorized: false } : undefined
            }),
        }),
    });
    const migrator = new kysely_1.Migrator({
        db,
        provider: new kysely_1.FileMigrationProvider({
            fs: fs_1.promises,
            path,
            migrationFolder: path.join(__dirname, '../../migrations'),
        }),
    });
    logger_1.logger.info('Running migrations...');
    const { error, results } = await migrator.migrateToLatest();
    results?.forEach((it) => {
        if (it.status === 'Success') {
            logger_1.logger.info(`migration "${it.migrationName}" was executed successfully`);
        }
        else if (it.status === 'Error') {
            logger_1.logger.error(`failed to execute migration "${it.migrationName}"`);
        }
    });
    if (error) {
        logger_1.logger.error('failed to migrate');
        logger_1.logger.error(error);
        process.exit(1);
    }
    await db.destroy();
}
migrateToLatest();
