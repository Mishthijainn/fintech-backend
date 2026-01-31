import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<any>): Promise<void> {
    await db.schema
        .createType('user_role')
        .asEnum(['ADMIN', 'USER', 'FINANCE'])
        .execute();

    await db.schema
        .createTable('users')
        .addColumn('id', 'uuid', (col) => col.primaryKey().defaultTo(sql`gen_random_uuid()`))
        .addColumn('email', 'varchar', (col) => col.notNull().unique())
        .addColumn('password_hash', 'varchar', (col) => col.notNull())
        .addColumn('role', sql`user_role`, (col) => col.notNull().defaultTo('USER'))
        .addColumn('created_at', 'timestamptz', (col) => col.defaultTo(sql`now()`).notNull())
        .addColumn('updated_at', 'timestamptz', (col) => col.defaultTo(sql`now()`).notNull())
        .execute();

    await db.schema
        .createTable('refresh_tokens')
        .addColumn('id', 'uuid', (col) => col.primaryKey().defaultTo(sql`gen_random_uuid()`))
        .addColumn('user_id', 'uuid', (col) => col.references('users.id').onDelete('cascade').notNull())
        .addColumn('token_hash', 'varchar', (col) => col.notNull())
        .addColumn('device_info', 'varchar')
        .addColumn('ip_address', 'varchar')
        .addColumn('is_revoked', 'boolean', (col) => col.defaultTo(false).notNull())
        .addColumn('expires_at', 'timestamptz', (col) => col.notNull())
        .addColumn('created_at', 'timestamptz', (col) => col.defaultTo(sql`now()`).notNull())
        .addColumn('replaced_by', 'uuid', (col) => col.references('refresh_tokens.id')) // For rotation family
        .execute();

    // Index for quick lookups
    await db.schema.createIndex('idx_users_email').on('users').column('email').execute();
    await db.schema.createIndex('idx_refresh_tokens_user').on('refresh_tokens').column('user_id').execute();
}

export async function down(db: Kysely<any>): Promise<void> {
    await db.schema.dropTable('refresh_tokens').execute();
    await db.schema.dropTable('users').execute();
    await db.schema.dropType('user_role').execute();
}
