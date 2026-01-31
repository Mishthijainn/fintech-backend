"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PaymentService = void 0;
const db_1 = require("../../core/db");
const result_1 = require("../../core/result");
const payment_state_1 = require("./payment.state");
const logger_1 = require("../../core/logger");
const gateway_service_1 = require("./gateway.service");
class PaymentService {
    static async createIntent(userId, amount, currency, idempotencyKey) {
        // 1. Validate Amount (positive integer)
        if (!Number.isInteger(amount) || amount <= 0) {
            return result_1.Result.fail('Amount must be a positive integer (cents)');
        }
        // 2. Check for existing Idempotent request
        const existing = await db_1.db.selectFrom('payment_intents')
            .selectAll()
            .where('user_id', '=', userId)
            .where('idempotency_key', '=', idempotencyKey)
            .executeTakeFirst();
        if (existing) {
            // Re-return existing intent
            return result_1.Result.ok(existing);
        }
        // 3. Create Intent & Call Gateway
        try {
            // Ideally: Transaction start
            const gatewayResult = await gateway_service_1.GatewayService.createPaymentIntent(amount, currency, { userId });
            if (gatewayResult.isFailure)
                return result_1.Result.fail("Gateway Error");
            const gatewayData = gatewayResult.getValue();
            const intent = await db_1.db.insertInto('payment_intents')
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
            logger_1.logger.info(`Payment Intent Created: ${intent.id}, Gateway Ref: ${gatewayData.id}`);
            return result_1.Result.ok({ ...intent, client_secret: gatewayData.client_secret });
        }
        catch (err) {
            logger_1.logger.error('Failed to create payment intent', err);
            return result_1.Result.fail('Database error creating payment intent');
        }
    }
    static async updateStatus(intentId, newStatus) {
        const intent = await db_1.db.selectFrom('payment_intents')
            .selectAll()
            .where('id', '=', intentId)
            .executeTakeFirst();
        if (!intent) {
            return result_1.Result.fail('Payment Intent not found');
        }
        if (!payment_state_1.PaymentState.canTransition(intent.status, newStatus)) {
            return result_1.Result.fail(`Invalid transition from ${intent.status} to ${newStatus} `);
        }
        const updated = await db_1.db.updateTable('payment_intents')
            .set({
            status: newStatus,
            updated_at: new Date()
        })
            .where('id', '=', intentId)
            .returningAll()
            .executeTakeFirstOrThrow();
        return result_1.Result.ok(updated);
    }
    static async findById(id) {
        const intent = await db_1.db.selectFrom('payment_intents')
            .selectAll()
            .where('id', '=', id)
            .executeTakeFirst();
        if (!intent)
            return result_1.Result.fail('Payment not found');
        return result_1.Result.ok(intent);
    }
    static async findByGatewayReference(gatewayRefId) {
        const intent = await db_1.db.selectFrom('payment_intents')
            .selectAll()
            .where('gateway_reference_id', '=', gatewayRefId)
            .executeTakeFirst();
        if (!intent)
            return result_1.Result.fail('Payment not found by gateway reference');
        return result_1.Result.ok(intent);
    }
}
exports.PaymentService = PaymentService;
