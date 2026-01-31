import { Request, Response } from 'express';
import { z } from 'zod';
import { AuthService } from './auth.service';
import { logger } from '../../core/logger';

const registerSchema = z.object({
    email: z.string().email(),
    password: z.string().min(8).regex(/[A-Z]/, "Must contain uppercase").regex(/[0-9]/, "Must contain number"),
    role: z.enum(['ADMIN', 'USER', 'FINANCE']).optional()
});

const loginSchema = z.object({
    email: z.string().email(),
    password: z.string()
});

export class AuthController {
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
    static async register(req: Request, res: Response) {
        const result = registerSchema.safeParse(req.body);
        if (!result.success) {
            return res.status(400).json({ error: result.error.flatten() });
        }

        const { email, password, role } = result.data;
        const serviceResult = await AuthService.register(email, password, role);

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
    static async login(req: Request, res: Response) {
        // Updated schema to include optional otp
        const loginSchema = z.object({
            email: z.string().email(),
            password: z.string(),
            otp: z.string().optional()
        });

        const result = loginSchema.safeParse(req.body);
        if (!result.success) {
            return res.status(400).json({ error: result.error.flatten() });
        }

        const ip = req.ip || 'unknown';
        const device = req.headers['user-agent'] || 'unknown';

        // 1. Basic Auth (Email/Pass)
        const serviceResult = await AuthService.login(result.data.email, result.data.password, device, ip);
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

            const otpValid = await AuthService.verify2FA(user.id, result.data.otp);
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

    static async setup2FA(req: Request, res: Response) {
        const userId = (req as any).user.userId;
        const result = await AuthService.setup2FA(userId);
        if (result.isFailure) return res.status(400).json({ error: result.error });
        return res.json(result.getValue());
    }

    static async enable2FA(req: Request, res: Response) {
        const userId = (req as any).user.userId;
        const { token, secret } = req.body;
        const result = await AuthService.enable2FA(userId, token, secret);
        if (result.isFailure) return res.status(400).json({ error: result.error });
        return res.json({ message: '2FA Enabled' });
    }

    static async refresh(req: Request, res: Response) {
        const refreshToken = req.cookies.refreshToken;
        if (!refreshToken) return res.status(401).json({ error: 'No refresh token' });

        const ip = req.ip || 'unknown';
        const device = req.headers['user-agent'] || 'unknown';

        const result = await AuthService.refresh(refreshToken, device, ip);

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

    static async logout(req: Request, res: Response) {
        const refreshToken = req.cookies.refreshToken;
        if (refreshToken) {
            await AuthService.revoke(refreshToken);
        }

        res.clearCookie('refreshToken', {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict'
        });

        return res.json({ message: 'Logged out successfully' });
    }
}
