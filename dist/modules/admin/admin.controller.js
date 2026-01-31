"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdminController = void 0;
const kyc_service_1 = require("../kyc/kyc.service");
const refund_service_1 = require("../refund/refund.service");
const db_1 = require("../../core/db");
class AdminController {
    /**
     * @openapi
     * /admin/users:
     *   get:
     *     tags: [Admin]
     *     summary: List all users
     *     security:
     *       - bearerAuth: []
     *     responses:
     *       200:
     *         description: List of users
     */
    static async getUsers(req, res) {
        const users = await db_1.db.selectFrom('users').selectAll().limit(50).execute();
        res.json(users);
    }
    /**
     * @openapi
     * /admin/ledger:
     *   get:
     *     tags: [Admin]
     *     summary: View ledger entries
     *     security:
     *       - bearerAuth: []
     *     responses:
     *       200:
     *         description: List of ledger entries
     */
    static async getLedger(req, res) {
        const entries = await db_1.db.selectFrom('ledger_entries')
            .selectAll()
            .orderBy('created_at', 'desc')
            .limit(100)
            .execute();
        res.json(entries);
    }
    /**
     * @openapi
     * /admin/kyc/review:
     *   post:
     *     tags: [Admin]
     *     summary: Review KYC submission
     *     security:
     *       - bearerAuth: []
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required: [userId, status]
     *             properties:
     *               userId:
     *                 type: string
     *               status:
     *                 type: string
     *                 enum: [VERIFIED, REJECTED]
     *               notes:
     *                 type: string
     *     responses:
     *       200:
     *         description: KYC Status Reviewed
     */
    static async reviewKyc(req, res) {
        const { userId, status, notes } = req.body;
        // Basic validation
        if (!['VERIFIED', 'REJECTED'].includes(status)) {
            return res.status(400).json({ error: 'Invalid status' });
        }
        const adminId = req.user.userId;
        const result = await kyc_service_1.KycService.reviewKyc(adminId, userId, status, notes);
        if (result.isFailure)
            return res.status(400).json({ error: result.error });
        return res.json(result.getValue());
    }
    /**
     * @openapi
     * /admin/refunds:
     *   post:
     *     tags: [Admin]
     *     summary: Process a refund
     *     security:
     *       - bearerAuth: []
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required: [paymentId, amount, reason]
     *             properties:
     *               paymentId:
     *                 type: string
     *               amount:
     *                 type: number
     *               reason:
     *                 type: string
     *     responses:
     *       200:
     *         description: Refund Processed
     */
    static async refundPayment(req, res) {
        const { paymentId, amount, reason } = req.body;
        const adminId = req.user.userId;
        const result = await refund_service_1.RefundService.processRefund(paymentId, amount, reason, adminId);
        if (result.isFailure)
            return res.status(400).json({ error: result.error });
        return res.json(result.getValue());
    }
    /**
     * @openapi
     * /admin/audit-logs:
     *   get:
     *     tags: [Admin]
     *     summary: View audit logs
     *     security:
     *       - bearerAuth: []
     *     responses:
     *       200:
     *         description: List of audit logs
     */
    static async getAuditLogs(req, res) {
        const logs = await db_1.db.selectFrom('audit_logs')
            .selectAll()
            .orderBy('created_at', 'desc')
            .limit(100)
            .execute();
        res.json(logs);
    }
}
exports.AdminController = AdminController;
