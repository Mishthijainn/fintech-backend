"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthService = void 0;
const argon2_1 = __importDefault(require("argon2"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const uuid_1 = require("uuid");
const config_1 = require("../../core/config");
const user_repo_1 = require("../users/user.repo");
const result_1 = require("../../core/result");
const db_1 = require("../../core/db");
const logger_1 = require("../../core/logger");
const otplib_1 = require("otplib");
const qrcode_1 = __importDefault(require("qrcode"));
const audit_service_1 = require("../audit/audit.service");
class AuthService {
    static async hashPassword(password) {
        return await argon2_1.default.hash(password);
    }
    static async verifyPassword(hash, plain) {
        try {
            return await argon2_1.default.verify(hash, plain);
        }
        catch (err) {
            return false;
        }
    }
    static generateTokens(userId, role) {
        const accessToken = jsonwebtoken_1.default.sign({ userId, role }, config_1.config.jwt.accessSecret, { expiresIn: '15m' } // Short lived
        );
        const refreshTokenId = (0, uuid_1.v4)();
        const refreshTokenSecret = (0, uuid_1.v4)(); // Or crypto.randomBytes
        const refreshToken = `${refreshTokenId}.${refreshTokenSecret}`;
        return { accessToken, refreshToken, refreshTokenId, refreshTokenSecret };
    }
    static async register(email, password, role = 'USER') {
        const existingUser = await user_repo_1.UserRepository.findByEmail(email);
        if (existingUser) {
            return result_1.Result.fail('User already exists');
        }
        const hashedPassword = await this.hashPassword(password);
        try {
            const user = await user_repo_1.UserRepository.create({
                email,
                password_hash: hashedPassword,
                role
            });
            return result_1.Result.ok(user);
        }
        catch (err) {
            logger_1.logger.error('Registration failed', err);
            return result_1.Result.fail('Could not create user');
        }
    }
    static async login(email, password, deviceInfo, ipAddress) {
        const user = await user_repo_1.UserRepository.findByEmail(email);
        if (!user) {
            return result_1.Result.fail('Invalid credentials'); // Generic error
        }
        const isValid = await this.verifyPassword(user.password_hash, password);
        if (!isValid) {
            return result_1.Result.fail('Invalid credentials');
        }
        const { accessToken, refreshToken, refreshTokenId, refreshTokenSecret } = this.generateTokens(user.id, user.role);
        // Store refresh token
        const tokenHash = await this.hashPassword(refreshTokenSecret);
        await db_1.db.insertInto('refresh_tokens')
            .values({
            id: refreshTokenId, // Explicit ID
            user_id: user.id,
            token_hash: tokenHash,
            device_info: deviceInfo,
            ip_address: ipAddress,
            expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days
        })
            .execute();
        return result_1.Result.ok({ user, accessToken, refreshToken });
    }
    static async refresh(fullToken, deviceInfo, ipAddress) {
        const [tokenId, tokenSecret] = fullToken.split('.');
        if (!tokenId || !tokenSecret)
            return result_1.Result.fail('Invalid token format');
        const storedToken = await db_1.db.selectFrom('refresh_tokens')
            .selectAll()
            .where('id', '=', tokenId)
            .executeTakeFirst();
        if (!storedToken) {
            // Token not found - could be reused and deleted already?
            // If we want reuse detection, we should have kept it but marked as revoked/replaced.
            return result_1.Result.fail('Invalid token');
        }
        if (storedToken.is_revoked) {
            // REUSE DETECTED!
            // Invalidate ALL tokens for this user family (optional) or just warn.
            // For strict security: trigger security alert.
            logger_1.logger.warn(`Security: Reuse of revoked token ${tokenId} for user ${storedToken.user_id}`);
            await db_1.db.updateTable('refresh_tokens')
                .set({ is_revoked: true })
                .where('user_id', '=', storedToken.user_id)
                .execute();
            return result_1.Result.fail('Token reused - Security Alert');
        }
        const isValid = await this.verifyPassword(storedToken.token_hash, tokenSecret);
        if (!isValid)
            return result_1.Result.fail('Invalid token');
        // Rotation:
        // 1. Revoke old token
        // 2. Issue new token
        // 3. Link them (replaced_by)
        const user = await user_repo_1.UserRepository.findById(storedToken.user_id);
        if (!user)
            return result_1.Result.fail('User not found');
        const newTokens = this.generateTokens(user.id, user.role);
        const newTokenHash = await this.hashPassword(newTokens.refreshTokenSecret);
        // Transactional rotation
        await db_1.db.transaction().execute(async (trx) => {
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
        return result_1.Result.ok({ accessToken: newTokens.accessToken, refreshToken: newTokens.refreshToken });
    }
    // --- 2FA Logic ---
    // 1. Generate Secret & QR
    static async setup2FA(userId) {
        const secret = otplib_1.authenticator.generateSecret();
        const user = await user_repo_1.UserRepository.findById(userId);
        if (!user)
            return result_1.Result.fail('User not found');
        const otpauth = otplib_1.authenticator.keyuri(user.email, 'FintechApp', secret);
        const qrCodeUrl = await qrcode_1.default.toDataURL(otpauth);
        return result_1.Result.ok({ secret, qrCodeUrl });
    }
    // 2. Enable 2FA (Verify first token)
    static async enable2FA(userId, token, secret) {
        const isValid = otplib_1.authenticator.verify({ token, secret });
        if (!isValid)
            return result_1.Result.fail('Invalid TOTP token');
        // Save secret to DB (In real app, encrypt this!)
        await db_1.db.updateTable('users')
            .set({
            is_2fa_enabled: true,
            two_factor_secret: secret,
            updated_at: new Date()
        })
            .where('id', '=', userId)
            .execute();
        await audit_service_1.AuditService.logAction(userId, 'ENABLE_2FA', 'users', userId);
        return result_1.Result.ok('2FA Enabled');
    }
    // 3. Verify during Login
    static async verify2FA(userId, token) {
        const user = await user_repo_1.UserRepository.findById(userId);
        if (!user || !user.is_2fa_enabled || !user.two_factor_secret)
            return result_1.Result.fail('2FA not enabled or user not found');
        const isValid = otplib_1.authenticator.verify({ token, secret: user.two_factor_secret });
        if (!isValid)
            return result_1.Result.fail('Invalid Code');
        return result_1.Result.ok(true);
    }
    // 4. Logout / Revoke
    static async revoke(fullToken) {
        if (!fullToken)
            return result_1.Result.ok(); // Already "gone"
        const [tokenId] = fullToken.split('.');
        if (!tokenId)
            return result_1.Result.fail('Invalid token format');
        await db_1.db.updateTable('refresh_tokens')
            .set({ is_revoked: true })
            .where('id', '=', tokenId)
            .execute();
        return result_1.Result.ok();
    }
}
exports.AuthService = AuthService;
