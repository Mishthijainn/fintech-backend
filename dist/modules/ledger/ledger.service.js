"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LedgerService = void 0;
const db_1 = require("../../core/db");
const result_1 = require("../../core/result");
const uuid_1 = require("uuid");
const logger_1 = require("../../core/logger");
const kysely_1 = require("kysely");
class LedgerService {
    // Atomic double-entry recording
    static async recordTransaction(entries, referenceId, externalTrx) {
        // 1. Validate Balance
        let balance = 0;
        for (const entry of entries) {
            if (entry.amount <= 0)
                return result_1.Result.fail('Amount must be positive');
            if (entry.direction === 'CREDIT') {
                balance += entry.amount;
            }
            else {
                balance -= entry.amount;
            }
        }
        if (balance !== 0) {
            return result_1.Result.fail('Transaction is not balanced (Credits != Debits)');
        }
        const transactionId = (0, uuid_1.v4)();
        // Helper to execute insert
        const executeInsert = async (trx) => {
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
            }
            else {
                // Start new transaction
                await db_1.db.transaction().execute(async (trx) => {
                    await executeInsert(trx);
                });
            }
            logger_1.logger.info(`Ledger Transaction Recorded: ${transactionId}`);
            return result_1.Result.ok(transactionId);
        }
        catch (err) {
            logger_1.logger.error('Ledger transaction failed', err);
            return result_1.Result.fail('Ledger write failed');
        }
    }
    static async getAccountBalance(accountPath) {
        // Sum CREDITS - Sum DEBITS
        // Depending on account type (Asset vs Liability), meaning changes.
        // For Users (Liability from platform POV, or Asset from User POV? Usually Platform Logic).
        // Let's assume: Assets = DEBIT normal, Liabilities = CREDIT normal.
        // 'assets:user:...' is an Asset account for the stored value? No, User Wallet is Liability to platform.
        const result = await db_1.db
            .selectFrom('ledger_entries')
            .select(({ fn, val }) => [
            fn.sum((0, kysely_1.sql) `CASE WHEN direction = 'CREDIT' THEN amount ELSE -amount END`).as('balance')
        ])
            .where('account_path', '=', accountPath)
            .executeTakeFirst();
        return result?.balance || 0;
    }
}
exports.LedgerService = LedgerService;
