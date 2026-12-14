import { loginUser, registerUser, saveSession } from "../services/api.js";
import { showToast } from "../utils/format.js";

export function mountAuthPage(root, onAuthenticated) {
    let mode = "login";

    function render() {
        const isLogin = mode === "login";
        root.innerHTML = `
            <main class="auth-layout">
                <section class="auth-box">
                    <div class="auth-header">
                        <span class="brand-mark">B</span>
                        <div>
                            <h1>Banktify</h1>
                            <p>Account and ledger portal</p>
                        </div>
                    </div>

                    <div class="tabs" role="tablist">
                        <button type="button" class="tab ${isLogin ? "active" : ""}" data-auth-mode="login">Sign In</button>
                        <button type="button" class="tab ${!isLogin ? "active" : ""}" data-auth-mode="register">Register</button>
                    </div>

                    <form id="auth-form" class="form">
                        ${
                            !isLogin
                                ? `
                            <label class="field">
                                <span>Full Name</span>
                                <input type="text" name="name" placeholder="Sonam Kumari" required autocomplete="name" />
                            </label>
                        `
                                : ""
                        }

                        <label class="field">
                            <span>Email</span>
                            <input type="email" name="email" placeholder="name@example.com" required autocomplete="email" />
                        </label>

                        <label class="field">
                            <div class="field-row">
                                <span>Password</span>
                                <button type="button" id="toggle-pw" class="text-btn">Show</button>
                            </div>
                            <input id="auth-password" type="password" name="password" placeholder="Minimum 6 characters" required minlength="6" autocomplete="${isLogin ? "current-password" : "new-password"}" />
                        </label>

                        <button type="submit" class="btn btn-primary btn-block">
                            ${isLogin ? "Sign In" : "Create Account"}
                        </button>
                    </form>

                    <div id="auth-error" class="notice notice-error hidden" role="alert"></div>
                </section>
            </main>
        `;

        root.querySelectorAll("[data-auth-mode]").forEach((btn) => {
            btn.addEventListener("click", () => {
                mode = btn.dataset.authMode;
                render();
            });
        });

        const pwInput = root.querySelector("#auth-password");
        const toggleBtn = root.querySelector("#toggle-pw");
        toggleBtn?.addEventListener("click", () => {
            const hidden = pwInput.type === "password";
            pwInput.type = hidden ? "text" : "password";
            toggleBtn.textContent = hidden ? "Hide" : "Show";
        });

        const form = root.querySelector("#auth-form");
        const errBox = root.querySelector("#auth-error");

        form.addEventListener("submit", async (e) => {
            e.preventDefault();
            errBox.classList.add("hidden");
            const submitBtn = form.querySelector('button[type="submit"]');
            const origText = submitBtn.textContent;
            submitBtn.disabled = true;
            submitBtn.textContent = isLogin ? "Signing in..." : "Creating account...";

            const fd = new FormData(form);
            try {
                const payload = isLogin
                    ? await loginUser({
                          email: fd.get("email").trim(),
                          password: fd.get("password"),
                      })
                    : await registerUser({
                          name: fd.get("name").trim(),
                          email: fd.get("email").trim(),
                          password: fd.get("password"),
                      });

                const session = { user: payload.user, token: payload.token };
                saveSession(session);
                showToast(isLogin ? "Signed in." : "Account registered.", "success");
                onAuthenticated(session);
            } catch (error) {
                errBox.textContent = error.message;
                errBox.classList.remove("hidden");
            } finally {
                submitBtn.disabled = false;
                submitBtn.textContent = origText;
            }
        });
    }

    render();
}
