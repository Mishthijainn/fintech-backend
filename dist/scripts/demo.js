"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const axios_1 = __importDefault(require("axios"));
const uuid_1 = require("uuid");
const API_URL = 'http://localhost:3000';
const EMAIL = `demo_user_${(0, uuid_1.v4)().substring(0, 8)}@example.com`;
const PASSWORD = 'SecretPassword123!';
async function runDemo() {
    console.log('🚀 Starting Fintech Backend Demo...\n');
    try {
        // 1. Health Check
        console.log('1️⃣  Checking API Health...');
        const health = await axios_1.default.get(`${API_URL}/health`);
        console.log('   ✅ API is Online:', health.data, '\n');
        // 2. Register
        console.log(`2️⃣  Registering User (${EMAIL})...`);
        const register = await axios_1.default.post(`${API_URL}/auth/register`, {
            email: EMAIL,
            password: PASSWORD
        });
        console.log('   ✅ User Registered:', register.data.message, '\n');
        // 3. Login
        console.log('3️⃣  Logging In...');
        const login = await axios_1.default.post(`${API_URL}/auth/login`, {
            email: EMAIL,
            password: PASSWORD
        });
        const { accessToken } = login.data;
        console.log('   ✅ Login Successful!');
        console.log('   🔑 Access Token Received\n');
        // 4. Create Payment Intent
        console.log('4️⃣  Creating Payment Intent ($50.00)...');
        const payment = await axios_1.default.post(`${API_URL}/payments/intents`, {
            amount: 5000,
            currency: 'USD'
        }, {
            headers: {
                Authorization: `Bearer ${accessToken}`,
                'Idempotency-Key': (0, uuid_1.v4)()
            }
        });
        console.log('   ✅ Payment Intent Created!');
        console.log('   💰 ID:', payment.data.id);
        console.log('   💳 Gateway Ref:', payment.data.gateway_reference_id);
        console.log('   🔄 Status:', payment.data.status, '\n');
        console.log('✨ Demo Complete! The backend is fully functional.');
    }
    catch (error) {
        console.error('❌ Demo Failed:', error.response?.data || error.message);
    }
}
runDemo();
