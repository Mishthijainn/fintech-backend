import { db } from '../../core/db';
import { Result } from '../../core/result';
import { AuditService } from '../audit/audit.service';
import { KycStatus } from '../../core/db.types';

export class KycService {
    static async submitKyc(userId: string, documentUrl: string): Promise<Result<any>> {
        // 1. Check existing
        const existing = await db.selectFrom('kyc_records')
            .selectAll()
            .where('user_id', '=', userId)
            .executeTakeFirst();

        if (existing && existing.status === 'VERIFIED') {
            return Result.fail('User already verified');
        }

        // 2. Insert or Update
        if (existing) {
            await db.updateTable('kyc_records')
                .set({
                    status: 'PENDING',
                    document_url: documentUrl,
                    updated_at: new Date()
                })
                .where('user_id', '=', userId)
                .execute();
        } else {
            await db.insertInto('kyc_records')
                .values({
                    user_id: userId,
                    status: 'PENDING',
                    document_url: documentUrl
                })
                .execute();
        }

        await AuditService.logAction(userId, 'KYC_SUBMIT', 'kyc_records', userId, { documentUrl });
        return Result.ok({ message: 'KYC Submitted' });
    }

    static async reviewKyc(adminId: string, targetUserId: string, status: KycStatus, notes?: string): Promise<Result<any>> {
        if (status === 'PENDING') return Result.fail('Cannot review to PENDING');

        const updateData: any = {
            status,
            admin_notes: notes,
            updated_at: new Date()
        };

        if (status === 'VERIFIED') {
            updateData.verified_at = new Date();
        }

        const result = await db.updateTable('kyc_records')
            .set(updateData)
            .where('user_id', '=', targetUserId)
            .returningAll()
            .executeTakeFirst();

        if (!result) return Result.fail('KYC Record not found');

        await AuditService.logAction(adminId, 'KYC_REVIEW', 'kyc_records', result.id, { status, notes });
        return Result.ok(result);
    }
}
