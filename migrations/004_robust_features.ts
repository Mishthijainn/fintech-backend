import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<any>): Promise<void> {
    // 1. Audit Logs (Immutable, Append-Only)
    await db.schema
        .createTable('audit_logs')
        .addColumn('id', 'uuid', (col) => col.primaryKey().defaultTo(sql`gen_random_uuid()`))
        .addColumn('actor_id', 'uuid', (col) => col.notNull()) // User ID or System ID
        .addColumn('action', 'varchar', (col) => col.notNull()) // LOGIN, REFUND, etc
        .addColumn('target_entity', 'varchar', (col) => col.notNull()) // Table name e.g. 'payment_intents'
        .addColumn('target_id', 'varchar', (col) => col.notNull()) // ID of the target
        .addColumn('metadata', 'jsonb')
        .addColumn('ip_address', 'varchar')
        .addColumn('created_at', 'timestamptz', (col) => col.defaultTo(sql`now()`).notNull())
        .execute();

    // 2. KYC Records
    await db.schema
        .createTable('kyc_records')
        .addColumn('id', 'uuid', (col) => col.primaryKey().defaultTo(sql`gen_random_uuid()`))
        .addColumn('user_id', 'uuid', (col) => col.references('users.id').notNull().unique())
        .addColumn('status', 'varchar', (col) => col.notNull().defaultTo('PENDING')) // PENDING, VERIFIED, REJECTED
        .addColumn('document_url', 'varchar') // Mock URL
        .addColumn('admin_notes', 'text')
        .addColumn('verified_at', 'timestamptz')
        .addColumn('created_at', 'timestamptz', (col) => col.defaultTo(sql`now()`).notNull())
        .addColumn('updated_at', 'timestamptz', (col) => col.defaultTo(sql`now()`).notNull())
        .execute();

    // 3. Refunds
    await db.schema
        .createTable('refunds')
        .addColumn('id', 'uuid', (col) => col.primaryKey().defaultTo(sql`gen_random_uuid()`))
        .addColumn('payment_intent_id', 'uuid', (col) => col.references('payment_intents.id').notNull())
        .addColumn('amount', 'integer', (col) => col.notNull())
        .addColumn('reason', 'varchar')
        .addColumn('status', 'varchar', (col) => col.notNull().defaultTo('COMPLETED')) // COMPLETED (Atomic with Ledger)
        .addColumn('created_at', 'timestamptz', (col) => col.defaultTo(sql`now()`).notNull())
        .execute();

    // 4. Update Users for 2FA
    await db.schema
        .alterTable('users')
        .addColumn('is_2fa_enabled', 'boolean', (col) => col.defaultTo(false))
        .addColumn('two_factor_secret', 'varchar') // Encrypted in real app, plain for demo
        .addColumn('backup_codes', 'jsonb')
        .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
    await db.schema.alterTable('users').dropColumn('is_2fa_enabled').dropColumn('two_factor_secret').dropColumn('backup_codes').execute();
    await db.schema.dropTable('refunds').execute();
    await db.schema.dropTable('kyc_records').execute();
    await db.schema.dropTable('audit_logs').execute();
}
