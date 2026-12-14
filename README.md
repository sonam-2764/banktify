# Banktify

Banktify is a stateless, double-entry ledger banking application built with a decoupled [Express](https://expressjs.com/) + [MongoDB](https://www.mongodb.com/) backend (`server/`) and a [Vite](https://vite.dev/) + [Axios](https://axios-http.com/) frontend (`client/`).

Instead of storing a mutable `balance` field on user accounts, all account balances are derived dynamically through MongoDB aggregation over an append-only `ledger` collection, while transfers execute inside multi-document ACID transactions protected by UUID idempotency keys.

---

## Core Engineering Highlights

- **Double-Entry Bookkeeping:** Every transfer writes paired `DEBIT` and `CREDIT` entries to an immutable `ledger` collection guarded by Mongoose `pre` hooks that reject updates and deletions.
- **ACID Multi-Document Transactions:** `mongoose.startSession()` guarantees atomic execution of transaction creation, ledger writes, and status updates (`PENDING` -> `COMPLETED`), rolling back automatically on failure.
- **Idempotency Protection:** Client-generated `idempotencyKey` values are unique-indexed on `transactions` so duplicate or retried requests never execute a second debit.
- **Stateless Auth with Revocation:** Authentication uses signed [JWTs](https://jwt.io/) (cookies and `Authorization: Bearer` headers) backed by a MongoDB `tokenBlackList` collection with a 3-day TTL index for immediate logout invalidation.
- **Deployment Ready:** Configured for independent deployment on [Vercel](https://vercel.com/) (`client/vercel.json`, `server/vercel.json`) or hosting `server/` on [Render](https://render.com/).

---

## Repository Structure

```text
banktify/
├── client/                 # Frontend application (Vite + Axios)
│   ├── src/
│   │   ├── components/     # Reusable UI modules (Navbar, AccountCard, TransferForm, StatementTable)
│   │   ├── pages/          # AuthPage, DashboardPage
│   │   ├── services/       # Axios API client (api.js)
│   │   ├── styles/         # Application stylesheet (main.css)
│   │   ├── utils/          # Formatting and ID helpers
│   │   └── main.js
│   ├── .env.example
│   ├── vercel.json
│   └── README.md           # Client documentation
├── server/                 # Backend API (Node.js + Express + Mongoose)
│   ├── src/
│   │   ├── config/         # Cached MongoDB connection
│   │   ├── controllers/    # Auth, Account, Transaction controllers
│   │   ├── middleware/     # JWT auth and systemUser guards
│   │   ├── models/         # User, Account, Transaction, Ledger, TokenBlackList schemas
│   │   ├── routes/         # Express route modules
│   │   ├── services/       # Nodemailer email service
│   │   └── app.js
│   ├── server.js           # Dual entrypoint (local/Render HTTP + Vercel serverless export)
│   ├── .env.example
│   ├── vercel.json
│   └── README.md           # Detailed backend architecture & request lifecycle
├── .gitignore
└── README.md
```

---

## Quick Start

### 1. Server
```bash
cd server
npm install
cp .env.example .env   # Configure MONGO_URI, JWT_SECRET, CLIENT_URL, and mail credentials
npm run dev            # Runs on http://localhost:3000
```

### 2. Client
```bash
cd client
npm install
cp .env.example .env   # Configure VITE_API_URL=http://localhost:3000
npm run dev            # Runs on http://localhost:5173
```

---

## Deployment

### Vercel (Client & Server as Separate Projects)
1. **Server Project:** Set Root Directory to `server`. Add environment variables from `server/.env.example` with `NODE_ENV=production` and `CLIENT_URL` set to your deployed frontend URL. `server/vercel.json` routes all requests to `server/server.js`.
2. **Client Project:** Set Root Directory to `client`. Framework preset `Vite` (`npm run build`, output `dist`). Set `VITE_API_URL` to your deployed backend URL.

### Render (Alternative for Server)
- Set Root Directory to `server`, Build Command to `npm install`, Start Command to `npm start`, and configure the environment variables from `server/.env.example`.

---

## Contact

- **Author:** Sonam Kumari
- **GitHub:** [https://github.com/sonam-2764/banktify](https://github.com/sonam-2764/banktify)
- **Email:** [aspritualgirl@gmail.com](mailto:aspritualgirl@gmail.com)
- **LinkedIn:** [https://www.linkedin.com/in/your-linkedin-username](https://www.linkedin.com/in/your-linkedin-username)
