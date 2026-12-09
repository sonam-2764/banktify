import {
    createAccount,
    createInitialFundsTransaction,
    createTransaction,
    getAccountBalance,
    getAccounts,
    getSavedSession,
    loginUser,
    logoutUser,
    registerUser,
    saveSession
} from "./api.js";

const RECEIPTS_PREFIX = "banktify_receipts_";

const state = {
    session: getSavedSession(),
    accounts: [],
    balances: {},
    receipts: []
};

const els = {
    toastContainer: document.getElementById("toast-container"),
    authView: document.getElementById("auth-view"),
    dashboardView: document.getElementById("dashboard-view"),
    tabLogin: document.getElementById("tab-login"),
    tabRegister: document.getElementById("tab-register"),
    loginForm: document.getElementById("login-form"),
    registerForm: document.getElementById("register-form"),
    authError: document.getElementById("auth-error"),
    userAvatar: document.getElementById("user-avatar"),
    userName: document.getElementById("user-name"),
    userEmail: document.getElementById("user-email"),
    refreshBtn: document.getElementById("refresh-btn"),
    logoutBtn: document.getElementById("logout-btn"),
    statTotalBalance: document.getElementById("stat-total-balance"),
    statActiveAccounts: document.getElementById("stat-active-accounts"),
    statTxCount: document.getElementById("stat-tx-count"),
    createAccountBtn: document.getElementById("create-account-btn"),
    accountsList: document.getElementById("accounts-list"),
    opTabTransfer: document.getElementById("op-tab-transfer"),
    opTabInitial: document.getElementById("op-tab-initial"),
    transferForm: document.getElementById("transfer-form"),
    initialFundsForm: document.getElementById("initial-funds-form"),
    transferFrom: document.getElementById("transfer-from"),
    transferTo: document.getElementById("transfer-to"),
    transferAmount: document.getElementById("transfer-amount"),
    transferKey: document.getElementById("transfer-key"),
    regenTransferKey: document.getElementById("regen-transfer-key"),
    quickToAccounts: document.getElementById("quick-to-accounts"),
    quickToChips: document.getElementById("quick-to-chips"),
    initialTo: document.getElementById("initial-to"),
    initialAmount: document.getElementById("initial-amount"),
    initialKey: document.getElementById("initial-key"),
    regenInitialKey: document.getElementById("regen-initial-key"),
    quickInitialAccounts: document.getElementById("quick-initial-accounts"),
    quickInitialChips: document.getElementById("quick-initial-chips"),
    transferFeedback: document.getElementById("transfer-feedback"),
    receiptsContainer: document.getElementById("receipts-container"),
    clearReceiptsBtn: document.getElementById("clear-receipts-btn")
};

