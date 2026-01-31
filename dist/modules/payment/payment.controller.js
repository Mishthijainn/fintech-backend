"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PaymentController = void 0;
const zod_1 = require("zod");
const payment_service_1 = require("./payment.service");
const createPaymentSchema = zod_1.z.object({
    amount: zod_1.z.number().int().positive(),
    currency: zod_1.z.string().length(3)
});
class PaymentController {
    /**
     * @openapi
     * /payments/intents:
     *   post:
     *     tags: [Payments]
     *     summary: Create a payment intent
     *     security:
     *       - bearerAuth: []
     *     parameters:
     *       - in: header
     *         name: Idempotency-Key
     *         required: true
     *         schema:
     *           type: string
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required: [amount, currency]
     *             properties:
     *               amount:
     *                 type: number
     *                 description: Amount in cents
     *               currency:
     *                 type: string
     *                 example: USD
     *     responses:
     *       201:
     *         description: Payment Intent Created
     */
    static async createIntent(req, res) {
        const user = req.user;
        if (!user)
            return res.status(401).json({ error: 'Unauthorized' });
        const result = createPaymentSchema.safeParse(req.body);
        if (!result.success) {
            return res.status(400).json({ error: result.error.flatten() });
        }
        const idempotencyKey = req.headers['idempotency-key'];
        if (!idempotencyKey) {
            return res.status(400).json({ error: 'Idempotency-Key header required' });
        }
        const serviceResult = await payment_service_1.PaymentService.createIntent(user.userId, result.data.amount, result.data.currency, idempotencyKey);
        if (serviceResult.isFailure) {
            return res.status(400).json({ error: serviceResult.error });
        }
        return res.status(201).json(serviceResult.getValue());
    }
    /**
     * @openapi
     * /payments/{id}:
     *   get:
     *     tags: [Payments]
     *     summary: Get payment details by ID
     *     security:
     *       - bearerAuth: []
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema:
     *           type: string
     *         description: Payment Intent ID
     *     responses:
     *       200:
     *         description: Payment details
     *       404:
     *         description: Payment not found
     */
    static async getPayment(req, res) {
        const user = req.user;
        if (!user)
            return res.status(401).json({ error: 'Unauthorized' });
        const paymentId = req.params.id;
        const result = await payment_service_1.PaymentService.findById(paymentId);
        if (result.isFailure)
            return res.status(404).json({ error: result.error });
        const payment = result.getValue();
        // Authorization check
        if (payment.user_id !== user.userId && user.role !== 'ADMIN' && user.role !== 'FINANCE') {
            return res.status(403).json({ error: 'Forbidden' });
        }
        return res.json(payment);
    }
}
exports.PaymentController = PaymentController;
