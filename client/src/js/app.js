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

const VIEW_META = {
    overview: {
        title: "Overview",
        subtitle: "Your balances, accounts, and recent transactions"
    },
    accounts: {
        title: "Accounts",
        subtitle: "Open INR accounts and inspect live ledger balances"
    },
    transfer: {
        title: "Send Money",
        subtitle: "Transfer funds or issue system initial deposits"
    },
    activity: {
        title: "Statements",
        subtitle: "Session transaction receipts and idempotency replay"
    }
};

const state = {
    session: getSavedSession(),
    accounts: [],
    balances: {},
    receipts: [],
    activeNav: "overview"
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
    pageTitle: document.getElementById("page-title"),
    pageSubtitle: document.getElementById("page-subtitle"),
    navItems: document.querySelectorAll("[data-nav]"),
    sectionOverview: document.getElementById("section-overview"),
    sectionAccounts: document.getElementById("section-accounts"),
    sectionTransfer: document.getElementById("section-transfer"),
    sectionActivity: document.getElementById("section-activity"),
    contentGrid: document.querySelector(".content-grid"),
    heroSendBtn: document.getElementById("hero-send-btn"),
    heroAccountsBtn: document.getElementById("hero-accounts-btn"),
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

function shortId(id) {
    const str = String(id || "");
    return str.length > 8 ? `•••• ${str.slice(-6)}` : str;
}

function formatMoney(amount, currency = "INR") {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency,
        minimumFractionDigits: 2
    }).format(Number(amount || 0));
}

function showToast(message, type = "info") {
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.textContent = message;
    els.toastContainer.appendChild(toast);
    setTimeout(() => toast.remove(), 3800);
}

function showAlert(el, message, variant = "error") {
    if (!message) {
        el.classList.add("hidden");
        el.textContent = "";
        return;
    }
    el.className = `alert ${variant}`;
    el.textContent = message;
}

function setLoading(button, isLoading, busyLabel) {
    if (!button) return;
    if (isLoading) {
        button.dataset.origHtml = button.innerHTML;
        button.textContent = busyLabel;
        button.disabled = true;
    } else if (button.dataset.origHtml) {
        button.innerHTML = button.dataset.origHtml;
        button.disabled = false;
    }
}

function setActiveNav(nav) {
    state.activeNav = nav;
    els.navItems.forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.nav === nav);
    });

    const meta = VIEW_META[nav] || VIEW_META.overview;
    els.pageTitle.textContent = meta.title;
    els.pageSubtitle.textContent = meta.subtitle;

    const showAll = nav === "overview";
    els.sectionOverview.classList.toggle("hidden", !showAll);
    els.sectionAccounts.classList.toggle("hidden", !showAll && nav !== "accounts");
    els.sectionTransfer.classList.toggle("hidden", !showAll && nav !== "transfer");
    els.sectionActivity.classList.toggle("hidden", !showAll && nav !== "activity");
    els.contentGrid.classList.toggle("single-col", nav === "accounts" || nav === "transfer");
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
                You don't have any bank accounts yet. Click <strong>+ Open Account</strong> above to create your first INR account.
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

    state.accounts.forEach((account, idx) => {
        const balance = state.balances[account._id] ?? 0;
        const safeId = escapeHtml(account._id);
        const safeStatus = escapeHtml(account.status || "ACTIVE");
        const safeCurrency = escapeHtml(account.currency || "INR");

        const card = document.createElement("article");
        card.className = `account-card tint-${idx % 3}`;
        card.innerHTML = `
            <div class="account-band">
                <div>
                    <span class="account-cur">${safeCurrency} Account</span>
                    <div class="account-bal">${escapeHtml(formatMoney(balance, account.currency || "INR"))}</div>
                </div>
                <span class="status-pill status-${safeStatus}">${safeStatus}</span>
            </div>
            <div class="account-body">
                <button class="id-pill mono" type="button" data-copy-id="${safeId}" title="Copy full account ID: ${safeId}">
                    <span>${escapeHtml(shortId(account._id))}</span>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                </button>
                <div class="account-btns">
                    <button class="btn btn-soft btn-sm" type="button" data-use-from="${safeId}">Send From</button>
                    <button class="btn btn-soft btn-sm" type="button" data-use-to="${safeId}">Fund</button>
                </div>
            </div>
        `;
        els.accountsList.appendChild(card);

        if (account.status === "ACTIVE") {
            const option = document.createElement("option");
            option.value = account._id;
            option.textContent = `${shortId(account._id)} — ${formatMoney(balance, account.currency || "INR")}`;
            els.transferFrom.appendChild(option);

            const toChip = document.createElement("button");
            toChip.type = "button";
            toChip.className = "chip-btn";
            toChip.textContent = shortId(account._id);
            toChip.title = account._id;
            toChip.addEventListener("click", () => {
                els.transferTo.value = account._id;
            });
            els.quickToChips.appendChild(toChip);

            const initChip = document.createElement("button");
            initChip.type = "button";
            initChip.className = "chip-btn";
            initChip.textContent = shortId(account._id);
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
                No statements yet. Completed transfers in this session will appear here.
            </div>
        `;
        updateSummaryStats();
        return;
    }

    state.receipts.forEach((item, index) => {
        const tx = item.transaction || {};
        const status = escapeHtml(tx.status || "COMPLETED");
        const isInitial = item.kind === "initial";
        const iconSvg = isInitial
            ? '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/></svg>'
            : '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg>';

        const row = document.createElement("div");
        row.className = "receipt-row";
        row.innerHTML = `
            <div class="receipt-left">
                <div class="receipt-icon ${isInitial ? "initial" : "transfer"}">${iconSvg}</div>
                <div>
                    <div class="receipt-title">
                        <strong>${escapeHtml(formatMoney(tx.amount ?? item.amount))}</strong>
                        <span class="status-pill status-${status}">${status}</span>
                    </div>
                    <div class="receipt-sub mono">
                        ${escapeHtml(shortId(tx.fromAccount || "-"))} → ${escapeHtml(shortId(tx.toAccount || "-"))} · ${escapeHtml(new Date(item.recordedAt).toLocaleString())}
                    </div>
                </div>
            </div>
            <div class="receipt-right">
                <button class="btn btn-soft btn-sm" type="button" data-replay-index="${index}">Replay Key</button>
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
            handleSignedOut("Session expired. Please sign in again.");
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

    setActiveNav("overview");
    loadReceipts();
    renderReceipts();
    await refreshAccountsAndBalances();
}

/* ---------- EVENT LISTENERS ---------- */
document.querySelectorAll("[data-toggle-password]").forEach((btn) => {
    btn.addEventListener("click", () => {
        const input = btn.parentElement.querySelector("input");
        if (!input) return;
        input.type = input.type === "password" ? "text" : "password";
    });
});

els.tabLogin.addEventListener("click", () => switchAuthTab("login"));
els.tabRegister.addEventListener("click", () => switchAuthTab("register"));
els.opTabTransfer.addEventListener("click", () => switchOpTab("transfer"));
els.opTabInitial.addEventListener("click", () => switchOpTab("initial"));

els.navItems.forEach((btn) => {
    btn.addEventListener("click", () => setActiveNav(btn.dataset.nav));
});

els.heroSendBtn.addEventListener("click", () => {
    setActiveNav("transfer");
    switchOpTab("transfer");
    els.transferAmount.focus();
});

els.heroAccountsBtn.addEventListener("click", () => setActiveNav("accounts"));

document.querySelectorAll("[data-preset]").forEach((chip) => {
    chip.addEventListener("click", () => {
        const current = Number(els.transferAmount.value || 0);
        els.transferAmount.value = current + Number(chip.dataset.preset);
    });
});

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
    setLoading(els.refreshBtn, true, "Syncing...");
    await refreshAccountsAndBalances();
    setLoading(els.refreshBtn, false);
    showToast("Balances synced.", "info");
});

