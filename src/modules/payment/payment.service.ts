import { db } from '../../core/db';
import { Result } from '../../core/result';
import { PaymentIntentTable, PaymentStatus, PaymentIntent } from '../../core/db.types';
import { PaymentState } from './payment.state';
import { logger } from '../../core/logger';
import { GatewayService } from './gateway.service';

export class PaymentService {
    static async createIntent(userId: string, amount: number, currency: string, idempotencyKey: string): Promise<Result<PaymentIntent>> {
        // 1. Validate Amount (positive integer)
        if (!Number.isInteger(amount) || amount <= 0) {
            return Result.fail('Amount must be a positive integer (cents)');
        }

        // 2. Check for existing Idempotent request
        const existing = await db.selectFrom('payment_intents')
            .selectAll()
            .where('user_id', '=', userId)
            .where('idempotency_key', '=', idempotencyKey)
            .executeTakeFirst();

        if (existing) {
            // Re-return existing intent
            return Result.ok(existing);
        }

        // 3. Create Intent & Call Gateway
        try {
            // Ideally: Transaction start

            const gatewayResult = await GatewayService.createPaymentIntent(amount, currency, { userId });
            if (gatewayResult.isFailure) return Result.fail("Gateway Error");
            const gatewayData = gatewayResult.getValue();

            const intent = await db.insertInto('payment_intents')
                .values({
                    user_id: userId,
                    amount,
                    currency,
                    idempotency_key: idempotencyKey,
                    status: 'CREATED',
                    gateway: 'stripe-mock',
                    gateway_reference_id: gatewayData.id
                })
                .returningAll()
                .executeTakeFirstOrThrow();

            logger.info(`Payment Intent Created: ${intent.id}, Gateway Ref: ${gatewayData.id}`);
            return Result.ok({ ...intent, client_secret: gatewayData.client_secret } as any);

        } catch (err) {
            logger.error('Failed to create payment intent', err);
            return Result.fail('Database error creating payment intent');
        }
    }

    static async updateStatus(intentId: string, newStatus: PaymentStatus): Promise<Result<PaymentIntent>> {
        const intent = await db.selectFrom('payment_intents')
            .selectAll()
            .where('id', '=', intentId)
            .executeTakeFirst();

        if (!intent) {
            return Result.fail('Payment Intent not found');
        }

        if (!PaymentState.canTransition(intent.status, newStatus)) {
            return Result.fail(`Invalid transition from ${intent.status} to ${newStatus} `);
        }

        const updated = await db.updateTable('payment_intents')
            .set({
                status: newStatus,
                updated_at: new Date()
            })
            .where('id', '=', intentId)
            .returningAll()
            .executeTakeFirstOrThrow();

        return Result.ok(updated);
    }

    static async findById(id: string): Promise<Result<PaymentIntent>> {
        const intent = await db.selectFrom('payment_intents')
            .selectAll()
            .where('id', '=', id)
            .executeTakeFirst();

        if (!intent) return Result.fail('Payment not found');
        return Result.ok(intent);
    }

    static async findByGatewayReference(gatewayRefId: string): Promise<Result<PaymentIntent>> {
        const intent = await db.selectFrom('payment_intents')
            .selectAll()
            .where('gateway_reference_id', '=', gatewayRefId)
            .executeTakeFirst();

        if (!intent) return Result.fail('Payment not found by gateway reference');
        return Result.ok(intent);
    }
}
