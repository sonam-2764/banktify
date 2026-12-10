import axios from "axios";

const SESSION_KEY = "banktify_session";
const API_BASE_URL = (import.meta.env.VITE_API_URL || "http://localhost:3000").replace(/\/+$/, "");

/**
 * Retrieves the persisted { user, token } session from localStorage.
 */
export function getSavedSession() {
    try {
        const raw = localStorage.getItem(SESSION_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

/**
 * Persists or clears the user session in localStorage.
 */
export function saveSession(session) {
    if (!session) {
        localStorage.removeItem(SESSION_KEY);
        return;
    }
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

const apiClient = axios.create({
    baseURL: API_BASE_URL,
    withCredentials: true,
    headers: {
        "Content-Type": "application/json",
    },
});

apiClient.interceptors.request.use((config) => {
    const session = getSavedSession();
    if (session?.token && !config.headers.Authorization) {
        config.headers.Authorization = `Bearer ${session.token}`;
    }
    return config;
});

async function request(promise) {
    try {
        const response = await promise;
        return response.data;
    } catch (err) {
        const status = err.response?.status;
        const payload = err.response?.data;
        const message =
            payload?.message ||
            (status ? `Request failed (${status})` : "Network error: unable to reach API server");
        const error = new Error(message);
        error.status = status;
        error.payload = payload;
        throw error;
    }
}

export function registerUser({ name, email, password }) {
    return request(apiClient.post("/api/auth/register", { name, email, password }));
}

export function loginUser({ email, password }) {
    return request(apiClient.post("/api/auth/login", { email, password }));
}

export function logoutUser() {
    return request(apiClient.post("/api/auth/logout"));
}

export function createAccount() {
    return request(apiClient.post("/api/accounts", {}));
}

export function getAccounts() {
    return request(apiClient.get("/api/accounts"));
}

export function getAccountBalance(accountId) {
    return request(apiClient.get(`/api/accounts/balance/${encodeURIComponent(accountId)}`));
}

export function createTransaction({ fromAccount, toAccount, amount, idempotencyKey }) {
    return request(
        apiClient.post("/api/transactions", {
            fromAccount,
            toAccount,
            amount: Number(amount),
            idempotencyKey,
        })
    );
}

export function createInitialFundsTransaction({ toAccount, amount, idempotencyKey }) {
    return request(
        apiClient.post("/api/transactions/system/initial-funds", {
            toAccount,
            amount: Number(amount),
            idempotencyKey,
        })
    );
}
