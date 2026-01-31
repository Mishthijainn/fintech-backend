"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.KycService = void 0;
const db_1 = require("../../core/db");
const result_1 = require("../../core/result");
const audit_service_1 = require("../audit/audit.service");
class KycService {
    static async submitKyc(userId, documentUrl) {
        // 1. Check existing
        const existing = await db_1.db.selectFrom('kyc_records')
            .selectAll()
            .where('user_id', '=', userId)
            .executeTakeFirst();
        if (existing && existing.status === 'VERIFIED') {
            return result_1.Result.fail('User already verified');
        }
        // 2. Insert or Update
        if (existing) {
            await db_1.db.updateTable('kyc_records')
                .set({
                status: 'PENDING',
                document_url: documentUrl,
                updated_at: new Date()
            })
                .where('user_id', '=', userId)
                .execute();
        }
        else {
            await db_1.db.insertInto('kyc_records')
                .values({
                user_id: userId,
                status: 'PENDING',
                document_url: documentUrl
            })
                .execute();
        }
        await audit_service_1.AuditService.logAction(userId, 'KYC_SUBMIT', 'kyc_records', userId, { documentUrl });
        return result_1.Result.ok({ message: 'KYC Submitted' });
    }
    static async reviewKyc(adminId, targetUserId, status, notes) {
        if (status === 'PENDING')
            return result_1.Result.fail('Cannot review to PENDING');
        const updateData = {
            status,
            admin_notes: notes,
            updated_at: new Date()
        };
        if (status === 'VERIFIED') {
            updateData.verified_at = new Date();
        }
        const result = await db_1.db.updateTable('kyc_records')
            .set(updateData)
            .where('user_id', '=', targetUserId)
            .returningAll()
            .executeTakeFirst();
        if (!result)
            return result_1.Result.fail('KYC Record not found');
        await audit_service_1.AuditService.logAction(adminId, 'KYC_REVIEW', 'kyc_records', result.id, { status, notes });
        return result_1.Result.ok(result);
    }
}
exports.KycService = KycService;
