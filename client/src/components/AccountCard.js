import { escapeHtml, formatMoney, shortId } from "../utils/format.js";

export function renderAccountCard(account, balance) {
    const safeId = escapeHtml(account._id);
    const safeStatus = escapeHtml(account.status || "ACTIVE");
    const safeCurrency = escapeHtml(account.currency || "INR");

    return `
        <div class="account-row">
            <div class="account-row-main">
                <div class="account-row-top">
                    <span class="account-label">${safeCurrency} Account</span>
                    <span class="badge badge-${safeStatus}">${safeStatus}</span>
                </div>
                <div class="account-balance">${escapeHtml(formatMoney(balance, account.currency || "INR"))}</div>
                <div class="account-id mono" title="${safeId}">${safeId}</div>
            </div>
            <div class="account-row-actions">
                <button type="button" class="btn btn-secondary btn-xs" data-copy-id="${safeId}" title="Copy ${safeId}">Copy ID</button>
                <button type="button" class="btn btn-secondary btn-xs" data-use-from="${safeId}">From (${escapeHtml(shortId(account._id))})</button>
                <button type="button" class="btn btn-secondary btn-xs" data-use-to="${safeId}">To (${escapeHtml(shortId(account._id))})</button>
            </div>
        </div>
    `;
}
