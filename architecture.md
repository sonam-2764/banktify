# Banktify — System Architecture & Request Lifecycle

This document explains how **Banktify** is structured end to end and traces every step of what happens when a client sends a request through the system.

---

## 1. High-Level System Overview

Banktify separates the presentation layer (`client/`) from the stateless REST API (`server/`):

```mermaid
flowchart LR
    Browser["Client Browser (Vite + Axios)"] -->|"HTTPS / JSON + Cookie & Bearer JWT"| CORS["CORS & Body Middleware"]
    CORS --> DBGuard["Cached MongoDB Connector (connectDB)"]
    DBGuard --> Router["Express Routers (/auth, /accounts, /transactions)"]
    Router --> Auth["Auth / System Middleware + Token Blacklist"]
    Auth --> Controller["Controllers (Business Logic & ACID Sessions)"]
    Controller --> Mongo["MongoDB Atlas (Users, Accounts, Transactions, Ledger, Blacklist)"]
    Controller --> Mail["Email Service (Gmail SMTP / Ethereal Fallback)"]
```

### Deployment Entrypoints
- **Vercel Serverless (`server/api/index.js`):** Exports the Express `app` directly without calling `app.listen()`. A middleware on `/api` awaits the cached `connectDB()` promise before invoking any route handler.
- **Local / Render (`server/server.js`):** Awaits `connectDB()` once at boot and binds HTTP listening on `process.env.PORT || 3000`.
- **Frontend (`client/`):** Built with Vite into static assets (`dist/`) and configured via `VITE_API_URL` so Axios knows where to send API requests.

---

## 2. General Request Entry Pipeline

Whenever the browser invokes an API helper in `client/src/js/api.js`:

1. **Axios Client (`client/src/js/api.js`):**
   - Prepends `VITE_API_URL` (e.g., `http://localhost:3000` locally or the deployed backend URL on Vercel/Render).
   - Sets `withCredentials: true` so the browser sends the `token` cookie when allowed.
   - Runs a request interceptor that reads `banktify_session` from `localStorage` and attaches `Authorization: Bearer <token>`.
2. **CORS Check (`server/src/app.js`):**
   - Validates the incoming `Origin` header against `process.env.CLIENT_URL` and local dev origins (`http://localhost:5173`, `http://localhost:3000`), allowing credentials.
3. **Body & Cookie Parsing (`server/src/app.js`):**
   - `express.json()` parses JSON payloads into `req.body`.
   - `cookieParser()` populates `req.cookies`.
4. **Lazy Database Connection (`server/src/app.js` + `server/src/config/db.js`):**
   - All `/api/*` requests pass through `await connectDB()`.
   - If Mongoose is already connected (`readyState === 1`), it returns immediately; otherwise it awaits the shared `connectionPromise` so concurrent cold-start requests share one connection.
5. **Route Dispatch:**
   - `/api/auth` → `auth.routes.js`
   - `/api/accounts` → `account.routes.js`
   - `/api/transactions` → `transaction.routes.js`

---

## 3. Authentication & Token Blacklist Flow

### Registration (`POST /api/auth/register`) & Login (`POST /api/auth/login`)
1. `userRegisterController` checks if `email` already exists (`422` if duplicate).
2. `userModel.create()` triggers the Mongoose `pre("save")` hook (`server/src/models/user.model.js`), hashing `password` with `bcrypt` (`10` salt rounds).
3. On login, `userModel.findOne({ email }).select("+password")` fetches the hidden password hash and validates it via `user.comparePassword()`.
4. `jwt.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: "3d" })` generates a 3-day token.
5. The server sets the `token` cookie (`httpOnly: true`, `sameSite: "none"` and `secure: true` in production) and returns `{ user, token }` in JSON.
6. An asynchronous registration/sign-in email is dispatched via `email.service.js`.

### Protected Route Verification (`authMiddleware` & `systemUserMiddleware`)
1. Extracts `token` from `req.cookies.token` or `req.headers.authorization?.split(" ")[1]` (`401` if missing).
2. Queries `tokenBlackListModel.findOne({ token })` — if the token was logged out, immediately rejects with `401`.
3. Verifies signature and expiry via `jwt.verify(token, process.env.JWT_SECRET)`.
4. Loads the user from MongoDB and attaches `req.user`.
5. `systemUserMiddleware` additionally selects `+systemUser` and enforces `user.systemUser === true` (`403 Forbidden` otherwise).

### Logout (`POST /api/auth/logout`)
1. Calls `res.clearCookie("token", clearOptions)`.
2. Upserts the JWT into `tokenBlackList` (`tokenBlackListModel.updateOne`), which automatically expires and deletes itself after 3 days via a MongoDB TTL index (`expireAfterSeconds: 259200`).

---

## 4. Account & Live Balance Flow

