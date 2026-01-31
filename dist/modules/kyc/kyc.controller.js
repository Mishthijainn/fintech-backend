"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.KycController = void 0;
const kyc_service_1 = require("./kyc.service");
class KycController {
    /**
     * @openapi
     * /kyc/submit:
     *   post:
     *     tags: [KYC]
     *     summary: Submit KYC document
     *     security:
     *       - bearerAuth: []
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required: [documentUrl]
     *             properties:
     *               documentUrl:
     *                 type: string
     *     responses:
     *       200:
     *         description: Document Submitted
     */
    static async submit(req, res) {
        const userId = req.user.userId;
        const { documentUrl } = req.body;
        if (!documentUrl)
            return res.status(400).json({ error: 'Document URL required' });
        const result = await kyc_service_1.KycService.submitKyc(userId, documentUrl);
        if (result.isFailure)
            return res.status(400).json({ error: result.error });
        return res.json(result.getValue());
    }
}
exports.KycController = KycController;
