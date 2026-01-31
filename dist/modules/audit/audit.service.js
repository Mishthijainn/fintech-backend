"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuditService = void 0;
const db_1 = require("../../core/db");
const logger_1 = require("../../core/logger");
class AuditService {
    static async logAction(actorId, action, targetEntity, targetId, metadata, ipAddress) {
        try {
            await db_1.db.insertInto('audit_logs')
                .values({
                actor_id: actorId,
                action,
                target_entity: targetEntity,
                target_id: targetId,
                metadata: metadata ? JSON.stringify(metadata) : null,
                ip_address: ipAddress || null
            })
                .execute();
            logger_1.logger.info(`[AUDIT] ${action} by ${actorId} on ${targetEntity}:${targetId}`);
        }
        catch (error) {
            // Audit logging should essentially never fail, but if it does, 
            // we MUST log it to stderr/file to avoid "silent failure" compliance breach.
            logger_1.logger.error(`[CRITICAL AUDIT FAILURE] Failed to log action ${action}`, error);
        }
    }
}
exports.AuditService = AuditService;
