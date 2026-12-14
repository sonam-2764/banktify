# Banktify Client

Frontend web application for Banktify, built with [Vite](https://vite.dev/) and [Axios](https://axios-http.com/) using modular vanilla ES modules.

---

## Technology Stack

- [Vite](https://vite.dev/) — Development server and production bundler
- [Axios](https://axios-http.com/) — HTTP client configured with `withCredentials: true` and JWT Bearer interceptors
- [Vercel](https://vercel.com/docs) — Static SPA hosting (`client/vercel.json`)

---

## Directory Structure

```text
client/
├── index.html                  # Document shell
├── package.json
├── vite.config.js              # Vite configuration (port 5173, output dist/)
├── vercel.json                 # SPA rewrite configuration for Vercel
├── .env.example                # Environment variable template
└── src/
    ├── main.js                 # Application entrypoint and session routing
    ├── styles/
    │   └── main.css            # Application styles
    ├── services/
    │   └── api.js              # Axios instance, interceptors, and API methods
    ├── utils/
    │   └── format.js           # Currency formatting, UUID generation, HTML escaping
    ├── components/
    │   ├── Navbar.js           # Top navigation bar and sign-out controls
    │   ├── AccountCard.js      # Account row with balance, status badge, and quick actions
    │   ├── TransferForm.js     # Standard transfer and system initial-funds forms
    │   └── StatementTable.js   # Session transaction receipts table with key replay
    └── pages/
        ├── AuthPage.js         # Sign-in and registration view
        └── DashboardPage.js    # Account, transfer, and statement workspace
```

---

## API Client & Authentication Flow

1. `src/services/api.js` reads `import.meta.env.VITE_API_URL` (defaulting to `http://localhost:3000`).
2. `axios.create({ baseURL, withCredentials: true })` sends cookies on same-origin and cross-origin requests.
3. A request interceptor attaches `Authorization: Bearer <token>` from `localStorage` (`banktify_session`) so authentication works even in environments that restrict third-party cookies.
4. Any `401` response clears the local session and returns the user to `AuthPage`.

---

## Environment Variables (`client/.env.example`)

| Variable | Description | Example |
| :--- | :--- | :--- |
| `VITE_API_URL` | Base URL of the deployed or local Banktify server | `http://localhost:3000` |

---

## Running & Deploying

```bash
cd client
npm install
cp .env.example .env
npm run dev      # Development server on http://localhost:5173
npm run build    # Production bundle in dist/
```

- **Vercel:** Create a project with Root Directory `client`, Framework Preset `Vite`, and set `VITE_API_URL` to your deployed `server` URL. `vercel.json` rewrites routes to `index.html`.
