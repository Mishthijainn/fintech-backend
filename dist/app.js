"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.app = void 0;
const express_1 = __importDefault(require("express"));
const helmet_1 = __importDefault(require("helmet"));
const cors_1 = __importDefault(require("cors"));
const cookie_parser_1 = __importDefault(require("cookie-parser"));
const morgan_1 = __importDefault(require("morgan"));
const config_1 = require("./core/config");
exports.app = (0, express_1.default)();
exports.app.use((0, helmet_1.default)());
exports.app.use((0, cors_1.default)({
    origin: config_1.config.env === 'development' ? '*' : 'https://your-frontend-domain.com',
    credentials: true,
}));
exports.app.use(express_1.default.json());
exports.app.use(cookieLoad());
exports.app.use((0, cookie_parser_1.default)());
exports.app.use((0, morgan_1.default)(config_1.config.env === 'development' ? 'dev' : 'combined'));
// Swagger Docs
const swagger_ui_express_1 = __importDefault(require("swagger-ui-express"));
const swagger_1 = require("./core/swagger");
exports.app.use('/api-docs', swagger_ui_express_1.default.serve, swagger_ui_express_1.default.setup(swagger_1.swaggerSpec));
// Root & Health Check
/**
 * @openapi
 * /:
 *   get:
 *     summary: API Info
 *     description: Returns API metadata.
 *     responses:
 *       200:
 *         description: Success
 */
exports.app.get('/', (req, res) => {
    res.json({
        message: 'Fintech Backend API',
        uptime: process.uptime(),
        health: '/health',
        docs: '/api-docs'
    });
});
/**
 * @openapi
 * /health:
 *   get:
 *     summary: Health Check
 *     description: Returns system status.
 *     responses:
 *       200:
 *         description: System is healthy
 */
exports.app.get('/health', (req, res) => {
    res.status(200).json({ status: 'ok', uptime: process.uptime() });
});
// --- Routes ---
const auth_controller_1 = require("./modules/auth/auth.controller");
const kyc_controller_1 = require("./modules/kyc/kyc.controller");
const admin_controller_1 = require("./modules/admin/admin.controller");
const auth_middleware_1 = require("./modules/auth/auth.middleware");
const payment_controller_1 = require("./modules/payment/payment.controller");
const idempotency_middleware_1 = require("./shared/idempotency.middleware");
// Auth Router
const authRouter = express_1.default.Router();
authRouter.post('/register', (req, res, next) => { auth_controller_1.AuthController.register(req, res).catch(next); });
authRouter.post('/login', (req, res, next) => { auth_controller_1.AuthController.login(req, res).catch(next); });
authRouter.post('/refresh', (req, res, next) => { auth_controller_1.AuthController.refresh(req, res).catch(next); });
authRouter.post('/logout', (req, res, next) => { auth_controller_1.AuthController.logout(req, res).catch(next); });
authRouter.post('/2fa/setup', auth_middleware_1.authenticate, (req, res, next) => { auth_controller_1.AuthController.setup2FA(req, res).catch(next); }); // Protected
authRouter.post('/2fa/enable', auth_middleware_1.authenticate, (req, res, next) => { auth_controller_1.AuthController.enable2FA(req, res).catch(next); }); // Protected
exports.app.use('/auth', authRouter);
// Payment Router
const paymentRouter = express_1.default.Router();
paymentRouter.post('/intents', auth_middleware_1.authenticate, idempotency_middleware_1.idempotency, (req, res, next) => { payment_controller_1.PaymentController.createIntent(req, res).catch(next); });
paymentRouter.get('/:id', auth_middleware_1.authenticate, (req, res, next) => { payment_controller_1.PaymentController.getPayment(req, res).catch(next); });
exports.app.use('/payments', paymentRouter);
// KYC Router
const kycRouter = express_1.default.Router();
kycRouter.post('/submit', auth_middleware_1.authenticate, (req, res, next) => { kyc_controller_1.KycController.submit(req, res).catch(next); });
exports.app.use('/kyc', kycRouter);
// Admin Router
const adminRouter = express_1.default.Router();
adminRouter.get('/users', auth_middleware_1.authenticate, (0, auth_middleware_1.authorize)(['ADMIN', 'FINANCE']), (req, res, next) => { admin_controller_1.AdminController.getUsers(req, res).catch(next); });
adminRouter.get('/ledger', auth_middleware_1.authenticate, (0, auth_middleware_1.authorize)(['ADMIN', 'FINANCE']), (req, res, next) => { admin_controller_1.AdminController.getLedger(req, res).catch(next); });
adminRouter.get('/audit-logs', auth_middleware_1.authenticate, (0, auth_middleware_1.authorize)(['ADMIN']), (req, res, next) => { admin_controller_1.AdminController.getAuditLogs(req, res).catch(next); });
adminRouter.post('/kyc/review', auth_middleware_1.authenticate, (0, auth_middleware_1.authorize)(['ADMIN']), (req, res, next) => { admin_controller_1.AdminController.reviewKyc(req, res).catch(next); });
adminRouter.post('/refunds', auth_middleware_1.authenticate, (0, auth_middleware_1.authorize)(['ADMIN', 'FINANCE']), (req, res, next) => { admin_controller_1.AdminController.refundPayment(req, res).catch(next); });
exports.app.use('/admin', adminRouter);
// Webhooks
const webhook_controller_1 = require("./modules/payment/webhook.controller");
exports.app.post('/webhooks/stripe', (req, res, next) => { webhook_controller_1.WebhookController.handleStripeWebhook(req, res).catch(next); });
exports.app.post('/webhooks/simulate', (req, res, next) => { webhook_controller_1.WebhookController.simulateEvent(req, res).catch(next); });
function cookieLoad() {
    return (req, res, next) => {
        // Placeholder for potentially more complex cookie logic if needed
        next();
    };
}
