"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RefundService = void 0;
const db_1 = require("../../core/db");
const result_1 = require("../../core/result");
const ledger_service_1 = require("../ledger/ledger.service");
const audit_service_1 = require("../audit/audit.service");
const logger_1 = require("../../core/logger");
class RefundService {
    static async processRefund(paymentId, amount, reason, actorId) {
        // 1. Get Payment
        const payment = await db_1.db.selectFrom('payment_intents')
            .selectAll()
            .where('id', '=', paymentId)
            .executeTakeFirst();
        if (!payment)
            return result_1.Result.fail('Payment not found');
        if (payment.status !== 'SUCCESS')
            return result_1.Result.fail('Payment not in SUCCESS state');
        if (payment.amount < amount)
            return result_1.Result.fail('Refund amount exceeds payment amount');
        try {
            // 2. Atomic Transaction
            const result = await db_1.db.transaction().execute(async (trx) => {
                // a. Create Refund Record
                const refund = await trx.insertInto('refunds')
                    .values({
                    payment_intent_id: payment.id,
                    amount,
                    reason,
                    status: 'COMPLETED'
                })
                    .returningAll()
                    .executeTakeFirstOrThrow();
                // b. Ledger Reversal
                // ORIGINAL: Credit User (Liability), Debit Gateway (Asset)
                // REFUND: Debit User (Liability), Credit Gateway (Asset)
                const ledgerResult = await ledger_service_1.LedgerService.recordTransaction([
                    {
                        accountPath: `liabilities:user:${payment.user_id}:wallet`,
                        amount,
                        direction: 'DEBIT'
                    },
                    {
                        accountPath: `assets:gateway:${payment.gateway || 'stripe'}`,
                        amount,
                        direction: 'CREDIT'
                    }
                ], refund.id, trx); // Pass trx to participate in transaction
                if (ledgerResult.isFailure) {
                    const msg = typeof ledgerResult.error === 'string' ? ledgerResult.error : JSON.stringify(ledgerResult.error);
                    throw new Error(msg);
                }
                // c. Update Payment Status (If full refund)
                if (amount === payment.amount) {
                    await trx.updateTable('payment_intents')
                        .set({ status: 'REFUNDED' })
                        .where('id', '=', payment.id)
                        .execute();
                }
                // d. Audit Log
                await audit_service_1.AuditService.logAction(actorId, 'REFUND', 'refunds', refund.id, { paymentId, amount, reason });
                return refund;
            });
            return result_1.Result.ok({ refundId: result.id });
        }
        catch (err) {
            logger_1.logger.error('Refund failed', err);
            return result_1.Result.fail(err.message || 'Refund failed');
        }
    }
}
exports.RefundService = RefundService;
