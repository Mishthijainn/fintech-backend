import { db } from '../../core/db';
import { logger } from '../../core/logger';

export class AuditService {
    static async logAction(
        actorId: string,
        action: string,
        targetEntity: string,
        targetId: string,
        metadata?: any,
        ipAddress?: string
    ) {
        try {
            await db.insertInto('audit_logs')
                .values({
                    actor_id: actorId,
                    action,
                    target_entity: targetEntity,
                    target_id: targetId,
                    metadata: metadata ? JSON.stringify(metadata) : null,
                    ip_address: ipAddress || null
                })
                .execute();

            logger.info(`[AUDIT] ${action} by ${actorId} on ${targetEntity}:${targetId}`);
        } catch (error) {
            // Audit logging should essentially never fail, but if it does, 
            // we MUST log it to stderr/file to avoid "silent failure" compliance breach.
            logger.error(`[CRITICAL AUDIT FAILURE] Failed to log action ${action}`, error);
        }
    }
}
