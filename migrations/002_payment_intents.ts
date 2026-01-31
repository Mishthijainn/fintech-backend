import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<any>): Promise<void> {
    await db.schema
        .createType('payment_status')
        .asEnum(['CREATED', 'PENDING', 'SUCCESS', 'FAILED', 'REFUNDED'])
        .execute();

    await db.schema
        .createTable('payment_intents')
        .addColumn('id', 'uuid', (col) => col.primaryKey().defaultTo(sql`gen_random_uuid()`))
        .addColumn('amount', 'integer', (col) => col.notNull()) // Stored in cents
        .addColumn('currency', 'varchar(3)', (col) => col.notNull()) // e.g., USD
        .addColumn('user_id', 'uuid', (col) => col.references('users.id').notNull())
        .addColumn('status', sql`payment_status`, (col) => col.notNull().defaultTo('CREATED'))
        .addColumn('gateway', 'varchar', (col) => col.defaultTo('mock'))
        .addColumn('idempotency_key', 'varchar', (col) => col.notNull())
        .addColumn('gateway_reference_id', 'varchar')
        .addColumn('created_at', 'timestamptz', (col) => col.defaultTo(sql`now()`).notNull())
        .addColumn('updated_at', 'timestamptz', (col) => col.defaultTo(sql`now()`).notNull())
        .execute();

    await db.schema.createIndex('idx_payment_intents_user').on('payment_intents').column('user_id').execute();
    await db.schema.createIndex('idx_payment_intents_idempotency').on('payment_intents').columns(['user_id', 'idempotency_key']).unique().execute();
}

export async function down(db: Kysely<any>): Promise<void> {
    await db.schema.dropTable('payment_intents').execute();
    await db.schema.dropType('payment_status').execute();
}
