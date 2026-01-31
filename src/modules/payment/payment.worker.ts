import { Worker, Job } from 'bullmq';
import { config } from '../../core/config';
import { logger } from '../../core/logger';
import { PaymentService } from './payment.service';
import { LedgerService } from '../ledger/ledger.service';
import { PaymentStatus } from '../../core/db.types';

export const paymentWorker = new Worker('webhook-events', async (job: Job) => {
    const event = job.data;
    logger.info(`Processing webhook event: ${event.type} (${job.id})`);

    try {
        switch (event.type) {
            case 'payment_intent.succeeded':
                await handlePaymentSuccess(event.data.object);
                break;
            case 'payment_intent.payment_failed':
                await handlePaymentFailure(event.data.object);
                break;
            default:
                logger.info(`Unhandled event type: ${event.type}`);
        }
    } catch (err) {
        logger.error(`Failed to process job ${job.id}`, err);
        throw err; // Trigger retry
    }
}
    , {
        connection: {
            host: new URL(config.redis.url).hostname,
            port: parseInt(new URL(config.redis.url).port || '6379'),
            password: new URL(config.redis.url).password || undefined,
            tls: new URL(config.redis.url).protocol === 'rediss:' ? { rejectUnauthorized: false } : undefined
        }
    });

async function handlePaymentSuccess(paymentIntent: any) {
    const gatewayRefId = paymentIntent.id;

    // 1. Resolve internal Payment Intent
    const lookupResult = await PaymentService.findByGatewayReference(gatewayRefId);
    if (lookupResult.isFailure) {
        logger.warn(`Webhook received for unknown gateway reference: ${gatewayRefId}`);
        return;
    }
    const internalIntent = lookupResult.getValue();

    // 2. Idempotency Check
    if (internalIntent.status === 'SUCCESS') {
        logger.info(`Payment ${internalIntent.id} already processed. Skipping.`);
        return;
    }

    // 3. Update Status
    const updateResult = await PaymentService.updateStatus(internalIntent.id, 'SUCCESS');
    if (updateResult.isFailure) {
        logger.error(`Failed to update status for ${internalIntent.id}: ${updateResult.error}`);
        return;
    }

    const intent = updateResult.getValue();

    // 4. Create Ledger Entries
    await LedgerService.recordTransaction([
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

async function handlePaymentFailure(paymentIntent: any) {
    const gatewayRefId = paymentIntent.id;

    const lookupResult = await PaymentService.findByGatewayReference(gatewayRefId);
    if (lookupResult.isFailure) {
        logger.warn(`Webhook received for unknown gateway reference (failure): ${gatewayRefId}`);
        return;
    }
    const internalIntent = lookupResult.getValue();

    if (internalIntent.status === 'FAILED') {
        return;
    }

    await PaymentService.updateStatus(internalIntent.id, 'FAILED');
}
