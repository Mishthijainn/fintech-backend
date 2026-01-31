"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.WebhookController = void 0;
const queue_1 = require("../../core/queue");
const logger_1 = require("../../core/logger");
const crypto_1 = __importDefault(require("crypto"));
class WebhookController {
    static async handleStripeWebhook(req, res) {
        const signature = req.headers['stripe-signature'];
        // In a real app, verify signature using stripe SDK or manual crypto
        // For mock, we'll assume it's valid if present
        const event = req.body;
        // Validate event structure
        if (!event.type || !event.data) {
            return res.status(400).json({ error: 'Invalid event format' });
        }
        // Idempotent processing at Queue level (Job ID = Event ID)
        try {
            await queue_1.webhookQueue.add('stripe-event', event, {
                jobId: event.id, // Deduplication key
                removeOnComplete: true,
                attempts: 3,
                backoff: {
                    type: 'exponential',
                    delay: 1000
                }
            });
            return res.json({ received: true });
        }
        catch (err) {
            logger_1.logger.error('Failed to queue webhook', err);
            return res.status(500).json({ error: 'Internal Server Error' });
        }
    }
    // Mock endpoint to simulate Stripe calling us
    static async simulateEvent(req, res) {
        const { type, paymentIntentId, status } = req.body;
        // Construct a mock stripe event
        const mockEvent = {
            id: 'evt_' + crypto_1.default.randomBytes(8).toString('hex'),
            type: type || 'payment_intent.succeeded',
            data: {
                object: {
                    id: paymentIntentId,
                    status: status || 'succeeded',
                    amount: 1000,
                    currency: 'usd'
                }
            }
        };
        // Call our own handler
        req.body = mockEvent;
        req.headers['stripe-signature'] = 'mock-sig';
        return WebhookController.handleStripeWebhook(req, res);
    }
}
exports.WebhookController = WebhookController;