els.logoutBtn.addEventListener("click", async () => {
    setLoading(els.logoutBtn, true, "Signing out...");
    try {
        await logoutUser();
    } catch {
        // Proceed with local sign-out even if token was already invalidated
    } finally {
        setLoading(els.logoutBtn, false);
        handleSignedOut("Signed out safely.");
    }
});

els.createAccountBtn.addEventListener("click", async () => {
    setLoading(els.createAccountBtn, true, "Opening...");
    try {
        const data = await createAccount();
        showToast(`Account opened (${shortId(data.account._id)}).`, "success");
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
    const copyBtn = e.target.closest("[data-copy-id]");
    if (copyBtn) {
        await navigator.clipboard?.writeText(copyBtn.dataset.copyId);
        const span = copyBtn.querySelector("span");
        if (span) {
            const orig = span.textContent;
            span.textContent = "Copied!";
            setTimeout(() => {
                span.textContent = orig;
            }, 1300);
        }
        showToast("Full Account ID copied.", "info");
        return;
    }

    const fromId = e.target.closest("[data-use-from]")?.dataset.useFrom;
    if (fromId) {
        if (state.activeNav === "accounts") setActiveNav("transfer");
        switchOpTab("transfer");
        els.transferFrom.value = fromId;
        els.transferAmount.focus();
        return;
    }

    const toId = e.target.closest("[data-use-to]")?.dataset.useTo;
    if (toId) {
        if (state.activeNav === "accounts") setActiveNav("transfer");
        els.transferTo.value = toId;
        els.initialTo.value = toId;
        showToast("Account ID filled into recipient field.", "info");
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

    setLoading(btn, true, "Sending...");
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

    setLoading(btn, true, "Depositing...");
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
    if (state.activeNav === "activity") setActiveNav("transfer");

    if (item.kind === "initial") {
        switchOpTab("initial");
        els.initialTo.value = tx.toAccount || item.toAccount || "";
        els.initialAmount.value = tx.amount ?? item.amount ?? "";
        els.initialKey.value = tx.idempotencyKey || item.idempotencyKey || "";
        els.initialFundsForm.querySelector(".advanced-box")?.setAttribute("open", "");
    } else {
        switchOpTab("transfer");
        if (tx.fromAccount) els.transferFrom.value = tx.fromAccount;
        els.transferTo.value = tx.toAccount || item.toAccount || "";
        els.transferAmount.value = tx.amount ?? item.amount ?? "";
        els.transferKey.value = tx.idempotencyKey || item.idempotencyKey || "";
        els.transferForm.querySelector(".advanced-box")?.setAttribute("open", "");
    }
    showToast("Reference key loaded into form for replay.", "info");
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
