# Robust Fintech Backend Platform

A production-grade, "First Principles" backend for a fintech application, built with **Node.js**, **TypeScript**, **PostgreSQL**, and **Redis**.

## 🚀 Key Features

### 🛡️ Advanced Security & Auth
- **2FA (TOTP)**: Integrated Time-based One-Time Passwords (RFC 6238) using `otplib`.
- **Secure Auth**: Argon2 hashing, JWT access/refresh tokens with rotation and device binding.
- **Secure Logout**: Server-side token revocation to prevent replay attacks.
- **Role-Based Access Control (RBAC)**: Granular permissions for `USER`, `ADMIN`, `FINANCE`.

### ⚖️ Compliance & Safety
- **KYC Workflow**: Document submission and Admin verification flow.
- **Immutable Audit Logs**: Tracking critical actions (Login, Refund, 2FA change) for compliance.
- **Double-Entry Ledger**: Atomic financial transactions ensuring zero-sum correctness.

### 💰 Payment Orchestration
- **Async Processing**: BullMQ workers handle webhook events for reliability.
- **Idempotency**: Prevents double-charging via Redis-backed keys.
- **Refunds & Reversals**: Transactional ledger reversals with Admin approval.

### 📊 Admin Dashboard API
- **User Management**: View user details and KYC status.
- **Ledger Transparency**: Inspect all system transactions.
- **Refund Management**: Process refunds safely.

## Prerequisites

- **Node.js** (v18+)
- **PostgreSQL Database** (Local or Cloud like Neon.tech)
- **Redis Instance** (Local or Cloud like Upstash)
- **Docker** (Optional)

## Quick Start

### Option 1: Docker (Recommended)
Run the full stack (App + Postgres + Redis) with one command:
```bash
docker-compose up --build
```
- **API URL**: `http://localhost:3000`
- **API Documentation**: `http://localhost:3000/api-docs`

### Option 2: Manual Setup

1.  **Install Dependencies**
    ```bash
    npm install
    ```

2.  **Configuration**
    Copy `.env.example` -> `.env` and set `DATABASE_URL` / `REDIS_URL`.

3.  **Run Migrations**
    ```bash
    npm run migrate
    ```

4.  **Start Server**
    ```bash
    npm run dev
    ```

## 🧪 Verification & Demo

We include a robust end-to-end integration test script that simulates a real world usage scenario:
**Scenario**: Admin Registration -> User Registration -> 2FA Setup -> KYC Submission -> KYC Approval -> Payment -> Refund -> Audit Log Check.

Run it to verify the entire system:

```bash
npx ts-node src/scripts/test-robust.ts
```

## API Documentation

Interactive API documentation (Swagger/OpenAPI) is available at `/api-docs` when the server is running.

### Core Endpoints

**Authentication**
- `POST /auth/register`
- `POST /auth/login` (Returns 2FA requirement if enabled)
- `POST /auth/2fa/setup` & `/auth/2fa/enable`

**Payments**
- `POST /payments/intents` (Requires `Idempotency-Key` header)
- `GET /payments/:id`

**KYC**
- `POST /kyc/submit`

**Admin**
- `GET /admin/users`
- `POST /admin/kyc/review`
- `POST /admin/refunds`
- `GET /admin/ledger`
- `GET /admin/audit-logs`

## Deployment

### Docker
1.  Build: `docker build -t fintech-backend .`
2.  Run: `docker run -p 3000:3000 --env-file .env fintech-backend`

### Cloud (Render/Railway)
1.  Connect GitHub repo.
2.  Set `DATABASE_URL` and `REDIS_URL`.
3.  Build Command: `npm install && npm run build`
4.  Start Command: `npm start`
