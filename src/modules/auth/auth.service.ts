import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../../core/config';
import { UserRepository } from '../users/user.repo';
import { Result } from '../../core/result';
import { db } from '../../core/db';
import { logger } from '../../core/logger';
import { authenticator } from 'otplib';
import QRCode from 'qrcode';
import { AuditService } from '../audit/audit.service';

export class AuthService {

    static async hashPassword(password: string): Promise<string> {
        return await argon2.hash(password);
    }

    static async verifyPassword(hash: string, plain: string): Promise<boolean> {
        try {
            return await argon2.verify(hash, plain);
        } catch (err) {
            return false;
        }
    }

    static generateTokens(userId: string, role: string) {
        const accessToken = jwt.sign(
            { userId, role },
            config.jwt.accessSecret,
            { expiresIn: '15m' } // Short lived
        );

        const refreshTokenId = uuidv4();
        const refreshTokenSecret = uuidv4(); // Or crypto.randomBytes
        const refreshToken = `${refreshTokenId}.${refreshTokenSecret}`;

        return { accessToken, refreshToken, refreshTokenId, refreshTokenSecret };
    }

    static async register(email: string, password: string, role: 'USER' | 'ADMIN' | 'FINANCE' = 'USER'): Promise<Result<any>> {
        const existingUser = await UserRepository.findByEmail(email);
        if (existingUser) {
            return Result.fail('User already exists');
        }

        const hashedPassword = await this.hashPassword(password);

        try {
            const user = await UserRepository.create({
                email,
                password_hash: hashedPassword,
                role
            });
            return Result.ok(user);
        } catch (err) {
            logger.error('Registration failed', err);
            return Result.fail('Could not create user');
        }
    }

    static async login(email: string, password: string, deviceInfo: string, ipAddress: string): Promise<Result<{ user: any; accessToken: string; refreshToken: string }>> {
        const user = await UserRepository.findByEmail(email);
        if (!user) {
            return Result.fail('Invalid credentials'); // Generic error
        }

        const isValid = await this.verifyPassword(user.password_hash, password);
        if (!isValid) {
            return Result.fail('Invalid credentials');
        }

        const { accessToken, refreshToken, refreshTokenId, refreshTokenSecret } = this.generateTokens(user.id, user.role);

        // Store refresh token
        const tokenHash = await this.hashPassword(refreshTokenSecret);

        await db.insertInto('refresh_tokens')
            .values({
                id: refreshTokenId, // Explicit ID
                user_id: user.id,
                token_hash: tokenHash,
                device_info: deviceInfo,
                ip_address: ipAddress,
                expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days
            })
            .execute();

        return Result.ok({ user, accessToken, refreshToken });
    }

    static async refresh(fullToken: string, deviceInfo: string, ipAddress: string): Promise<Result<{ accessToken: string; refreshToken: string }>> {
        const [tokenId, tokenSecret] = fullToken.split('.');
        if (!tokenId || !tokenSecret) return Result.fail('Invalid token format');

        const storedToken = await db.selectFrom('refresh_tokens')
            .selectAll()
            .where('id', '=', tokenId)
            .executeTakeFirst();

        if (!storedToken) {
            // Token not found - could be reused and deleted already?
            // If we want reuse detection, we should have kept it but marked as revoked/replaced.
            return Result.fail('Invalid token');
        }

        if (storedToken.is_revoked) {
            // REUSE DETECTED!
            // Invalidate ALL tokens for this user family (optional) or just warn.
            // For strict security: trigger security alert.
            logger.warn(`Security: Reuse of revoked token ${tokenId} for user ${storedToken.user_id}`);

            await db.updateTable('refresh_tokens')
                .set({ is_revoked: true })
                .where('user_id', '=', storedToken.user_id)
                .execute();

            return Result.fail('Token reused - Security Alert');
        }

        const isValid = await this.verifyPassword(storedToken.token_hash, tokenSecret);
        if (!isValid) return Result.fail('Invalid token');

        // Rotation:
        // 1. Revoke old token
        // 2. Issue new token
        // 3. Link them (replaced_by)

        const user = await UserRepository.findById(storedToken.user_id);
        if (!user) return Result.fail('User not found');

        const newTokens = this.generateTokens(user.id, user.role);
        const newTokenHash = await this.hashPassword(newTokens.refreshTokenSecret);

        // Transactional rotation
        await db.transaction().execute(async (trx) => {
            await trx.updateTable('refresh_tokens')
                .set({
                    is_revoked: true,
                    replaced_by: newTokens.refreshTokenId
                })
                .where('id', '=', tokenId)
                .execute();

            await trx.insertInto('refresh_tokens')
                .values({
                    id: newTokens.refreshTokenId,
                    user_id: user.id,
                    token_hash: newTokenHash,
                    device_info: deviceInfo,
                    ip_address: ipAddress,
                    expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
                })
                .execute();
        });

        return Result.ok({ accessToken: newTokens.accessToken, refreshToken: newTokens.refreshToken });
    }

    // --- 2FA Logic ---

    // 1. Generate Secret & QR
    static async setup2FA(userId: string) {
        const secret = authenticator.generateSecret();
        const user = await UserRepository.findById(userId);
        if (!user) return Result.fail('User not found');

        const otpauth = authenticator.keyuri(user.email, 'FintechApp', secret);
        const qrCodeUrl = await QRCode.toDataURL(otpauth);

        return Result.ok({ secret, qrCodeUrl });
    }

    // 2. Enable 2FA (Verify first token)
    static async enable2FA(userId: string, token: string, secret: string) {
        const isValid = authenticator.verify({ token, secret });
        if (!isValid) return Result.fail('Invalid TOTP token');

        // Save secret to DB (In real app, encrypt this!)
        await db.updateTable('users')
            .set({
                is_2fa_enabled: true,
                two_factor_secret: secret,
                updated_at: new Date()
            })
            .where('id', '=', userId)
            .execute();

        await AuditService.logAction(userId, 'ENABLE_2FA', 'users', userId);
        return Result.ok('2FA Enabled');
    }

    // 3. Verify during Login
    static async verify2FA(userId: string, token: string) {
        const user = await UserRepository.findById(userId);
        if (!user || !user.is_2fa_enabled || !user.two_factor_secret) return Result.fail('2FA not enabled or user not found');

        const isValid = authenticator.verify({ token, secret: user.two_factor_secret });
        if (!isValid) return Result.fail('Invalid Code');

        return Result.ok(true);
    }

    // 4. Logout / Revoke
    static async revoke(fullToken: string) {
        if (!fullToken) return Result.ok(); // Already "gone"

        const [tokenId] = fullToken.split('.');
        if (!tokenId) return Result.fail('Invalid token format');

        await db.updateTable('refresh_tokens')
            .set({ is_revoked: true })
            .where('id', '=', tokenId)
            .execute();

        return Result.ok();
    }
}
