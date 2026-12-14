import { escapeHtml } from "../utils/format.js";

export function renderNavbar({ user, activeTab }) {
    const tabs = [
        { id: "overview", label: "Overview" },
        { id: "accounts", label: "Accounts" },
        { id: "transfer", label: "Transfer" },
        { id: "statements", label: "Statements" },
    ];

    const navHtml = tabs
        .map(
            (tab) =>
                `<button type="button" class="nav-link ${activeTab === tab.id ? "active" : ""}" data-nav="${tab.id}">${tab.label}</button>`
        )
        .join("");

    return `
        <header class="topbar">
            <div class="topbar-inner">
                <div class="topbar-brand">
                    <span class="brand-mark">B</span>
                    <span class="brand-text">Banktify</span>
                </div>

                <nav class="topbar-nav" aria-label="Primary navigation">
                    ${navHtml}
                </nav>

                <div class="topbar-user">
                    <div class="user-info">
                        <span class="user-name">${escapeHtml(user?.name || "User")}</span>
                        <span class="user-email">${escapeHtml(user?.email || "")}</span>
                    </div>
                    <button id="refresh-btn" type="button" class="btn btn-secondary btn-sm">Refresh</button>
                    <button id="logout-btn" type="button" class="btn btn-danger-soft btn-sm">Sign out</button>
                </div>
            </div>
        </header>
    `;
}
