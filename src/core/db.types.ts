import { ColumnType, Generated, JSONColumnType, Selectable } from 'kysely';

export type UserRole = 'ADMIN' | 'USER' | 'FINANCE';

export interface UserTable {
    id: Generated<string>;
    email: string;
    password_hash: string;
    role: Generated<UserRole>;
    is_2fa_enabled: Generated<boolean>;
    two_factor_secret: string | null;
    backup_codes: JSONColumnType<string[]> | null;
    created_at: Generated<Date>;
    updated_at: Generated<Date>;
}

export interface RefreshTokenTable {
    id: Generated<string>;
    user_id: string;
    token_hash: string;
    device_info: string | null;
    ip_address: string | null;
    is_revoked: Generated<boolean>;
    expires_at: Date;
    created_at: Generated<Date>;
    replaced_by: string | null;
}

export type PaymentStatus = 'CREATED' | 'PENDING' | 'SUCCESS' | 'FAILED' | 'REFUNDED';

export interface PaymentIntentTable {
    id: Generated<string>;
    amount: number;
    currency: string;
    user_id: string;
    status: Generated<PaymentStatus>;
    gateway: string | null;
    idempotency_key: string;
    gateway_reference_id: string | null;
    created_at: Generated<Date>;
    updated_at: Generated<Date>;
}

export type LedgerDirection = 'DEBIT' | 'CREDIT';

export interface LedgerEntryTable {
    id: Generated<string>;
    transaction_id: string;
    account_path: string;
    amount: number;
    direction: LedgerDirection;
    reference_id: string | null;
    created_at: Generated<Date>;
}

export interface AuditLogTable {
    id: Generated<string>;
    actor_id: string;
    action: string;
    target_entity: string;
    target_id: string;
    metadata: JSONColumnType<any> | null;
    ip_address: string | null;
    created_at: Generated<Date>;
}

export type KycStatus = 'PENDING' | 'VERIFIED' | 'REJECTED';

export interface KycRecordTable {
    id: Generated<string>;
    user_id: string;
    status: Generated<KycStatus>;
    document_url: string | null;
    admin_notes: string | null;
    verified_at: Date | null;
    created_at: Generated<Date>;
    updated_at: Generated<Date>;
}

export interface RefundTable {
    id: Generated<string>;
    payment_intent_id: string;
    amount: number;
    reason: string | null;
    status: Generated<string>;
    created_at: Generated<Date>;
}

export interface Database {
    users: UserTable;
    refresh_tokens: RefreshTokenTable;
    payment_intents: PaymentIntentTable;
    ledger_entries: LedgerEntryTable;
    audit_logs: AuditLogTable;
    kyc_records: KycRecordTable;
    refunds: RefundTable;
}

export type User = Selectable<UserTable>;
export type PaymentIntent = Selectable<PaymentIntentTable>;
export type LedgerEntry = Selectable<LedgerEntryTable>;
export type AuditLog = Selectable<AuditLogTable>;