- **Create Account (`POST /api/accounts`):** Authenticated via `authMiddleware`; creates an account document linked to `req.user._id` with default `status: "ACTIVE"` and `currency: "INR"`.
- **List Accounts (`GET /api/accounts`):** Returns all account documents belonging to `req.user._id`.
- **Get Balance (`GET /api/accounts/balance/:accountId`):**
  1. Verifies ownership (`_id: accountId, user: req.user._id`) → `404` if not found.
  2. Calls `account.getBalance()`, which runs a MongoDB aggregation pipeline on `ledger`:
     - `$match`: Filters entries for `{ account: this._id }`.
     - `$group`: Sums `DEBIT` amounts into `totalDebit` and `CREDIT` amounts into `totalCredit` using `$cond` + `$eq`.
     - `$project`: Computes `balance = totalCredit - totalDebit` (returns `0` if no ledger entries exist).

---

## 5. End-to-End 10-Step Atomic Transfer Flow (`POST /api/transactions`)

```mermaid
sequenceDiagram
    participant C as Client (Axios)
    participant M as authMiddleware
    participant T as transactionController
    participant DB as MongoDB Session
    participant E as emailService

    C->>M: POST /api/transactions {fromAccount, toAccount, amount, idempotencyKey}
    M->>M: Check Blacklist & Verify JWT
    M->>T: Forward with req.user
    T->>DB: Validate accounts exist & check idempotencyKey
    alt Existing Transaction Found
        T-->>C: Return cached status (200 COMPLETED/PENDING or 500 FAILED/REVERSED)
    else New Idempotency Key
        T->>DB: Check both accounts ACTIVE & derive sender balance
        alt Balance < Amount
            T-->>C: 400 Insufficient balance
        else Sufficient Balance
            T->>DB: startSession() + startTransaction()
            T->>DB: Create Transaction (PENDING)
            T->>DB: Create DEBIT Ledger Entry (fromAccount)
            T->>DB: Create CREDIT Ledger Entry (toAccount)
            T->>DB: Update Transaction -> COMPLETED + commitTransaction()
            T->>E: Send transaction confirmation email
            T-->>C: 201 Created { message, transaction }
        end
    end
```

### Step-by-Step Breakdown
1. **Payload Validation:** Ensures `fromAccount`, `toAccount`, `amount`, and `idempotencyKey` are present (`400` otherwise).
2. **Account Lookup:** Verifies both `fromUserAccount` and `toUserAccount` exist in MongoDB.
3. **Idempotency Check:** Queries `transaction` by `idempotencyKey`:
   - `COMPLETED` → returns `200` with the existing transaction (no duplicate debit).
   - `PENDING` → returns `200` `"Transaction is still processing"`.
   - `FAILED` / `REVERSED` → returns `500` prompting retry with a new key.
4. **Account Status Check:** Rejects (`400`) if either account is not `ACTIVE` (`FROZEN` or `CLOSED`).
5. **Balance Derivation:** Calls `fromUserAccount.getBalance()` from the immutable `ledger` collection and rejects (`400`) if `balance < amount`.
6. **Atomic MongoDB Session (`executeLedgerTransfer`):**
   - Starts a `mongoose.startSession()` + `session.startTransaction()`.
   - Inserts `transaction` (`status: "PENDING"`).
   - Inserts `DEBIT` ledger entry for `fromAccount` and `CREDIT` ledger entry for `toAccount`.
   - Updates `transaction.status = "COMPLETED"` and calls `session.commitTransaction()`.
   - If any write fails, `catch` executes `session.abortTransaction()` and `finally` executes `session.endSession()`.
7. **Notification & Response:** Sends confirmation email via `emailService.sendTransactionEmail(...)` and responds with `201 Created`.

### Initial Funds Flow (`POST /api/transactions/system/initial-funds`)
- Protected by `systemUserMiddleware` (`systemUser: true` required).
- Looks up the system user's own account via `req.user._id`, verifies `toAccount` and `idempotencyKey`, and runs the exact same `executeLedgerTransfer` atomic session without requiring a prior positive balance on the system treasury account.

---

## 6. Data Models Summary

| Collection | Key Fields | Constraints & Hooks |
| :--- | :--- | :--- |
| `users` | `email`, `name`, `password`, `systemUser` | `email` unique/lowercase; `password` hashed via `pre("save")`; `systemUser` immutable |
| `accounts` | `user`, `status`, `currency` | Compound index `{ user: 1, status: 1 }`; `getBalance()` aggregation method |
| `transactions` | `fromAccount`, `toAccount`, `status`, `amount`, `idempotencyKey` | `amount > 0` validator; `idempotencyKey` unique index |
| `ledgers` | `account`, `amount`, `transaction`, `type` | All fields `immutable: true`; `pre` hooks throw on update/delete |
| `tokenblacklists` | `token`, `createdAt` | `token` unique; TTL index expires entries after 3 days |
