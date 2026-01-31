import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import { config } from './core/config';

export const app = express();

app.use(helmet());
app.use(cors({
    origin: config.env === 'development' ? '*' : 'https://your-frontend-domain.com',
    credentials: true,
}));
app.use(express.json());
app.use(cookieLoad());
app.use(cookieParser());
app.use(morgan(config.env === 'development' ? 'dev' : 'combined'));

// Swagger Docs
import swaggerUi from 'swagger-ui-express';
import { swaggerSpec } from './core/swagger';
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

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
app.get('/', (req, res) => {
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
app.get('/health', (req, res) => {
    res.status(200).json({ status: 'ok', uptime: process.uptime() });
});

// --- Routes ---
import { AuthController } from './modules/auth/auth.controller';
import { KycController } from './modules/kyc/kyc.controller';
import { AdminController } from './modules/admin/admin.controller';
import { authenticate, authorize } from './modules/auth/auth.middleware';
import { PaymentController } from './modules/payment/payment.controller';
import { idempotency } from './shared/idempotency.middleware';

// Auth Router
const authRouter = express.Router();
authRouter.post('/register', (req, res, next) => { AuthController.register(req, res).catch(next) });
authRouter.post('/login', (req, res, next) => { AuthController.login(req, res).catch(next) });
authRouter.post('/refresh', (req, res, next) => { AuthController.refresh(req, res).catch(next) });
authRouter.post('/logout', (req, res, next) => { AuthController.logout(req, res).catch(next) });
authRouter.post('/2fa/setup', authenticate, (req, res, next) => { AuthController.setup2FA(req, res).catch(next) }); // Protected
authRouter.post('/2fa/enable', authenticate, (req, res, next) => { AuthController.enable2FA(req, res).catch(next) }); // Protected
app.use('/auth', authRouter);

// Payment Router
const paymentRouter = express.Router();
paymentRouter.post('/intents', authenticate, idempotency, (req, res, next) => { PaymentController.createIntent(req, res).catch(next) });
paymentRouter.get('/:id', authenticate, (req, res, next) => { PaymentController.getPayment(req, res).catch(next) });
app.use('/payments', paymentRouter);

// KYC Router
const kycRouter = express.Router();
kycRouter.post('/submit', authenticate, (req, res, next) => { KycController.submit(req, res).catch(next) });
app.use('/kyc', kycRouter);

// Admin Router
const adminRouter = express.Router();
adminRouter.get('/users', authenticate, authorize(['ADMIN', 'FINANCE']), (req, res, next) => { AdminController.getUsers(req, res).catch(next) });
adminRouter.get('/ledger', authenticate, authorize(['ADMIN', 'FINANCE']), (req, res, next) => { AdminController.getLedger(req, res).catch(next) });
adminRouter.get('/audit-logs', authenticate, authorize(['ADMIN']), (req, res, next) => { AdminController.getAuditLogs(req, res).catch(next) });
adminRouter.post('/kyc/review', authenticate, authorize(['ADMIN']), (req, res, next) => { AdminController.reviewKyc(req, res).catch(next) });
adminRouter.post('/refunds', authenticate, authorize(['ADMIN', 'FINANCE']), (req, res, next) => { AdminController.refundPayment(req, res).catch(next) });
app.use('/admin', adminRouter);

// Webhooks
import { WebhookController } from './modules/payment/webhook.controller';
app.post('/webhooks/stripe', (req, res, next) => { WebhookController.handleStripeWebhook(req, res).catch(next) });
app.post('/webhooks/simulate', (req, res, next) => { WebhookController.simulateEvent(req, res).catch(next) });

function cookieLoad() {
    return (req: any, res: any, next: any) => {
        // Placeholder for potentially more complex cookie logic if needed
        next();
    }
}
