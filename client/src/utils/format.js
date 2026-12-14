export function generateKey() {
    if (window.crypto?.randomUUID) {
        return window.crypto.randomUUID();
    }
    return `tx-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

export function escapeHtml(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

export function shortId(id) {
    const str = String(id || "");
    return str.length > 8 ? `...${str.slice(-6)}` : str;
}

export function formatMoney(amount, currency = "INR") {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency,
        minimumFractionDigits: 2,
    }).format(Number(amount || 0));
}

export function showToast(message, type = "info") {
    const root = document.getElementById("toast-root");
    if (!root) return;
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.textContent = message;
    root.appendChild(toast);
    setTimeout(() => toast.remove(), 3500);
}
