const SESSION_KEY = "banktify_session";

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

/**
 * Sends a JSON API request with credentials and optional Bearer token.
 * Throws an Error enriched with `status` and `payload` on non-2xx responses.
 */
async function apiRequest(url, options = {}) {
    const session = getSavedSession();
    const headers = {
        "Content-Type": "application/json",
        ...(options.headers || {})
    };

    if (session?.token && !headers.Authorization) {
        headers.Authorization = `Bearer ${session.token}`;
    }

    const response = await fetch(url, {
        credentials: "same-origin",
        ...options,
        headers
    });

    const contentType = response.headers.get("content-type") || "";
    const payload = contentType.includes("application/json")
        ? await response.json()
        : { message: await response.text() };

    if (!response.ok) {
        const error = new Error(payload?.message || `Request failed (${response.status})`);
        error.status = response.status;
        error.payload = payload;
        throw error;
    }

    return payload;
}

export function registerUser({ name, email, password }) {
    return apiRequest("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ name, email, password })
    });
}

export function loginUser({ email, password }) {
    return apiRequest("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password })
    });
}

export function logoutUser() {
    return apiRequest("/api/auth/logout", {
        method: "POST"
    });
}

export function createAccount() {
    return apiRequest("/api/accounts", {
        method: "POST",
        body: JSON.stringify({})
    });
}

export function getAccounts() {
    return apiRequest("/api/accounts", {
        method: "GET"
    });
}

export function getAccountBalance(accountId) {
    return apiRequest(`/api/accounts/balance/${encodeURIComponent(accountId)}`, {
        method: "GET"
    });
}

export function createTransaction({ fromAccount, toAccount, amount, idempotencyKey }) {
    return apiRequest("/api/transactions", {
        method: "POST",
        body: JSON.stringify({
            fromAccount,
            toAccount,
            amount: Number(amount),
            idempotencyKey
        })
    });
}

export function createInitialFundsTransaction({ toAccount, amount, idempotencyKey }) {
    return apiRequest("/api/transactions/system/initial-funds", {
        method: "POST",
        body: JSON.stringify({
            toAccount,
            amount: Number(amount),
            idempotencyKey
        })
    });
}
