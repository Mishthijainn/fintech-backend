"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const axios_1 = __importDefault(require("axios"));
const uuid_1 = require("uuid");
const otplib_1 = require("otplib");
const API_URL = 'http://localhost:3000';
const ADMIN_EMAIL = `admin_${(0, uuid_1.v4)().substring(0, 8)}@fintech.test`; // Unique admin
const USER_EMAIL = `user_${(0, uuid_1.v4)().substring(0, 8)}@fintech.test`; // Unique user
const PASSWORD = 'Password123!';
async function runTest() {
    try {
        console.log('--- STARTING ROBUST FEATURE TEST ---');
        // 1. Register ADMIN
        console.log('\n1. Registering ADMIN...');
        await axios_1.default.post(`${API_URL}/auth/register`, { email: ADMIN_EMAIL, password: PASSWORD, role: 'ADMIN' });
        // Login Admin
        const adminLogin = await axios_1.default.post(`${API_URL}/auth/login`, { email: ADMIN_EMAIL, password: PASSWORD });
        const adminToken = adminLogin.data.accessToken;
        console.log('✅ Admin Registered & Logged In');
        // 2. Register USER
        console.log('\n2. Registering USER...');
        await axios_1.default.post(`${API_URL}/auth/register`, { email: USER_EMAIL, password: PASSWORD });
        // Login User
        const userLogin = await axios_1.default.post(`${API_URL}/auth/login`, { email: USER_EMAIL, password: PASSWORD });
        let userToken = userLogin.data.accessToken;
        console.log('✅ User Registered & Logged In');
        // 3. Setup 2FA for User
        console.log('\n3. Setting up 2FA for User...');
        const setupRes = await axios_1.default.post(`${API_URL}/auth/2fa/setup`, {}, { headers: { Authorization: `Bearer ${userToken}` } });
        const { secret } = setupRes.data;
        const token = otplib_1.authenticator.generate(secret);
        await axios_1.default.post(`${API_URL}/auth/2fa/enable`, { token, secret }, { headers: { Authorization: `Bearer ${userToken}` } });
        console.log('✅ 2FA Enabled');
        // 4. Re-Login with 2FA
        console.log('\n4. Testing 2FA Login Flow...');
        // First attempt (no OTP)
        const loginAttempt1 = await axios_1.default.post(`${API_URL}/auth/login`, { email: USER_EMAIL, password: PASSWORD });
        if (loginAttempt1.data.require2fa) {
            console.log('✅ Server correctly requested 2FA');
        }
        else {
            throw new Error('Server FAILED to request 2FA');
        }
        // Second attempt (with OTP)
        const otp = otplib_1.authenticator.generate(secret);
        const loginAttempt2 = await axios_1.default.post(`${API_URL}/auth/login`, { email: USER_EMAIL, password: PASSWORD, otp });
        if (loginAttempt2.data.accessToken) {
            console.log('✅ 2FA Login Successful');
            userToken = loginAttempt2.data.accessToken; // Update token
        }
        else {
            throw new Error('2FA Login Failed');
        }
        // 5. Submit KYC
        console.log('\n5. Submitting KYC...');
        await axios_1.default.post(`${API_URL}/kyc/submit`, { documentUrl: 'http://s3.bucket/doc.pdf' }, { headers: { Authorization: `Bearer ${userToken}` } });
        console.log('✅ KYC Submitted');
        // 6. Admin Reviews KYC
        console.log('\n6. Admin Approving KYC...');
        const usersRes = await axios_1.default.get(`${API_URL}/admin/users`, { headers: { Authorization: `Bearer ${adminToken}` } });
        const targetUserId = usersRes.data.find((u) => u.email === USER_EMAIL).id;
        await axios_1.default.post(`${API_URL}/admin/kyc/review`, { userId: targetUserId, status: 'VERIFIED', notes: 'Looks good' }, { headers: { Authorization: `Bearer ${adminToken}` } });
        console.log('✅ KYC Verified by Admin');
        // 7. Make Payment
        console.log('\n7. Making Payment...');
        const paymentRes = await axios_1.default.post(`${API_URL}/payments/intents`, { amount: 5000, currency: 'USD' }, {
            headers: { Authorization: `Bearer ${userToken}`, 'Idempotency-Key': (0, uuid_1.v4)() }
        });
        const paymentId = paymentRes.data.id;
        console.log(`✅ Payment Created: ${paymentId}`);
        // Simulate Success Webhook
        await axios_1.default.post(`${API_URL}/webhooks/simulate`, { paymentIntentId: paymentId, status: 'SUCCESS' });
        console.log('✅ Payment Succeeded via Webhook');
        // 8. Admin Refunds Payment
        console.log('\n8. Admin Processing Refund...');
        // Wait for status update (Polling)
        console.log('   Waiting for Payment SUCCESS status...');
        let retries = 10;
        let success = false;
        while (retries > 0) {
            const pollRes = await axios_1.default.get(`${API_URL}/payments/${paymentId}`, { headers: { Authorization: `Bearer ${userToken}` } });
            if (pollRes.data.status === 'SUCCESS') {
                success = true;
                break;
            }
            await new Promise(r => setTimeout(r, 500));
            retries--;
        }
        if (!success)
            throw new Error('Payment stuck in PENDING/CREATED state');
        const refundRes = await axios_1.default.post(`${API_URL}/admin/refunds`, { paymentId, amount: 5000, reason: 'Customer Request' }, { headers: { Authorization: `Bearer ${adminToken}` } });
        console.log(`✅ Refund Processed: ${refundRes.data.refundId}`);
        // 9. Verify Ledger & Audit Logs
        console.log('\n9. Verifying Ledger & Audit Logs...');
        const ledgerRes = await axios_1.default.get(`${API_URL}/admin/ledger`, { headers: { Authorization: `Bearer ${adminToken}` } });
        const auditRes = await axios_1.default.get(`${API_URL}/admin/audit-logs`, { headers: { Authorization: `Bearer ${adminToken}` } });
        if (ledgerRes.data.length > 0)
            console.log(`✅ Ledger Entries Found: ${ledgerRes.data.length}`);
        if (auditRes.data.length > 0)
            console.log(`✅ Audit Logs Found: ${auditRes.data.length}`);
        console.log('\n--- TESTPASSED: All Robust Features Working ---');
    }
    catch (error) {
        console.error('\n❌ TEST FAILED:', error.message);
        if (error.response) {
            console.error('Status:', error.response.status);
            console.error('Data:', JSON.stringify(error.response.data, null, 2));
        }
        process.exit(1);
    }
}
runTest();
