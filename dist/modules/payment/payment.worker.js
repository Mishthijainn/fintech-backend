"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.paymentWorker = void 0;
const bullmq_1 = require("bullmq");
const config_1 = require("../../core/config");
const logger_1 = require("../../core/logger");
const payment_service_1 = require("./payment.service");
const ledger_service_1 = require("../ledger/ledger.service");
exports.paymentWorker = new bullmq_1.Worker('webhook-events', async (job) => {
    const event = job.data;
    logger_1.logger.info(`Processing webhook event: ${event.type} (${job.id})`);
    try {
        switch (event.type) {
            case 'payment_intent.succeeded':
                await handlePaymentSuccess(event.data.object);
                break;
            case 'payment_intent.payment_failed':
                await handlePaymentFailure(event.data.object);
                break;
            default:
                logger_1.logger.info(`Unhandled event type: ${event.type}`);
        }
    }
    catch (err) {
        logger_1.logger.error(`Failed to process job ${job.id}`, err);
        throw err; // Trigger retry
    }
}, {
    connection: {
        host: new URL(config_1.config.redis.url).hostname,
        port: parseInt(new URL(config_1.config.redis.url).port || '6379'),
        password: new URL(config_1.config.redis.url).password || undefined,
        tls: new URL(config_1.config.redis.url).protocol === 'rediss:' ? { rejectUnauthorized: false } : undefined
    }
});
async function handlePaymentSuccess(paymentIntent) {
    const gatewayRefId = paymentIntent.id;
    // 1. Resolve internal Payment Intent
    const lookupResult = await payment_service_1.PaymentService.findByGatewayReference(gatewayRefId);
    if (lookupResult.isFailure) {
        logger_1.logger.warn(`Webhook received for unknown gateway reference: ${gatewayRefId}`);
        return;
    }
    const internalIntent = lookupResult.getValue();
    // 2. Idempotency Check
    if (internalIntent.status === 'SUCCESS') {
        logger_1.logger.info(`Payment ${internalIntent.id} already processed. Skipping.`);
        return;
    }
    // 3. Update Status
    const updateResult = await payment_service_1.PaymentService.updateStatus(internalIntent.id, 'SUCCESS');
    if (updateResult.isFailure) {
        logger_1.logger.error(`Failed to update status for ${internalIntent.id}: ${updateResult.error}`);
        return;
    }
    const intent = updateResult.getValue();
    // 4. Create Ledger Entries
    await ledger_service_1.LedgerService.recordTransaction([
        {
            accountPath: `assets:gateway:${intent.gateway || 'stripe'}`,
            amount: intent.amount,
            direction: 'DEBIT'
        },
        {
            accountPath: `liabilities:user:${intent.user_id}:wallet`,
            amount: intent.amount,
            direction: 'CREDIT'
        }
    ], intent.id);
}
async function handlePaymentFailure(paymentIntent) {
    const gatewayRefId = paymentIntent.id;
    const lookupResult = await payment_service_1.PaymentService.findByGatewayReference(gatewayRefId);
    if (lookupResult.isFailure) {
        logger_1.logger.warn(`Webhook received for unknown gateway reference (failure): ${gatewayRefId}`);
        return;
    }
    const internalIntent = lookupResult.getValue();
    if (internalIntent.status === 'FAILED') {
        return;
    }
    await payment_service_1.PaymentService.updateStatus(internalIntent.id, 'FAILED');
}
