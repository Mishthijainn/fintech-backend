import { db } from '../../core/db';
import { Result } from '../../core/result';
import { LedgerService } from '../ledger/ledger.service';
import { PaymentService } from '../payment/payment.service';
import { AuditService } from '../audit/audit.service';
import { logger } from '../../core/logger';
import { PaymentIntent } from '../../core/db.types';

export class RefundService {
    static async processRefund(paymentId: string, amount: number, reason: string | null, actorId: string): Promise<Result<{ refundId: string }>> {
        // 1. Get Payment
        const payment = await db.selectFrom('payment_intents')
            .selectAll()
            .where('id', '=', paymentId)
            .executeTakeFirst();

        if (!payment) return Result.fail('Payment not found');
        if (payment.status !== 'SUCCESS') return Result.fail('Payment not in SUCCESS state');
        if (payment.amount < amount) return Result.fail('Refund amount exceeds payment amount');

        try {
            // 2. Atomic Transaction
            const result = await db.transaction().execute(async (trx) => {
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
                const ledgerResult = await LedgerService.recordTransaction([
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
                await AuditService.logAction(actorId, 'REFUND', 'refunds', refund.id, { paymentId, amount, reason });

                return refund;
            });

            return Result.ok({ refundId: result.id });

        } catch (err: any) {
            logger.error('Refund failed', err);
            return Result.fail(err.message || 'Refund failed');
        }
    }
}
