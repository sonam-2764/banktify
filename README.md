# Banktify — Double-Entry Ledger Banking Platform

Banktify is a full-stack digital banking application engineered around **double-entry bookkeeping**, **atomic MongoDB transactions**, and **idempotent API design**. Instead of mutating a mutable `balance` field on an account document, every account's balance is derived in real time from an **append-only, immutable ledger**, guaranteeing auditability and consistency under concurrent requests.

For a deep dive into the request lifecycle, middleware chain, and database transaction flow, see [architecture.md](./architecture.md).

---

## Core Technologies & Interview Highlights

### Backend (`server/`)
- **Node.js & Express 5:** Stateless REST API structured with clean MVC separation (`routes`, `controllers`, `middleware`, `models`, `services`), ready for both local/Render (`server.js`) and serverless Vercel (`api/index.js`).
- **MongoDB & Mongoose (ACID Transactions):** Multi-document `mongoose.startSession()` transactions ensure that creating a `PENDING` transaction, writing paired `DEBIT` / `CREDIT` ledger entries, and marking the transaction `COMPLETED` happen atomically—or roll back cleanly on failure.
- **Immutable Double-Entry Ledger:** Mongoose `pre` hooks block updates and deletes on `ledger` documents (`findOneAndUpdate`, `deleteOne`, etc.), while `accountSchema.methods.getBalance()` calculates live balances via MongoDB aggregation (`$match` → `$group` → `$project`).
- **Idempotency Keys:** Every transfer requires a client-generated UUID `idempotencyKey` (unique-indexed in MongoDB) so network retries never double-charge an account.
- **JWT Auth + Token Blacklist:** Stateless JWT authentication (`cookie` + `Bearer` token support) paired with a MongoDB `tokenBlackList` collection with a 3-day TTL index for immediate logout invalidation, plus `bcrypt` password hashing and role-gated `systemUserMiddleware`.
- **Nodemailer (Gmail OAuth2 / App Password + Ethereal Fallback):** Sends registration, sign-in, and transaction notifications with automatic fallback to Ethereal test mail when Gmail OAuth tokens are expired or absent.
- **CORS (`cors`):** Configured via `CLIENT_URL` with `credentials: true` for cross-origin frontend deployments.

### Frontend (`client/`)
- **Vite + Vanilla ES Modules:** Fast, lightweight client with zero framework bloat and environment-driven API configuration (`VITE_API_URL`).
- **Axios:** Centralized HTTP client (`client/src/js/api.js`) with `withCredentials: true`, automatic `Authorization: Bearer <token>` injection, and normalized error handling.
- **Formal Banking UI:** Warm alabaster and pastel palette designed for clear portfolio summaries, one-click Account ID copying, and live idempotency key replay testing.

---

## Project Structure

```text
banktify/
├── client/                  # Frontend (Vite + Axios) — deployable to Vercel
│   ├── src/
│   │   ├── css/styles.css
│   │   └── js/
│   │       ├── api.js
│   │       └── app.js
│   ├── index.html
│   ├── vite.config.js
│   ├── vercel.json
│   ├── .env.example
│   └── package.json
├── server/                  # Backend (Express + Mongoose) — deployable to Vercel or Render
│   ├── api/index.js         # Vercel serverless entrypoint
│   ├── src/
│   │   ├── app.js
│   │   ├── config/db.js
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   └── services/
│   ├── server.js            # Local & Render entrypoint
│   ├── vercel.json
│   ├── .env.example
│   └── package.json
├── architecture.md          # End-to-end request lifecycle & system design
├── .gitignore
└── README.md
```

---

## Local Setup

### 1. Start the Backend (`server/`)
```bash
cd server
npm install
cp .env.example .env   # Fill in MONGO_URI, JWT_SECRET, and optional email credentials
npm run dev            # Starts Express on http://localhost:3000
```

### 2. Start the Frontend (`client/`)
```bash
cd client
npm install
cp .env.example .env   # Default VITE_API_URL=http://localhost:3000
npm run dev            # Starts Vite on http://localhost:5173
```

---

## Deployment Guide

### Deploying Both `client/` and `server/` on Vercel
Create **two separate Vercel projects** connected to this repository:

1. **Backend Project (`server`)**
   - **Root Directory:** `server`
   - **Environment Variables:** `MONGO_URI`, `JWT_SECRET`, `NODE_ENV=production`, `CLIENT_URL=https://<your-client-domain>.vercel.app` (plus optional `EMAIL_USER`, `EMAIL_PASS` / OAuth2 vars).
   - `server/vercel.json` routes all requests to `server/api/index.js`.
2. **Frontend Project (`client`)**
   - **Root Directory:** `client`
   - **Framework Preset:** `Vite` (`npm run build`, output `dist`)
   - **Environment Variables:** `VITE_API_URL=https://<your-server-domain>.vercel.app`

### Alternative: Deploying Backend on Render
- **Root Directory:** `server`
- **Build Command:** `npm install`
- **Start Command:** `npm start`
- Add the same environment variables (`MONGO_URI`, `JWT_SECRET`, `CLIENT_URL`, `NODE_ENV=production`).

---

## API Overview

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register user, hash password, issue JWT |
| `POST` | `/api/auth/login` | Public | Verify credentials, issue JWT |
| `POST` | `/api/auth/logout` | Public/Auth | Clear cookie & blacklist token |
| `POST` | `/api/accounts` | User | Open a new `ACTIVE` INR account |
| `GET` | `/api/accounts` | User | List authenticated user's accounts |
| `GET` | `/api/accounts/balance/:accountId` | User | Derive live balance from ledger |
| `POST` | `/api/transactions` | User | Execute atomic transfer with idempotency |
| `POST` | `/api/transactions/system/initial-funds` | System User | Mint initial funds to a target account |

---

## Author & Links

- **Name:** Sonam Kumari
- **GitHub:** [https://github.com/sonam-2764/banktify](https://github.com/sonam-2764/banktify)
- **Email:** [aspritualgirl@gmail.com](mailto:aspritualgirl@gmail.com)
- **LinkedIn:** [https://www.linkedin.com/in/your-linkedin-username](https://www.linkedin.com/in/your-linkedin-username)
