import { Result } from '../../core/result';
import { logger } from '../../core/logger';
import { v4 as uuidv4 } from 'uuid';

export class GatewayService {
    static async createPaymentIntent(amount: number, currency: string, metadata: any): Promise<Result<{ id: string, client_secret: string }>> {
        // Simulate API call to Stripe
        logger.info(`[MockGateway] Creating PaymentIntent: ${amount} ${currency}`);

        // Simulate network delay
        await new Promise(resolve => setTimeout(resolve, 100));

        const gatewayId = `pi_mock_${uuidv4().replace(/-/g, '')}`; // looks like stripe id
        const clientSecret = `${gatewayId}_secret_${uuidv4().replace(/-/g, '')}`; // looks like stripe secret

        return Result.ok({
            id: gatewayId,
            client_secret: clientSecret
        });
    }
}
