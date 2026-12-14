import { escapeHtml, formatMoney, shortId } from "../utils/format.js";

export function renderStatementTable(receipts) {
    if (!receipts.length) {
        return `
            <div class="empty">
                No transactions recorded in this session yet.
            </div>
        `;
    }

    const rows = receipts
        .map((item, idx) => {
            const tx = item.transaction || {};
            const status = escapeHtml(tx.status || "COMPLETED");
            const typeLabel = item.kind === "initial" ? "Initial Funds" : "Transfer";
            const key = tx.idempotencyKey || item.idempotencyKey || "";

            return `
                <tr>
                    <td>${escapeHtml(new Date(item.recordedAt).toLocaleString())}</td>
                    <td>${typeLabel}</td>
                    <td class="mono" title="${escapeHtml(tx.fromAccount || "")}">${escapeHtml(shortId(tx.fromAccount || "-"))}</td>
                    <td class="mono" title="${escapeHtml(tx.toAccount || "")}">${escapeHtml(shortId(tx.toAccount || "-"))}</td>
                    <td class="num">${escapeHtml(formatMoney(tx.amount ?? item.amount))}</td>
                    <td><span class="badge badge-${status}">${status}</span></td>
                    <td class="mono" title="${escapeHtml(key)}">${escapeHtml(shortId(key))}</td>
                    <td class="num">
                        <button type="button" class="btn btn-secondary btn-xs" data-replay-index="${idx}">Reuse key</button>
                    </td>
                </tr>
            `;
        })
        .join("");

    return `
        <div class="table-wrap">
            <table class="table">
                <thead>
                    <tr>
                        <th>Time</th>
                        <th>Type</th>
                        <th>From</th>
                        <th>To</th>
                        <th class="num">Amount</th>
                        <th>Status</th>
                        <th>Reference</th>
                        <th class="num">Action</th>
                    </tr>
                </thead>
                <tbody>
                    ${rows}
                </tbody>
            </table>
        </div>
    `;
}
