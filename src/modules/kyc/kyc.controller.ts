import { Request, Response } from 'express';
import { KycService } from './kyc.service';

export class KycController {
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
    static async submit(req: Request, res: Response) {
        const userId = (req as any).user.userId;
        const { documentUrl } = req.body;

        if (!documentUrl) return res.status(400).json({ error: 'Document URL required' });

        const result = await KycService.submitKyc(userId, documentUrl);

        if (result.isFailure) return res.status(400).json({ error: result.error });
        return res.json(result.getValue());
    }
}
