import {
    createAccount,
    createInitialFundsTransaction,
    createTransaction,
    getAccountBalance,
    getAccounts,
    logoutUser,
    saveSession,
} from "../services/api.js";
import { renderAccountCard } from "../components/AccountCard.js";
import { renderNavbar } from "../components/Navbar.js";
import { renderStatementTable } from "../components/StatementTable.js";
import { renderTransferPanel } from "../components/TransferForm.js";
import { escapeHtml, formatMoney, generateKey, showToast } from "../utils/format.js";

const RECEIPTS_PREFIX = "banktify_receipts_";

export function mountDashboardPage(root, initialSession, onSignedOut) {
    const state = {
        session: initialSession,
        accounts: [],
        balances: {},
        receipts: loadReceipts(initialSession?.user?._id),
        activeTab: "overview",
        opMode: "transfer",
        transferKey: generateKey(),
        initialKey: generateKey(),
    };

    function loadReceipts(userId) {
        if (!userId) return [];
        try {
            const raw = localStorage.getItem(`${RECEIPTS_PREFIX}${userId}`);
            return raw ? JSON.parse(raw) : [];
        } catch {
            return [];
        }
    }

    function saveReceipt(entry) {
        const userId = state.session?.user?._id;
        if (!userId) return;
        state.receipts = [entry, ...state.receipts].slice(0, 30);
        localStorage.setItem(`${RECEIPTS_PREFIX}${userId}`, JSON.stringify(state.receipts));
    }

    function expireSession(notice) {
        saveSession(null);
        if (notice) showToast(notice, "info");
        onSignedOut();
    }

    async function syncData() {
        try {
            const { accounts = [] } = await getAccounts();
            state.accounts = accounts;

            const pairs = await Promise.all(
                accounts.map(async (acc) => {
                    try {
                        const res = await getAccountBalance(acc._id);
                        return [acc._id, res.balance];
                    } catch {
                        return [acc._id, 0];
                    }
                })
            );
            state.balances = Object.fromEntries(pairs);
            render();
        } catch (error) {
            if (error.status === 401) {
                expireSession("Session expired. Please sign in again.");
                return;
            }
            showToast(error.message, "error");
        }
    }

    function render() {
        const totalBalance = state.accounts.reduce(
            (sum, acc) => sum + Number(state.balances[acc._id] || 0),
            0
        );
        const activeCount = state.accounts.filter((acc) => acc.status === "ACTIVE").length;

        const showAll = state.activeTab === "overview";
        const showAccounts = showAll || state.activeTab === "accounts";
        const showTransfer = showAll || state.activeTab === "transfer";
        const showStatements = showAll || state.activeTab === "statements";

        const accountsHtml = state.accounts.length
            ? state.accounts.map((acc) => renderAccountCard(acc, state.balances[acc._id] ?? 0)).join("")
            : `<div class="empty">No accounts found. Click <strong>New Account</strong> to open one.</div>`;

        root.innerHTML = `
            <div class="dashboard-layout">
                ${renderNavbar({ user: state.session.user, activeTab: state.activeTab })}

                <main class="container">
                    ${
                        showAll
                            ? `
                        <section class="summary-grid" aria-label="Account summary">
                            <div class="summary-card tint-blue">
                                <span class="summary-label">Total Balance</span>
                                <strong class="summary-value">${escapeHtml(formatMoney(totalBalance))}</strong>
                            </div>
                            <div class="summary-card tint-sage">
                                <span class="summary-label">Active Accounts</span>
                                <strong class="summary-value">${activeCount}</strong>
                            </div>
                            <div class="summary-card tint-lavender">
                                <span class="summary-label">Session Transactions</span>
                                <strong class="summary-value">${state.receipts.length}</strong>
                            </div>
                        </section>
                    `
                            : ""
                    }

                    <div class="workspace-grid ${showAccounts && showTransfer ? "" : "single"}">
                        ${
                            showAccounts
                                ? `
                            <section class="card">
                                <div class="card-header">
                                    <div>
                                        <h2>Accounts</h2>
                                        <p class="card-sub">Live balances aggregated from ledger entries.</p>
                                    </div>
                                    <button id="create-account-btn" type="button" class="btn btn-primary btn-sm">New Account</button>
                                </div>
                                <div id="accounts-list" class="account-list">
                                    ${accountsHtml}
                                </div>
                            </section>
                        `
                                : ""
                        }

                        ${
                            showTransfer
                                ? renderTransferPanel({
                                      accounts: state.accounts,
                                      balances: state.balances,
                                      opMode: state.opMode,
                                      transferKey: state.transferKey,
                                      initialKey: state.initialKey,
                                  })
                                : ""
                        }
                    </div>

                    ${
                        showStatements
                            ? `
                        <section class="card">
                            <div class="card-header">
                                <div>
                                    <h2>Statements</h2>
                                    <p class="card-sub">Transaction receipts from this session.</p>
                                </div>
                                ${
                                    state.receipts.length
                                        ? `<button id="clear-receipts-btn" type="button" class="btn btn-secondary btn-sm">Clear</button>`
                                        : ""
                                }
                            </div>
                            ${renderStatementTable(state.receipts)}
                        </section>
                    `
                            : ""
                    }
                </main>
            </div>
        `;

        bindEvents();
    }

    function bindEvents() {
        root.querySelectorAll("[data-nav]").forEach((btn) => {
            btn.addEventListener("click", () => {
                state.activeTab = btn.dataset.nav;
                render();
            });
        });

        root.querySelector("#refresh-btn")?.addEventListener("click", async (e) => {
            const btn = e.currentTarget;
            btn.disabled = true;
            btn.textContent = "Refreshing...";
            await syncData();
            showToast("Balances updated.", "info");
        });

        root.querySelector("#logout-btn")?.addEventListener("click", async (e) => {
            e.currentTarget.disabled = true;
            try {
                await logoutUser();
            } catch {
                // Clear local state regardless of remote token state
            }
            expireSession("Signed out.");
        });

        root.querySelector("#create-account-btn")?.addEventListener("click", async (e) => {
            const btn = e.currentTarget;
            btn.disabled = true;
            btn.textContent = "Creating...";
            try {
                await createAccount();
                showToast("Account created.", "success");
                await syncData();
            } catch (error) {
                if (error.status === 401) return expireSession("Session expired.");
                showToast(error.message, "error");
                render();
            }
        });

        root.querySelectorAll("[data-copy-id]").forEach((btn) => {
            btn.addEventListener("click", async () => {
                await navigator.clipboard?.writeText(btn.dataset.copyId);
                const prev = btn.textContent;
                btn.textContent = "Copied";
                setTimeout(() => {
                    btn.textContent = prev;
                }, 1200);
            });
        });

        root.querySelectorAll("[data-use-from]").forEach((btn) => {
            btn.addEventListener("click", () => {
                const id = btn.dataset.useFrom;
                state.opMode = "transfer";
                if (state.activeTab === "accounts") state.activeTab = "transfer";
                render();
                const select = root.querySelector("#transfer-from");
                if (select) select.value = id;
            });
        });

        root.querySelectorAll("[data-use-to]").forEach((btn) => {
            btn.addEventListener("click", () => {
                const id = btn.dataset.useTo;
                if (state.activeTab === "accounts") state.activeTab = "transfer";
                render();
                const toTransfer = root.querySelector("#transfer-to");
                const toInitial = root.querySelector("#initial-to");
                if (toTransfer) toTransfer.value = id;
                if (toInitial) toInitial.value = id;
            });
        });

        root.querySelectorAll("[data-op-mode]").forEach((btn) => {
            btn.addEventListener("click", () => {
                state.opMode = btn.dataset.opMode;
                render();
            });
        });

        root.querySelectorAll("[data-fill-to]").forEach((chip) => {
            chip.addEventListener("click", () => {
                const target =
                    state.opMode === "initial"
                        ? root.querySelector("#initial-to")
                        : root.querySelector("#transfer-to");
                if (target) target.value = chip.dataset.fillTo;
            });
        });

        root.querySelector("#regen-transfer-key")?.addEventListener("click", () => {
            state.transferKey = generateKey();
            const input = root.querySelector("#transfer-key");
            if (input) input.value = state.transferKey;
        });

        root.querySelector("#regen-initial-key")?.addEventListener("click", () => {
            state.initialKey = generateKey();
            const input = root.querySelector("#initial-key");
            if (input) input.value = state.initialKey;
        });

        const feedbackEl = root.querySelector("#transfer-feedback");
        const showFeedback = (msg, variant) => {
            if (!feedbackEl) return;
            feedbackEl.className = `notice notice-${variant}`;
            feedbackEl.textContent = msg;
        };

        root.querySelector("#transfer-form")?.addEventListener("submit", async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const btn = form.querySelector('button[type="submit"]');
            const fd = new FormData(form);
            const payload = {
                fromAccount: fd.get("fromAccount").trim(),
                toAccount: fd.get("toAccount").trim(),
                amount: Number(fd.get("amount")),
                idempotencyKey: fd.get("idempotencyKey").trim(),
            };

            if (payload.fromAccount === payload.toAccount) {
                showFeedback("Sender and recipient accounts must differ.", "error");
                return;
            }

            btn.disabled = true;
            btn.textContent = "Processing...";
            try {
                const res = await createTransaction(payload);
                saveReceipt({
                    kind: "transfer",
                    recordedAt: new Date().toISOString(),
                    ...payload,
                    transaction: res.transaction,
                });
                state.transferKey = generateKey();
                showToast(res.message, "success");
                await syncData();
                showFeedback(res.message, "success");
            } catch (error) {
                if (error.status === 401) return expireSession("Session expired.");
                showFeedback(error.message, "error");
                btn.disabled = false;
                btn.textContent = "Send Transfer";
            }
        });

        root.querySelector("#initial-funds-form")?.addEventListener("submit", async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const btn = form.querySelector('button[type="submit"]');
            const fd = new FormData(form);
            const payload = {
                toAccount: fd.get("toAccount").trim(),
                amount: Number(fd.get("amount")),
                idempotencyKey: fd.get("idempotencyKey").trim(),
            };

            btn.disabled = true;
            btn.textContent = "Processing...";
            try {
                const res = await createInitialFundsTransaction(payload);
                saveReceipt({
                    kind: "initial",
                    recordedAt: new Date().toISOString(),
                    ...payload,
                    transaction: res.transaction,
                });
                state.initialKey = generateKey();
                showToast(res.message, "success");
                await syncData();
                showFeedback(res.message, "success");
            } catch (error) {
                if (error.status === 401) return expireSession("Session expired.");
                showFeedback(error.message, "error");
                btn.disabled = false;
                btn.textContent = "Submit Initial Funds";
            }
        });

        root.querySelectorAll("[data-replay-index]").forEach((btn) => {
            btn.addEventListener("click", () => {
                const item = state.receipts[Number(btn.dataset.replayIndex)];
                if (!item) return;
                const tx = item.transaction || {};
                state.opMode = item.kind === "initial" ? "initial" : "transfer";
                if (state.opMode === "initial") {
                    state.initialKey = tx.idempotencyKey || item.idempotencyKey || state.initialKey;
                } else {
                    state.transferKey = tx.idempotencyKey || item.idempotencyKey || state.transferKey;
                }
                if (state.activeTab === "statements") state.activeTab = "transfer";
                render();

                if (state.opMode === "initial") {
                    root.querySelector("#initial-to").value = tx.toAccount || item.toAccount || "";
                    root.querySelector("#initial-amount").value = tx.amount ?? item.amount ?? "";
                } else {
                    if (tx.fromAccount) root.querySelector("#transfer-from").value = tx.fromAccount;
                    root.querySelector("#transfer-to").value = tx.toAccount || item.toAccount || "";
                    root.querySelector("#transfer-amount").value = tx.amount ?? item.amount ?? "";
                }
                showToast("Reference key loaded into form.", "info");
            });
        });

        root.querySelector("#clear-receipts-btn")?.addEventListener("click", () => {
            const userId = state.session?.user?._id;
            state.receipts = [];
            if (userId) localStorage.removeItem(`${RECEIPTS_PREFIX}${userId}`);
            render();
        });
    }

    render();
    syncData();
}
