import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<any>): Promise<void> {
    await db.schema
        .createType('ledger_direction')
        .asEnum(['DEBIT', 'CREDIT'])
        .execute();

    await db.schema
        .createTable('ledger_entries')
        .addColumn('id', 'uuid', (col) => col.primaryKey().defaultTo(sql`gen_random_uuid()`))
        .addColumn('transaction_id', 'uuid', (col) => col.notNull()) // Groups entries together
        .addColumn('account_path', 'varchar', (col) => col.notNull()) // e.g. assets:user:123
        .addColumn('amount', 'integer', (col) => col.notNull()) // Must be positive
        .addColumn('direction', sql`ledger_direction`, (col) => col.notNull())
        .addColumn('reference_id', 'varchar') // e.g. payment_intent_id
        .addColumn('created_at', 'timestamptz', (col) => col.defaultTo(sql`now()`).notNull())
        .execute();

    await db.schema.createIndex('idx_ledger_transaction').on('ledger_entries').column('transaction_id').execute();
    await db.schema.createIndex('idx_ledger_account').on('ledger_entries').column('account_path').execute();
}

export async function down(db: Kysely<any>): Promise<void> {
    await db.schema.dropTable('ledger_entries').execute();
    await db.schema.dropType('ledger_direction').execute();
}
