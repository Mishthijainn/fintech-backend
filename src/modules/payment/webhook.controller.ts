import { Request, Response } from 'express';
import { webhookQueue } from '../../core/queue';
import { logger } from '../../core/logger';
import { Result } from '../../core/result';
import crypto from 'crypto';

export class WebhookController {
    static async handleStripeWebhook(req: Request, res: Response) {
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
            await webhookQueue.add('stripe-event', event, {
                jobId: event.id, // Deduplication key
                removeOnComplete: true,
                attempts: 3,
                backoff: {
                    type: 'exponential',
                    delay: 1000
                }
            });

            return res.json({ received: true });
        } catch (err) {
            logger.error('Failed to queue webhook', err);
            return res.status(500).json({ error: 'Internal Server Error' });
        }
    }

    // Mock endpoint to simulate Stripe calling us
    static async simulateEvent(req: Request, res: Response) {
        const { type, paymentIntentId, status } = req.body;
        // Construct a mock stripe event
        const mockEvent = {
            id: 'evt_' + crypto.randomBytes(8).toString('hex'),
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
