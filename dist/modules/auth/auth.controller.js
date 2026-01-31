"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthController = void 0;
const zod_1 = require("zod");
const auth_service_1 = require("./auth.service");
const registerSchema = zod_1.z.object({
    email: zod_1.z.string().email(),
    password: zod_1.z.string().min(8).regex(/[A-Z]/, "Must contain uppercase").regex(/[0-9]/, "Must contain number"),
    role: zod_1.z.enum(['ADMIN', 'USER', 'FINANCE']).optional()
});
const loginSchema = zod_1.z.object({
    email: zod_1.z.string().email(),
    password: zod_1.z.string()
});
class AuthController {
    /**
     * @openapi
     * /auth/register:
     *   post:
     *     tags: [Auth]
     *     summary: Register a new user
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required: [email, password]
     *             properties:
     *               email:
     *                 type: string
     *               password:
     *                 type: string
     *     responses:
     *       201:
     *         description: User created
     */
    static async register(req, res) {
        const result = registerSchema.safeParse(req.body);
        if (!result.success) {
            return res.status(400).json({ error: result.error.flatten() });
        }
        const { email, password, role } = result.data;
        const serviceResult = await auth_service_1.AuthService.register(email, password, role);
        if (serviceResult.isFailure) {
            return res.status(400).json({ error: serviceResult.error });
        }
        return res.status(201).json({ message: 'User created' });
    }
    /**
     * @openapi
     * /auth/login:
     *   post:
     *     tags: [Auth]
     *     summary: Login and get tokens
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required: [email, password]
     *             properties:
     *               email:
     *                 type: string
     *               password:
     *                 type: string
     *     responses:
     *       200:
     *         description: Login successful
     */
    static async login(req, res) {
        // Updated schema to include optional otp
        const loginSchema = zod_1.z.object({
            email: zod_1.z.string().email(),
            password: zod_1.z.string(),
            otp: zod_1.z.string().optional()
        });
        const result = loginSchema.safeParse(req.body);
        if (!result.success) {
            return res.status(400).json({ error: result.error.flatten() });
        }
        const ip = req.ip || 'unknown';
        const device = req.headers['user-agent'] || 'unknown';
        // 1. Basic Auth (Email/Pass)
        const serviceResult = await auth_service_1.AuthService.login(result.data.email, result.data.password, device, ip);
        if (serviceResult.isFailure) {
            return res.status(401).json({ error: serviceResult.error });
        }
        const { user, accessToken, refreshToken } = serviceResult.getValue();
        // 2. Check 2FA
        if (user.is_2fa_enabled) {
            if (!result.data.otp) {
                // Return generic 2FA required response (Client should prompt for OTP)
                // We do NOT return the tokens yet.
                return res.status(200).json({
                    require2fa: true,
                    message: '2FA Code required'
                }); // 200 OK so client knows credentials were correct
            }
            const otpValid = await auth_service_1.AuthService.verify2FA(user.id, result.data.otp);
            if (otpValid.isFailure) {
                return res.status(401).json({ error: 'Invalid 2FA Code' });
            }
        }
        // 3. Issue Tokens (Set Cookie)
        res.cookie('refreshToken', refreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 7 * 24 * 60 * 60 * 1000
        });
        return res.json({
            accessToken,
            user: { id: user.id, email: user.email, role: user.role, is_2fa_enabled: user.is_2fa_enabled }
        });
    }
    // --- 2FA Endpoints ---
    static async setup2FA(req, res) {
        const userId = req.user.userId;
        const result = await auth_service_1.AuthService.setup2FA(userId);
        if (result.isFailure)
            return res.status(400).json({ error: result.error });
        return res.json(result.getValue());
    }
    static async enable2FA(req, res) {
        const userId = req.user.userId;
        const { token, secret } = req.body;
        const result = await auth_service_1.AuthService.enable2FA(userId, token, secret);
        if (result.isFailure)
            return res.status(400).json({ error: result.error });
        return res.json({ message: '2FA Enabled' });
    }
    static async refresh(req, res) {
        const refreshToken = req.cookies.refreshToken;
        if (!refreshToken)
            return res.status(401).json({ error: 'No refresh token' });
        const ip = req.ip || 'unknown';
        const device = req.headers['user-agent'] || 'unknown';
        const result = await auth_service_1.AuthService.refresh(refreshToken, device, ip);
        if (result.isFailure) {
            res.clearCookie('refreshToken');
            return res.status(401).json({ error: result.error });
        }
        const tokens = result.getValue();
        res.cookie('refreshToken', tokens.refreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 7 * 24 * 60 * 60 * 1000
        });
        return res.json({ accessToken: tokens.accessToken });
    }
    static async logout(req, res) {
        const refreshToken = req.cookies.refreshToken;
        if (refreshToken) {
            await auth_service_1.AuthService.revoke(refreshToken);
        }
        res.clearCookie('refreshToken', {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict'
        });
        return res.json({ message: 'Logged out successfully' });
    }
}
exports.AuthController = AuthController;
