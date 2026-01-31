"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GatewayService = void 0;
const result_1 = require("../../core/result");
const logger_1 = require("../../core/logger");
const uuid_1 = require("uuid");
class GatewayService {
    static async createPaymentIntent(amount, currency, metadata) {
        // Simulate API call to Stripe
        logger_1.logger.info(`[MockGateway] Creating PaymentIntent: ${amount} ${currency}`);
        // Simulate network delay
        await new Promise(resolve => setTimeout(resolve, 100));
        const gatewayId = `pi_mock_${(0, uuid_1.v4)().replace(/-/g, '')}`; // looks like stripe id
        const clientSecret = `${gatewayId}_secret_${(0, uuid_1.v4)().replace(/-/g, '')}`; // looks like stripe secret
        return result_1.Result.ok({
            id: gatewayId,
            client_secret: clientSecret
        });
    }
}
exports.GatewayService = GatewayService;
