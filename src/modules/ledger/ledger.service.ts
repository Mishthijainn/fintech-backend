import { db } from '../../core/db';
import { Result } from '../../core/result';
import { v4 as uuidv4 } from 'uuid';
import { logger } from '../../core/logger';
import { sql } from 'kysely';

export interface LedgerEntryInput {
    accountPath: string;
    amount: number;
    direction: 'DEBIT' | 'CREDIT';
}

export class LedgerService {
    // Atomic double-entry recording
    static async recordTransaction(entries: LedgerEntryInput[], referenceId?: string, externalTrx?: any) {
        // 1. Validate Balance
        let balance = 0;
        for (const entry of entries) {
            if (entry.amount <= 0) return Result.fail('Amount must be positive');
            if (entry.direction === 'CREDIT') {
                balance += entry.amount;
            } else {
                balance -= entry.amount;
            }
        }

        if (balance !== 0) {
            return Result.fail('Transaction is not balanced (Credits != Debits)');
        }

        const transactionId = uuidv4();

        // Helper to execute insert
        const executeInsert = async (trx: any) => {
            for (const entry of entries) {
                await trx.insertInto('ledger_entries')
                    .values({
                        transaction_id: transactionId,
                        account_path: entry.accountPath,
                        amount: entry.amount,
                        direction: entry.direction,
                        reference_id: referenceId
                    })
                    .execute();
            }
        };

        try {
            if (externalTrx) {
                // Use provided transaction
                await executeInsert(externalTrx);
            } else {
                // Start new transaction
                await db.transaction().execute(async (trx) => {
                    await executeInsert(trx);
                });
            }

            logger.info(`Ledger Transaction Recorded: ${transactionId}`);
            return Result.ok(transactionId);
        } catch (err) {
            logger.error('Ledger transaction failed', err);
            return Result.fail('Ledger write failed');
        }
    }

    static async getAccountBalance(accountPath: string) {
        const result = await db
            .selectFrom('ledger_entries')
            .select(({ fn, val }) => [
                fn.sum(
                    sql<number>`CASE WHEN direction = 'CREDIT' THEN amount ELSE -amount END`
                ).as('balance')
            ])
            .where('account_path', '=', accountPath)
            .executeTakeFirst();

        return result?.balance || 0;
    }
}
