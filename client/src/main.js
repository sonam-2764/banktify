import { getSavedSession } from "./services/api.js";
import { mountAuthPage } from "./pages/AuthPage.js";
import { mountDashboardPage } from "./pages/DashboardPage.js";

const root = document.getElementById("app");

function start() {
    const session = getSavedSession();
    if (session?.user && session?.token) {
        mountDashboardPage(root, session, start);
    } else {
        mountAuthPage(root, (newSession) => {
            mountDashboardPage(root, newSession, start);
        });
    }
}

start();
