import { escapeHtml, formatMoney, shortId } from "../utils/format.js";

export function renderTransferPanel({ accounts, balances, opMode, transferKey, initialKey }) {
    const activeAccounts = accounts.filter((acc) => acc.status === "ACTIVE");

    const fromOptions = activeAccounts
        .map(
            (acc) =>
                `<option value="${escapeHtml(acc._id)}">${escapeHtml(shortId(acc._id))} — ${escapeHtml(formatMoney(balances[acc._id] ?? 0, acc.currency || "INR"))}</option>`
        )
        .join("");

    const quickChips = activeAccounts
        .map(
            (acc) =>
                `<button type="button" class="chip" data-fill-to="${escapeHtml(acc._id)}" title="${escapeHtml(acc._id)}">${escapeHtml(shortId(acc._id))}</button>`
        )
        .join("");

    const isTransfer = opMode === "transfer";

    return `
        <section class="card">
            <div class="card-header">
                <div>
                    <h2>Transfer Funds</h2>
                    <p class="card-sub">Execute a standard transfer or a system initial-funds deposit.</p>
                </div>
            </div>

            <div class="tabs" role="tablist">
                <button type="button" class="tab ${isTransfer ? "active" : ""}" data-op-mode="transfer">Account Transfer</button>
                <button type="button" class="tab ${!isTransfer ? "active" : ""}" data-op-mode="initial">System Initial Funds</button>
            </div>

            <form id="transfer-form" class="form ${isTransfer ? "" : "hidden"}">
                <label class="field">
                    <span>From Account</span>
                    <select id="transfer-from" name="fromAccount" required>
                        <option value="">Select account</option>
                        ${fromOptions}
                    </select>
                </label>

                <label class="field">
                    <span>To Account ID</span>
                    <input id="transfer-to" type="text" name="toAccount" class="mono" placeholder="Destination account ID" required />
                </label>

                ${
                    activeAccounts.length > 1
                        ? `<div class="chip-group"><span class="chip-label">Your accounts:</span><div class="chips">${quickChips}</div></div>`
                        : ""
                }

                <label class="field">
                    <span>Amount (INR)</span>
                    <input id="transfer-amount" type="number" name="amount" min="1" step="0.01" placeholder="1000" required />
                </label>

                <label class="field">
                    <div class="field-row">
                        <span>Idempotency Key</span>
                        <button type="button" id="regen-transfer-key" class="text-btn">New key</button>
                    </div>
                    <input id="transfer-key" type="text" name="idempotencyKey" class="mono" value="${escapeHtml(transferKey)}" required />
                </label>

                <button type="submit" class="btn btn-primary btn-block">Send Transfer</button>
            </form>

            <form id="initial-funds-form" class="form ${!isTransfer ? "" : "hidden"}">
                <p class="notice notice-info">
                    Calls <code>POST /api/transactions/system/initial-funds</code>. Requires an authenticated user with <code>systemUser: true</code>.
                </p>

                <label class="field">
                    <span>To Account ID</span>
                    <input id="initial-to" type="text" name="toAccount" class="mono" placeholder="Target account ID" required />
                </label>

                ${
                    activeAccounts.length > 0
                        ? `<div class="chip-group"><span class="chip-label">Your accounts:</span><div class="chips">${quickChips}</div></div>`
                        : ""
                }

                <label class="field">
                    <span>Amount (INR)</span>
                    <input id="initial-amount" type="number" name="amount" min="1" step="0.01" placeholder="10000" required />
                </label>

                <label class="field">
                    <div class="field-row">
                        <span>Idempotency Key</span>
                        <button type="button" id="regen-initial-key" class="text-btn">New key</button>
                    </div>
                    <input id="initial-key" type="text" name="idempotencyKey" class="mono" value="${escapeHtml(initialKey)}" required />
                </label>

                <button type="submit" class="btn btn-primary btn-block">Submit Initial Funds</button>
            </form>

            <div id="transfer-feedback" class="notice hidden" role="status"></div>
        </section>
    `;
}
