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
exports.setupWorkers = exports.webhookQueue = void 0;
const bullmq_1 = require("bullmq");
const config_1 = require("./config");
const logger_1 = require("./logger");
const redisUrl = new URL(config_1.config.redis.url);
exports.webhookQueue = new bullmq_1.Queue('webhook-events', {
    connection: {
        host: redisUrl.hostname,
        port: parseInt(redisUrl.port || '6379'),
        password: redisUrl.password || undefined,
        // Upstash/Cloud Redis requires TLS if using rediss://
        tls: redisUrl.protocol === 'rediss:' ? { rejectUnauthorized: false } : undefined
    }
});
// Worker setup
const setupWorkers = async () => {
    // Import workers here to register them with BullMQ
    await Promise.resolve().then(() => __importStar(require('../modules/payment/payment.worker')));
    logger_1.logger.info('✅ Background Workers initialized');
};
exports.setupWorkers = setupWorkers;