function generateKey() {
    if (window.crypto?.randomUUID) {
        return window.crypto.randomUUID();
    }
    return `tx-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function escapeHtml(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function formatMoney(amount, currency = "INR") {
    const value = Number(amount || 0);
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency,
        minimumFractionDigits: 2
    }).format(value);
}

function showToast(message, type = "info") {
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.textContent = message;
    els.toastContainer.appendChild(toast);
    setTimeout(() => toast.remove(), 4000);
}

function showAlert(el, message, variant = "error") {
    if (!message) {
        el.classList.add("hidden");
        el.textContent = "";
        return;
    }
    el.className = `inline-alert ${variant}`;
    el.textContent = message;
}

function setLoading(button, isLoading, busyLabel) {
    if (!button) return;
    if (isLoading) {
        button.dataset.origText = button.textContent;
        button.textContent = busyLabel;
        button.disabled = true;
    } else {
        button.textContent = button.dataset.origText || button.textContent;
        button.disabled = false;
    }
}

function loadReceipts() {
    const userId = state.session?.user?._id;
    if (!userId) {
        state.receipts = [];
        return;
    }
    try {
        const raw = localStorage.getItem(`${RECEIPTS_PREFIX}${userId}`);
        state.receipts = raw ? JSON.parse(raw) : [];
    } catch {
        state.receipts = [];
    }
}

function saveReceipt(entry) {
    const userId = state.session?.user?._id;
    if (!userId) return;
    state.receipts = [entry, ...state.receipts].slice(0, 25);
    localStorage.setItem(`${RECEIPTS_PREFIX}${userId}`, JSON.stringify(state.receipts));
}

function switchAuthTab(mode) {
    const isLogin = mode === "login";
    els.tabLogin.classList.toggle("active", isLogin);
    els.tabRegister.classList.toggle("active", !isLogin);
    els.loginForm.classList.toggle("hidden", !isLogin);
    els.registerForm.classList.toggle("hidden", isLogin);
    showAlert(els.authError, "");
}

function switchOpTab(mode) {
    const isTransfer = mode === "transfer";
    els.opTabTransfer.classList.toggle("active", isTransfer);
    els.opTabInitial.classList.toggle("active", !isTransfer);
    els.transferForm.classList.toggle("hidden", !isTransfer);
    els.initialFundsForm.classList.toggle("hidden", isTransfer);
    showAlert(els.transferFeedback, "");
}

function updateSummaryStats() {
    const total = state.accounts.reduce((sum, acc) => sum + Number(state.balances[acc._id] || 0), 0);
    const activeCount = state.accounts.filter((acc) => acc.status === "ACTIVE").length;

    els.statTotalBalance.textContent = formatMoney(total);
    els.statActiveAccounts.textContent = String(activeCount);
    els.statTxCount.textContent = String(state.receipts.length);
}

function renderAccounts() {
    els.accountsList.innerHTML = "";
    els.transferFrom.innerHTML = '<option value="">Select sender account...</option>';
    els.quickToChips.innerHTML = "";
    els.quickInitialChips.innerHTML = "";

    if (state.accounts.length === 0) {
        els.accountsList.innerHTML = `
            <div class="empty-state">
                No bank accounts yet. Click <strong>+ New Account</strong> to open your first INR account.
            </div>
        `;
        els.quickToAccounts.classList.add("hidden");
        els.quickInitialAccounts.classList.add("hidden");
        updateSummaryStats();
        return;
    }

    const activeAccounts = state.accounts.filter((acc) => acc.status === "ACTIVE");
    els.quickToAccounts.classList.toggle("hidden", activeAccounts.length < 2);
    els.quickInitialAccounts.classList.toggle("hidden", activeAccounts.length === 0);

    state.accounts.forEach((account) => {
        const balance = state.balances[account._id] ?? 0;
        const safeId = escapeHtml(account._id);
        const safeStatus = escapeHtml(account.status || "ACTIVE");
        const safeCurrency = escapeHtml(account.currency || "INR");
        const card = document.createElement("article");
        card.className = "account-card";
        card.innerHTML = `
            <div class="account-top">
                <div>
                    <span class="account-balance-label">${safeCurrency} Balance</span>
                    <strong class="account-balance mono">${escapeHtml(formatMoney(balance, account.currency || "INR"))}</strong>
                </div>
                <span class="status-badge status-${safeStatus}">${safeStatus}</span>
            </div>
            <div class="account-id-row">
                <span class="account-id-text mono" title="${safeId}">ID: ${safeId}</span>
                <button class="btn btn-ghost btn-sm" type="button" data-copy-id="${safeId}">Copy ID</button>
            </div>
            <div class="account-actions">
                <button class="btn btn-ghost btn-sm" type="button" data-use-from="${safeId}">Use as Sender</button>
                <button class="btn btn-ghost btn-sm" type="button" data-use-to="${safeId}">Send Funds Here</button>
            </div>
        `;
        els.accountsList.appendChild(card);

        if (account.status === "ACTIVE") {
            const option = document.createElement("option");
            option.value = account._id;
            option.textContent = `${account._id.slice(-6)} — ${formatMoney(balance, account.currency || "INR")}`;
            els.transferFrom.appendChild(option);

            const toChip = document.createElement("button");
            toChip.type = "button";
            toChip.className = "chip-btn";
            toChip.textContent = `...${account._id.slice(-6)}`;
            toChip.title = account._id;
            toChip.addEventListener("click", () => {
                els.transferTo.value = account._id;
            });
            els.quickToChips.appendChild(toChip);

            const initChip = document.createElement("button");
            initChip.type = "button";
            initChip.className = "chip-btn";
            initChip.textContent = `...${account._id.slice(-6)}`;
            initChip.title = account._id;
            initChip.addEventListener("click", () => {
                els.initialTo.value = account._id;
            });
            els.quickInitialChips.appendChild(initChip);
        }
    });

    updateSummaryStats();
}

function renderReceipts() {
    els.receiptsContainer.innerHTML = "";

    if (state.receipts.length === 0) {
        els.receiptsContainer.innerHTML = `
            <div class="empty-state">
                No transfers recorded in this session yet. Execute a transfer above to view its ledger receipt.
            </div>
        `;
        updateSummaryStats();
        return;
    }

    state.receipts.forEach((item, index) => {
        const tx = item.transaction || {};
        const status = escapeHtml(tx.status || "COMPLETED");
        const row = document.createElement("div");
        row.className = "receipt-item";
        row.innerHTML = `
            <div class="receipt-main">
                <div class="receipt-title-row">
                    <span class="receipt-amount mono">${escapeHtml(formatMoney(tx.amount ?? item.amount))}</span>
                    <span class="status-badge status-${status}">${status}</span>
                    <span class="field-hint">${item.kind === "initial" ? "Initial Funds" : "Transfer"}</span>
                </div>
                <div class="receipt-meta mono">
                    <span>From: ${escapeHtml(tx.fromAccount || "-")}</span>
                    <span>To: ${escapeHtml(tx.toAccount || "-")}</span>
                    <span>Key: ${escapeHtml(tx.idempotencyKey || item.idempotencyKey)}</span>
                </div>
                <div class="field-hint">${escapeHtml(item.note || "")} • ${escapeHtml(new Date(item.recordedAt).toLocaleString())}</div>
            </div>
            <div class="receipt-actions">
                <button class="btn btn-ghost btn-sm" type="button" data-replay-index="${index}">Replay Key</button>
            </div>
        `;
        els.receiptsContainer.appendChild(row);
    });

    updateSummaryStats();
}

async function refreshAccountsAndBalances() {
    try {
        const { accounts = [] } = await getAccounts();
        state.accounts = accounts;

        const balancePairs = await Promise.all(
            accounts.map(async (acc) => {
                try {
                    const data = await getAccountBalance(acc._id);
                    return [acc._id, data.balance];
                } catch {
                    return [acc._id, 0];
                }
            })
        );

        state.balances = Object.fromEntries(balancePairs);
        renderAccounts();
    } catch (error) {
        if (error.status === 401) {
            handleSignedOut("Session expired or signed out. Please sign in again.");
            return;
        }
        showToast(error.message, "error");
    }
}

function handleSignedOut(notice) {
    saveSession(null);
    state.session = null;
    state.accounts = [];
    state.balances = {};
    state.receipts = [];
    els.dashboardView.classList.add("hidden");
    els.authView.classList.remove("hidden");
    showAlert(els.transferFeedback, "");
    if (notice) {
        showToast(notice, "info");
    }
}

async function enterDashboard() {
    const user = state.session?.user;
    if (!user) {
        handleSignedOut();
        return;
    }

    els.userName.textContent = user.name || "User";
    els.userEmail.textContent = user.email || "";
    els.userAvatar.textContent = (user.name || "U").trim().charAt(0).toUpperCase();

    els.authView.classList.add("hidden");
    els.dashboardView.classList.remove("hidden");

    if (!els.transferKey.value) els.transferKey.value = generateKey();
    if (!els.initialKey.value) els.initialKey.value = generateKey();

    loadReceipts();
    renderReceipts();
    await refreshAccountsAndBalances();
}

/* ---------- EVENT LISTENERS ---------- */
els.tabLogin.addEventListener("click", () => switchAuthTab("login"));
els.tabRegister.addEventListener("click", () => switchAuthTab("register"));
els.opTabTransfer.addEventListener("click", () => switchOpTab("transfer"));
els.opTabInitial.addEventListener("click", () => switchOpTab("initial"));

els.loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    showAlert(els.authError, "");
    const btn = els.loginForm.querySelector('button[type="submit"]');
    const formData = new FormData(els.loginForm);

    setLoading(btn, true, "Signing in...");
    try {
        const data = await loginUser({
            email: formData.get("email").trim(),
            password: formData.get("password")
        });
        state.session = { user: data.user, token: data.token };
        saveSession(state.session);
        els.loginForm.reset();
        showToast(`Welcome back, ${data.user.name}!`, "success");
        await enterDashboard();
    } catch (error) {
        showAlert(els.authError, error.message, "error");
    } finally {
        setLoading(btn, false);
    }
});

els.registerForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    showAlert(els.authError, "");
    const btn = els.registerForm.querySelector('button[type="submit"]');
    const formData = new FormData(els.registerForm);

    setLoading(btn, true, "Creating profile...");
    try {
        const data = await registerUser({
            name: formData.get("name").trim(),
            email: formData.get("email").trim(),
            password: formData.get("password")
        });
        state.session = { user: data.user, token: data.token };
        saveSession(state.session);
        els.registerForm.reset();
        showToast("Profile created! Open your first account to begin.", "success");
        await enterDashboard();
    } catch (error) {
        showAlert(els.authError, error.message, "error");
    } finally {
        setLoading(btn, false);
    }
});

els.refreshBtn.addEventListener("click", async () => {
    setLoading(els.refreshBtn, true, "Refreshing...");
    await refreshAccountsAndBalances();
    setLoading(els.refreshBtn, false);
    showToast("Accounts and balances synced.", "info");
});

els.logoutBtn.addEventListener("click", async () => {
    setLoading(els.logoutBtn, true, "Signing out...");
    try {
        await logoutUser();
    } catch {
        // Proceed with local sign-out even if token was already invalidated
    } finally {
        setLoading(els.logoutBtn, false);
        handleSignedOut("Signed out and token blacklisted.");
    }
});

els.createAccountBtn.addEventListener("click", async () => {
    setLoading(els.createAccountBtn, true, "Opening...");
    try {
        const data = await createAccount();
        showToast(`Account opened (${data.account._id.slice(-6)}).`, "success");
        await refreshAccountsAndBalances();
    } catch (error) {
        if (error.status === 401) {
            handleSignedOut("Session expired. Please sign in again.");
        } else {
            showToast(error.message, "error");
        }
    } finally {
        setLoading(els.createAccountBtn, false);
    }
});

els.accountsList.addEventListener("click", async (e) => {
    const copyId = e.target.closest("[data-copy-id]")?.dataset.copyId;
    if (copyId) {
        await navigator.clipboard?.writeText(copyId);
        showToast("Account ID copied to clipboard.", "info");
        return;
    }

    const fromId = e.target.closest("[data-use-from]")?.dataset.useFrom;
    if (fromId) {
        switchOpTab("transfer");
        els.transferFrom.value = fromId;
        els.transferFrom.focus();
        return;
    }

    const toId = e.target.closest("[data-use-to]")?.dataset.useTo;
    if (toId) {
        els.transferTo.value = toId;
        els.initialTo.value = toId;
        showToast("Account ID filled into destination field.", "info");
    }
});

els.regenTransferKey.addEventListener("click", () => {
    els.transferKey.value = generateKey();
});

els.regenInitialKey.addEventListener("click", () => {
    els.initialKey.value = generateKey();
});

els.transferForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    showAlert(els.transferFeedback, "");
    const btn = els.transferForm.querySelector('button[type="submit"]');

    const payload = {
        fromAccount: els.transferFrom.value.trim(),
        toAccount: els.transferTo.value.trim(),
        amount: Number(els.transferAmount.value),
        idempotencyKey: els.transferKey.value.trim()
    };

    if (payload.fromAccount === payload.toAccount) {
        showAlert(els.transferFeedback, "Sender and destination accounts should be different.", "error");
        return;
    }

    setLoading(btn, true, "Processing...");
    try {
        const result = await createTransaction(payload);
        showAlert(els.transferFeedback, result.message, "success");
        showToast(result.message, "success");

        saveReceipt({
            kind: "transfer",
            note: result.message,
            recordedAt: new Date().toISOString(),
            ...payload,
            transaction: result.transaction
        });
        renderReceipts();
        await refreshAccountsAndBalances();
        els.transferKey.value = generateKey();
    } catch (error) {
        if (error.status === 401) {
            handleSignedOut("Session expired. Please sign in again.");
            return;
        }
        showAlert(els.transferFeedback, error.message, "error");
        showToast(error.message, "error");
    } finally {
        setLoading(btn, false);
    }
});

els.initialFundsForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    showAlert(els.transferFeedback, "");
    const btn = els.initialFundsForm.querySelector('button[type="submit"]');

    const payload = {
        toAccount: els.initialTo.value.trim(),
        amount: Number(els.initialAmount.value),
        idempotencyKey: els.initialKey.value.trim()
    };

    setLoading(btn, true, "Funding...");
    try {
        const result = await createInitialFundsTransaction(payload);
        showAlert(els.transferFeedback, result.message, "success");
        showToast(result.message, "success");

        saveReceipt({
            kind: "initial",
            note: result.message,
            recordedAt: new Date().toISOString(),
            ...payload,
            transaction: result.transaction
        });
        renderReceipts();
        await refreshAccountsAndBalances();
        els.initialKey.value = generateKey();
    } catch (error) {
        if (error.status === 401) {
            handleSignedOut("Session expired. Please sign in again.");
            return;
        }
        showAlert(els.transferFeedback, error.message, "error");
        showToast(error.message, "error");
    } finally {
        setLoading(btn, false);
    }
});

els.receiptsContainer.addEventListener("click", (e) => {
    const idx = e.target.closest("[data-replay-index]")?.dataset.replayIndex;
    if (idx === undefined) return;
    const item = state.receipts[Number(idx)];
    if (!item) return;

    const tx = item.transaction || {};
    if (item.kind === "initial") {
        switchOpTab("initial");
        els.initialTo.value = tx.toAccount || item.toAccount || "";
        els.initialAmount.value = tx.amount ?? item.amount ?? "";
        els.initialKey.value = tx.idempotencyKey || item.idempotencyKey || "";
    } else {
        switchOpTab("transfer");
        if (tx.fromAccount) els.transferFrom.value = tx.fromAccount;
        els.transferTo.value = tx.toAccount || item.toAccount || "";
        els.transferAmount.value = tx.amount ?? item.amount ?? "";
        els.transferKey.value = tx.idempotencyKey || item.idempotencyKey || "";
    }
    showToast("Loaded previous idempotency key into the form to test replay.", "info");
});

els.clearReceiptsBtn.addEventListener("click", () => {
    const userId = state.session?.user?._id;
    state.receipts = [];
    if (userId) localStorage.removeItem(`${RECEIPTS_PREFIX}${userId}`);
    renderReceipts();
});

/* ---------- INITIALIZE ---------- */
if (state.session?.user && state.session?.token) {
    enterDashboard();
} else {
    switchAuthTab("login");
}
