import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
    initializeAppCheck, ReCaptchaV3Provider
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app-check.js";
import {
    getAuth, signInAnonymously, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {
    getDatabase, ref, set, get, onValue, push, update, remove, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";

const firebaseConfig = {
    apiKey: "AIzaSyAxr3t2I6d42CE4-ndWPa_R44cOQ3zTq38",
    authDomain: "hotpantst12.firebaseapp.com",
    databaseURL: "https://hotpantst12-default-rtdb.firebaseio.com",
    projectId: "hotpantst12",
    storageBucket: "hotpantst12.firebasestorage.app",
    messagingSenderId: "569015441039",
    appId: "1:569015441039:web:50091ce45da235f2c082fa"
};

const app = initializeApp(firebaseConfig);

// App Check con reCAPTCHA v3 (pega aquí tu Site Key pública de Firebase Console > App Check)
const APP_CHECK_SITE_KEY = "6LcXlj0uAAAAAHrLxScrPmNsOoaK1GJWh4Rft6Kv";
if (APP_CHECK_SITE_KEY && !APP_CHECK_SITE_KEY.startsWith("6LcXlj0uAAAAAHrLxScrPmNsOoaK1GJWh4Rft6Kv")) {
    initializeAppCheck(app, {
        provider: new ReCaptchaV3Provider(APP_CHECK_SITE_KEY),
        isTokenAutoRefreshEnabled: true
    });
}

const auth = getAuth(app);
const db = getDatabase(app);

const state = {
    roomId: null,
    uid: null,
    nickname: null,
    pointName: "Puppy Points",
    role: null,      // "owner" | "puppy"
    balance: 0,
    roomRef: null,
    unsubscribe: null
};

// --- DOM helpers ---
const $ = (id) => document.getElementById(id);
const showPairing = () => {
    $("screen-pairing").classList.remove("pp-hidden");
    $("screen-dashboard").classList.add("pp-hidden");
};
const showDashboard = () => {
    $("screen-pairing").classList.add("pp-hidden");
    $("screen-dashboard").classList.remove("pp-hidden");
};
const showError = (msg) => {
    const el = $("pp-pairing-error");
    el.textContent = msg;
    el.hidden = false;
};
const hideError = () => { $("pp-pairing-error").hidden = true; };

function escapeHtml(str) {
    return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

let toastTimer = null;
function showToast(msg) {
    const el = $("pp-toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("pp-hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("pp-hidden"), 2600);
}

// --- Fondo estrellado y luciérnagas (misma estética del sitio) ---
function initNightSky() {
    const starsContainer = document.querySelector(".stars-container");
    const firefliesContainer = document.querySelector(".fireflies-container");

    if (starsContainer && !starsContainer.children.length) {
        const starCount = window.innerWidth < 768 ? 45 : 85;
        for (let i = 0; i < starCount; i++) {
            const star = document.createElement("div");
            star.className = "star";
            const size = Math.random() * 2.5 + 1;
            star.style.width = `${size}px`;
            star.style.height = `${size}px`;
            star.style.left = `${Math.random() * 100}%`;
            star.style.top = `${Math.random() * 85}%`;
            star.style.setProperty("--duration", `${Math.random() * 3 + 2}s`);
            star.style.animationDelay = `${Math.random() * 4}s`;
            starsContainer.appendChild(star);
        }
    }

    if (firefliesContainer && !firefliesContainer.children.length) {
        const fireflyCount = window.innerWidth < 768 ? 12 : 20;
        for (let i = 0; i < fireflyCount; i++) {
            const f = document.createElement("div");
            f.className = "firefly";
            f.style.left = `${Math.random() * 95 + 2.5}%`;
            f.style.top = `${Math.random() * 60 + 35}%`;
            f.style.setProperty("--d-float", `${Math.random() * 5 + 6}s`);
            f.style.setProperty("--d-glow", `${Math.random() * 2 + 1.5}s`);
            f.style.animationDelay = `${Math.random() * 6}s`;
            firefliesContainer.appendChild(f);
        }
    }
}
initNightSky();

// --- Auth & URL invite param ---
let joinRole = "puppy";

function setAuthTab(tab) {
    document.querySelectorAll("[data-auth-tab]").forEach((b) => {
        b.classList.toggle("active", b.dataset.authTab === tab);
    });
    $("pp-auth-join").classList.toggle("pp-hidden", tab !== "join");
    $("pp-auth-create").classList.toggle("pp-hidden", tab !== "create");
    hideError();
}

document.querySelectorAll("[data-auth-tab]").forEach((btn) => {
    btn.addEventListener("click", () => setAuthTab(btn.dataset.authTab));
});

document.querySelectorAll("[data-join-role]").forEach((btn) => {
    btn.addEventListener("click", () => {
        joinRole = btn.dataset.joinRole;
        document.querySelectorAll("[data-join-role]").forEach((b) => {
            b.classList.toggle("active", b.dataset.joinRole === joinRole);
        });
        $("pp-join-pin-field").classList.toggle("pp-hidden", joinRole !== "owner");
        hideError();
    });
});

const urlRoom = new URLSearchParams(window.location.search).get("room")?.trim().toUpperCase();
if (urlRoom) {
    $("pp-join-code").value = urlRoom;
    setAuthTab("join");
}

function formatFirebaseError(e) {
    const code = e?.code || "";
    if (code === "auth/operation-not-allowed" || code === "auth/admin-restricted-operation") {
        return "Activa el inicio de sesión 'Anónimo' en Firebase Console → Authentication → Sign-in method.";
    }
    if (code.includes("app-check") || (e?.message || "").toLowerCase().includes("appcheck")) {
        return "Error de App Check / reCAPTCHA: revisa tu Site Key o desactiva Enforce mientras pruebas.";
    }
    if (code === "PERMISSION_DENIED" || (e?.message || "").includes("permission_denied")) {
        return "Permiso denegado en Realtime Database. Revisa las Reglas en Firebase Console.";
    }
    return e?.message || "Error de conexión con Firebase";
}

async function ensureAuth() {
    if (state.uid) return state.uid;
    if (auth.currentUser) {
        state.uid = auth.currentUser.uid;
        return state.uid;
    }
    const cred = await signInAnonymously(auth);
    state.uid = cred.user.uid;
    return state.uid;
}

onAuthStateChanged(auth, (user) => {
    if (!user) {
        signInAnonymously(auth).catch((e) => showError(formatFirebaseError(e)));
        return;
    }
    state.uid = user.uid;

    const saved = JSON.parse(localStorage.getItem("pp_session") || "null");
    // Si viene un código diferente por enlace de invitación, mostramos la pantalla para unirse a ese espacio
    if (saved?.roomId && (!urlRoom || urlRoom === saved.roomId)) {
        enterRoom(saved.roomId, saved.nickname, saved.pointName || "Puppy Points", saved.role);
    } else {
        showPairing();
    }
});

// --- Pairing: create room ---
$("pp-create-room").addEventListener("click", async () => {
    hideError();
    const nickname = $("pp-create-name").value.trim();
    const pointName = $("pp-pointname").value.trim() || "Puppy Points";
    const ownerPin = $("pp-create-pin").value.trim();
    if (!nickname) return showError("Escribe tu nombre");

    const btn = $("pp-create-room");
    const prevText = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Conectando…";

    try {
        const uid = await ensureAuth();
        const roomId = Math.random().toString(36).slice(2, 8).toUpperCase();
        await set(ref(db, `rooms/${roomId}`), {
            createdAt: serverTimestamp(),
            pointName,
            ownerPin: ownerPin || null,
            owner: { uid, name: nickname },
            puppy: null
        });
        enterRoom(roomId, nickname, pointName, "owner");
    } catch (e) {
        showError(formatFirebaseError(e));
    } finally {
        btn.disabled = false;
        btn.textContent = prevText;
    }
});

// --- Pairing: join room ---
$("pp-join-room").addEventListener("click", async () => {
    hideError();
    const nickname = $("pp-join-name").value.trim();
    const roomId = $("pp-join-code").value.trim().toUpperCase();
    const pin = $("pp-join-pin").value.trim();
    if (!roomId) return showError("Escribe el código del espacio");
    if (!nickname) return showError("Escribe tu nombre");

    const btn = $("pp-join-room");
    const prevText = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Entrando…";

    try {
        const uid = await ensureAuth();
        const snap = await get(ref(db, `rooms/${roomId}`));
        if (!snap.exists()) return showError("Código no encontrado");

        const room = snap.val();
        const pointName = room.pointName || "Puppy Points";

        if (joinRole === "owner") {
            const isSameUid = room.owner?.uid === uid;
            if (!isSameUid && room.ownerPin && room.ownerPin !== pin) {
                return showError("PIN de Owner incorrecto");
            }
            await update(ref(db, `rooms/${roomId}`), {
                owner: { uid, name: nickname }
            });
            enterRoom(roomId, nickname, pointName, "owner");
        } else {
            await update(ref(db, `rooms/${roomId}`), {
                puppy: { uid, name: nickname }
            });
            enterRoom(roomId, nickname, pointName, "puppy");
        }
    } catch (e) {
        showError(formatFirebaseError(e));
    } finally {
        btn.disabled = false;
        btn.textContent = prevText;
    }
});

function enterRoom(roomId, nickname, pointName, role) {
    state.roomId = roomId;
    state.nickname = nickname;
    state.pointName = pointName;
    state.role = role;
    state.roomRef = ref(db, `rooms/${roomId}`);

    localStorage.setItem("pp_session", JSON.stringify({ roomId, nickname, pointName, role }));
    document.body.classList.toggle("is-puppy", role === "puppy");

    showDashboard();
    $("pp-room-label").textContent = `Espacio ${roomId}`;
    $("pp-role-label").textContent = role === "owner" ? "Owner" : "Puppy";
    $("pp-user-name").textContent = nickname;
    $("pp-balance-name").textContent = pointName;

    if (state.unsubscribe) state.unsubscribe();
    state.unsubscribe = onValue(state.roomRef, (snap) => {
        const data = snap.val();
        if (!data) {
            localStorage.removeItem("pp_session");
            showPairing();
            showError("Este espacio ya no existe");
            return;
        }
        renderAll(data);
    });
}

// --- Copiar código de espacio / enlace de invitación ---
$("pp-copy-code").addEventListener("click", async () => {
    if (!state.roomId) return;
    try {
        await navigator.clipboard.writeText(state.roomId);
        showToast(`Código ${state.roomId} copiado 📋`);
    } catch {
        showToast(`Código: ${state.roomId}`);
    }
});

$("pp-invite-link").addEventListener("click", async () => {
    if (!state.roomId) return;
    const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${state.roomId}`;
    try {
        await navigator.clipboard.writeText(inviteUrl);
        showToast("Enlace de invitación copiado 🔗");
    } catch {
        showToast(`Comparte el código: ${state.roomId}`);
    }
});

// --- Rendering ---
function renderAll(data) {
    // Sincronizar nombre personalizado de puntos en tiempo real
    if (data.pointName && data.pointName !== state.pointName) {
        state.pointName = data.pointName;
        $("pp-balance-name").textContent = data.pointName;
        const saved = JSON.parse(localStorage.getItem("pp_session") || "null");
        if (saved) {
            saved.pointName = data.pointName;
            localStorage.setItem("pp_session", JSON.stringify(saved));
        }
    }

    // Estado de pareja conectada
    const partnerEl = $("pp-partner-status");
    const partner = state.role === "owner" ? data.puppy : data.owner;
    if (partner?.name) {
        partnerEl.textContent = `● Con ${partner.name}`;
        partnerEl.classList.add("connected");
    } else {
        partnerEl.textContent = "Esperando pareja…";
        partnerEl.classList.remove("connected");
    }

    // Balance = suma de transacciones
    const tx = data.transactions || {};
    const balance = Object.values(tx).reduce((s, t) => s + (Number(t.amount) || 0), 0);
    state.balance = balance;
    const balEl = $("pp-balance");
    balEl.textContent = balance;
    balEl.classList.toggle("negative", balance < 0);

    renderHome(data);
    renderList("pp-tasks-list", data.tasks, (item, id) => renderTask(item, id), "No hay tareas aún. ¡Crea la primera!");
    renderList("pp-rewards-list", data.rewards, (item, id) => renderReward(item, id), "No hay recompensas aún.");
    renderList("pp-punishments-list", data.punishments, (item, id) => renderPunishment(item, id), "No hay castigos registrados.");
    renderList("pp-wishlist-list", data.wishlist, (item, id) => renderWish(item, id), "La lista de deseos está vacía.");
    renderList("pp-history-list", data.transactions, (item, id) => renderTx(item, id), "Aún no hay movimientos de puntos.");
}

function renderHome(data) {
    const presence = data.presence || {};
    const myRole = state.role || "owner";
    const partnerRole = myRole === "owner" ? "puppy" : "owner";
    const meP = presence[myRole] || {};
    const partnerP = presence[partnerRole] || {};
    const partnerInfo = data[partnerRole];

    // Modo actual mío
    $("pp-home-mode").textContent = meP.mode || "Disponible";
    $("pp-home-mode-sub").textContent = meP.modeNote || "Toca cambiar para actualizar tu estado";

    // Actividad actual mía ("Ahora mismo")
    $("pp-home-activity").textContent = meP.activity || "Sin actividad";
    if (meP.activitySince) {
        const t = new Date(meP.activitySince).toLocaleTimeString("es", { hour: "numeric", minute: "2-digit" });
        $("pp-home-since").textContent = `Desde ${t}`;
    } else {
        $("pp-home-since").textContent = "Actualiza lo que estás haciendo";
    }

    // Tarjetas de Mood (Tú y Tu Pareja)
    $("pp-mood-me-name").textContent = `${state.nickname || "Tú"} (tú)`;
    $("pp-mood-me-emoji").textContent = meP.moodEmoji || "🥰";
    $("pp-mood-me-label").textContent = meP.moodLabel || "Feliz";
    $("pp-mood-me-act").textContent = meP.activity || meP.mode || "—";
    $("pp-home-my-mood").textContent = `${meP.moodEmoji || "🥰"} ${meP.moodLabel || "Feliz"}`;

    $("pp-mood-partner-name").textContent = partnerInfo?.name || (partnerRole === "puppy" ? "Puppy" : "Owner");
    $("pp-mood-partner-emoji").textContent = partnerP.moodEmoji || (partnerInfo?.name ? "✨" : "🐾");
    $("pp-mood-partner-label").textContent = partnerP.moodLabel || (partnerInfo?.name ? "Conectado/a" : "Esperando…");
    $("pp-mood-partner-act").textContent = partnerP.activity || partnerP.mode || "—";

    // Puntos de hoy
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const todayPts = Object.values(data.transactions || {}).reduce((sum, tx) => {
        if ((tx.createdAt || 0) >= startOfDay.getTime() && (tx.amount || 0) > 0) {
            return sum + Number(tx.amount);
        }
        return sum;
    }, 0);
    $("pp-home-today-pts").textContent = `+${todayPts} hoy`;

    // Progreso de tareas
    const taskArr = Object.values(data.tasks || {});
    const totalTasks = taskArr.length;
    const doneTasks = taskArr.filter((t) => t.status === "done" || t.pendingReview).length;
    const pct = totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0;
    $("pp-home-tasks-count").textContent = `${doneTasks} de ${totalTasks}`;
    $("pp-home-tasks-bar").style.width = `${pct}%`;
}

function renderList(containerId, map, renderFn, emptyText) {
    const el = $(containerId);
    if (!el) return;
    el.innerHTML = "";
    if (!map || !Object.keys(map).length) {
        el.innerHTML = `<div class="pp-empty">${escapeHtml(emptyText)}</div>`;
        return;
    }
    Object.entries(map)
        .sort((a, b) => (b[1].createdAt || 0) - (a[1].createdAt || 0))
        .forEach(([id, item]) => el.appendChild(renderFn(item, id)));
}

function card({ title, desc, badge, meta, right, actions, done }) {
    const div = document.createElement("div");
    div.className = `pp-item${done ? " pp-item--done" : ""}`;
    div.innerHTML = `
      <div class="pp-item-main">
        <div class="pp-item-top">
          <div class="pp-item-title">${escapeHtml(title)}</div>
          ${badge || ""}
        </div>
        ${desc ? `<div class="pp-item-desc">${escapeHtml(desc)}</div>` : ""}
        ${meta ? `<div class="pp-item-meta">${escapeHtml(meta)}</div>` : ""}
      </div>
      ${right ? `<div class="pp-item-right">${right}</div>` : ""}
      ${actions ? `<div class="pp-item-actions">${actions}</div>` : ""}
    `;
    return div;
}

const canDelete = (item) => state.role === "owner" || item.createdBy === state.uid;

const renderTask = (t, id) => {
    const isDone = t.status === "done";
    const isRepeatable = t.repeatable !== false;
    let badge = "";
    if (isDone) badge = `<span class="pp-kind-pill pp-kind-pill--done">✓ Completada</span>`;
    else if (t.pendingReview) badge = `<span class="pp-kind-pill">⏳ Por aprobar</span>`;
    else if (!isRepeatable) badge = `<span class="pp-kind-pill">Única</span>`;

    let actions = "";
    if (state.role === "owner") {
        if (!isDone) {
            actions += `<button class="pp-mini pp-mini--gold" data-action="complete-task" data-id="${id}">${t.pendingReview ? "Aprobar ✓" : "Completar"}</button>`;
        } else {
            actions += `<button class="pp-mini pp-mini--ghost" data-action="reopen-task" data-id="${id}">Reactivar</button>`;
        }
        actions += `<button class="pp-mini pp-mini--ghost" data-action="delete-item" data-col="tasks" data-id="${id}" title="Eliminar">🗑</button>`;
    } else if (!isDone && !t.pendingReview) {
        actions += `<button class="pp-mini" data-action="request-task" data-id="${id}">¡Hecha!</button>`;
    }

    return card({
        title: t.title,
        desc: t.description || "",
        badge,
        right: `<span class="pp-points-tag">+${t.points}</span>`,
        actions,
        done: isDone
    });
};

const renderReward = (r, id) => {
    const canAfford = state.balance >= (Number(r.cost) || 0);
    const pendingCount = Number(r.pendingCount) || 0;
    const badge = pendingCount > 0
        ? `<span class="pp-kind-pill pp-kind-pill--action">🎁 ${pendingCount} por entregar</span>`
        : "";

    let actions = `<button class="pp-mini pp-mini--gold" data-action="redeem-reward" data-id="${id}" ${canAfford ? "" : "disabled"}>Canjear</button>`;
    if (state.role === "owner" && pendingCount > 0) {
        actions += `<button class="pp-mini" data-action="fulfill-reward" data-id="${id}">Entregada ✓</button>`;
    }
    if (canDelete(r)) {
        actions += `<button class="pp-mini pp-mini--ghost" data-action="delete-item" data-col="rewards" data-id="${id}" title="Eliminar">🗑</button>`;
    }

    return card({
        title: r.title,
        desc: r.description || "",
        badge,
        right: `<span class="pp-cost-tag">${r.cost} pts</span>`,
        actions
    });
};

const renderPunishment = (p, id) => {
    const actions = state.role === "owner"
        ? `<button class="pp-mini pp-mini--danger" data-action="apply-punishment" data-id="${id}">Aplicar</button>
           <button class="pp-mini pp-mini--ghost" data-action="delete-item" data-col="punishments" data-id="${id}" title="Eliminar">🗑</button>`
        : "";

    return card({
        title: p.title,
        desc: p.description || "",
        right: `<span class="pp-points-tag pp-points-tag--neg">-${p.points}</span>`,
        actions
    });
};

const renderWish = (w, id) => {
    const isAction = w.kind === "action";
    const kindBadge = isAction
        ? `<span class="pp-kind-pill pp-kind-pill--action">💞 Acción</span>`
        : `<span class="pp-kind-pill">🎁 Objeto</span>`;
    const statusBadge = w.converted
        ? `<span class="pp-kind-pill pp-kind-pill--done">✓ En recompensas</span>`
        : "";

    let actions = "";
    if (state.role === "owner" && !w.converted) {
        actions += `<button class="pp-mini pp-mini--gold" data-action="convert-wish" data-id="${id}">Pasar a recompensas</button>`;
    }
    if (canDelete(w)) {
        actions += `<button class="pp-mini pp-mini--ghost" data-action="delete-item" data-col="wishlist" data-id="${id}" title="Eliminar">🗑</button>`;
    }

    return card({
        title: w.title,
        desc: w.description || "",
        badge: `${kindBadge}${statusBadge}`,
        actions,
        done: Boolean(w.converted)
    });
};

const TX_ICONS = {
    task: "📋",
    reward: "🎁",
    punishment: "⚡",
    manual: "✨"
};

const renderTx = (t, _id) => {
    const icon = TX_ICONS[t.type] || "•";
    const when = t.createdAt
        ? new Date(t.createdAt).toLocaleString("es", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })
        : "";
    return card({
        title: `${icon} ${t.reason || "Ajuste"}`,
        desc: `${t.by || "Sistema"}${when ? ` · ${when}` : ""}`,
        right: `<span class="pp-points-tag ${t.amount < 0 ? "pp-points-tag--neg" : ""}">${t.amount > 0 ? "+" : ""}${t.amount}</span>`
    });
};

// --- Modal logic ---
let modalState = { type: null, wishId: null, adjustSign: 1, wishKind: "item", moodEmoji: "🥰" };

function setSegmented(attr, val) {
    document.querySelectorAll(`[${attr}]`).forEach((btn) => {
        btn.classList.toggle("active", btn.getAttribute(attr) === String(val));
    });
}

document.querySelectorAll("[data-adjust-sign]").forEach((btn) => {
    btn.addEventListener("click", () => {
        modalState.adjustSign = Number(btn.dataset.adjustSign);
        setSegmented("data-adjust-sign", modalState.adjustSign);
    });
});

document.querySelectorAll("[data-wish-kind]").forEach((btn) => {
    btn.addEventListener("click", () => {
        modalState.wishKind = btn.dataset.wishKind;
        setSegmented("data-wish-kind", modalState.wishKind);
    });
});

document.querySelectorAll("[data-mode-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
        document.querySelectorAll("[data-mode-preset]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        $("pp-modal-title-input").value = btn.dataset.modePreset;
        $("pp-modal-desc-input").value = btn.dataset.modeSub || "";
    });
});

document.querySelectorAll("[data-mood-emoji]").forEach((btn) => {
    btn.addEventListener("click", () => {
        document.querySelectorAll("[data-mood-emoji]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        modalState.moodEmoji = btn.dataset.moodEmoji;
        $("pp-modal-title-input").value = btn.dataset.moodLabel || "";
    });
});

function openModal(type, extra = {}) {
    modalState = { type, wishId: extra.wishId || null, adjustSign: 1, wishKind: "item", moodEmoji: "🥰" };
    $("pp-modal-form").reset();
    document.querySelectorAll(".pp-preset-btn").forEach((b) => b.classList.remove("active"));

    const show = (id, visible) => $(id).classList.toggle("pp-hidden", !visible);
    show("pp-field-adjust-mode", type === "manual-plus" || type === "manual-minus");
    show("pp-field-wish-kind", type === "wish");
    show("pp-field-mode-presets", type === "mode");
    show("pp-field-mood-presets", type === "mood");
    show("pp-field-title", type !== "convert-wish");
    show("pp-field-desc", type !== "convert-wish" && type !== "settings" && type !== "activity" && type !== "mood");
    show("pp-field-points", !["wish", "settings", "mode", "activity", "mood"].includes(type));
    show("pp-field-repeatable", type === "task");

    $("pp-modal-title-input").required = (type !== "convert-wish");
    $("pp-modal-points-input").required = !["wish", "settings", "mode", "activity", "mood"].includes(type);

    const titles = {
        task: "Nueva tarea",
        reward: "Nueva recompensa",
        punishment: "Nuevo castigo",
        wish: "Nuevo deseo",
        "manual-plus": "Ajuste libre de puntos",
        "manual-minus": "Ajuste libre de puntos",
        "convert-wish": "Convertir deseo en recompensa",
        settings: "Personalizar puntos",
        mode: "Cambiar modo actual",
        activity: "¿Qué estás haciendo ahora?",
        mood: "Tu estado de ánimo"
    };
    $("pp-modal-title").textContent = titles[type] || "Nuevo";

    if (type === "manual-plus" || type === "manual-minus") {
        modalState.adjustSign = type === "manual-minus" ? -1 : 1;
        setSegmented("data-adjust-sign", modalState.adjustSign);
        $("pp-label-title").textContent = "Motivo";
        $("pp-modal-title-input").placeholder = "Ej. Se portó súper bien / Desobedeció";
        $("pp-label-points").textContent = "Cantidad de puntos";
        $("pp-modal-points-input").value = "10";
    } else if (type === "wish") {
        setSegmented("data-wish-kind", "item");
        $("pp-label-title").textContent = "¿Qué deseas?";
        $("pp-modal-title-input").placeholder = "Ej. Collar nuevo o masaje de 20 min";
    } else if (type === "convert-wish") {
        $("pp-label-points").textContent = `Costo en ${state.pointName}`;
        $("pp-modal-points-input").value = extra.defaultCost || "50";
    } else if (type === "settings") {
        $("pp-label-title").textContent = "Nombre de los puntos";
        $("pp-modal-title-input").value = state.pointName;
        $("pp-modal-title-input").placeholder = "Puppy Points / Kitty Points";
    } else if (type === "mode") {
        $("pp-label-title").textContent = "Modo actual";
        $("pp-modal-title-input").placeholder = "Ej. workmode, ocupado, modo puppy…";
    } else if (type === "activity") {
        $("pp-label-title").textContent = "Actividad actual";
        $("pp-modal-title-input").placeholder = "Ej. Estudiando, jugando, cocinando…";
    } else if (type === "mood") {
        $("pp-label-title").textContent = "Estado / Mood";
        $("pp-modal-title-input").placeholder = "Ej. Feliz, cansado/a, mimoso/a…";
    } else {
        $("pp-label-title").textContent = "Título";
        $("pp-modal-title-input").placeholder = "";
        $("pp-label-points").textContent = type === "reward" ? "Costo en puntos" : "Puntos";
        $("pp-modal-points-input").value = type === "reward" ? "30" : "10";
    }

    $("pp-modal").classList.remove("pp-hidden");
}

document.querySelectorAll("[data-open-modal]").forEach((btn) => {
    btn.addEventListener("click", () => openModal(btn.dataset.openModal));
});

$("pp-settings-btn")?.addEventListener("click", () => openModal("settings"));
$("pp-modal-close").addEventListener("click", () => $("pp-modal").classList.add("pp-hidden"));
$("pp-modal").addEventListener("click", (e) => {
    if (e.target.id === "pp-modal") $("pp-modal").classList.add("pp-hidden");
});

$("pp-modal-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!state.roomId) return;

    const type = modalState.type;
    const title = $("pp-modal-title-input").value.trim();
    const desc = $("pp-modal-desc-input").value.trim();
    const points = Math.abs(parseInt($("pp-modal-points-input").value, 10) || 0);
    const path = `rooms/${state.roomId}`;

    try {
        if (type === "settings") {
            if (!title) return;
            await update(ref(db, path), { pointName: title });
            showToast(`Puntos renombrados a "${title}"`);
        } else if (type === "convert-wish" && modalState.wishId) {
            if (!points) return;
            const snap = await get(ref(db, `${path}/wishlist/${modalState.wishId}`));
            const w = snap.val();
            if (w) {
                await push(ref(db, `${path}/rewards`), {
                    title: w.title,
                    description: w.description || "",
                    cost: points,
                    createdBy: state.uid,
                    createdAt: Date.now()
                });
                await update(ref(db, `${path}/wishlist/${modalState.wishId}`), { converted: true });
                showToast("Deseo añadido a Recompensas 🎁");
            }
        } else {
            if (!title) return;
            const base = {
                title,
                description: desc,
                createdBy: state.uid,
                createdAt: Date.now()
            };

            if (type === "task") {
                const repeatable = $("pp-modal-repeatable-input").checked;
                await push(ref(db, `${path}/tasks`), { ...base, points, repeatable, status: "open" });
                showToast("Tarea añadida 📋");
            } else if (type === "reward") {
                await push(ref(db, `${path}/rewards`), { ...base, cost: points });
                showToast("Recompensa añadida 🎁");
            } else if (type === "punishment") {
                await push(ref(db, `${path}/punishments`), { ...base, points });
                showToast("Castigo añadido ⚡");
            } else if (type === "wish") {
                await push(ref(db, `${path}/wishlist`), { ...base, kind: modalState.wishKind });
                showToast("Deseo guardado 🌠");
            } else if (type === "manual-plus" || type === "manual-minus") {
                if (!points) return;
                const amount = points * modalState.adjustSign;
                await push(ref(db, `${path}/transactions`), {
                    amount,
                    reason: title,
                    type: "manual",
                    by: state.nickname,
                    createdAt: Date.now()
                });
                showToast(`${amount > 0 ? "+" : ""}${amount} ${state.pointName}`);
            } else if (type === "mode") {
                await update(ref(db, `${path}/presence/${state.role}`), {
                    mode: title,
                    modeNote: desc,
                    updatedAt: Date.now()
                });
                showToast(`Modo: ${title}`);
            } else if (type === "activity") {
                await update(ref(db, `${path}/presence/${state.role}`), {
                    activity: title,
                    activitySince: Date.now(),
                    updatedAt: Date.now()
                });
                showToast("Actividad actualizada ✨");
            } else if (type === "mood") {
                await update(ref(db, `${path}/presence/${state.role}`), {
                    moodEmoji: modalState.moodEmoji || "✨",
                    moodLabel: title,
                    updatedAt: Date.now()
                });
                showToast(`Mood: ${modalState.moodEmoji} ${title}`);
            }
        }

        $("pp-modal").classList.add("pp-hidden");
    } catch (err) {
        console.error(err);
        showToast("Error al guardar");
    }
});

// --- Tab switching ---
function switchTab(tabName) {
    document.querySelectorAll(".pp-tab").forEach((x) => {
        x.classList.toggle("active", x.dataset.tab === tabName);
    });
    document.querySelectorAll(".pp-panel").forEach((x) => {
        x.classList.toggle("active", x.dataset.panel === tabName);
    });
}

document.querySelectorAll(".pp-tab").forEach((t) => {
    t.addEventListener("click", () => switchTab(t.dataset.tab));
});

$("pp-go-tasks")?.addEventListener("click", () => switchTab("tasks"));

// --- Leave ---
$("pp-leave").addEventListener("click", () => {
    localStorage.removeItem("pp_session");
    if (state.unsubscribe) state.unsubscribe();
    location.reload();
});

// --- Delegated action buttons ---
document.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn || !state.roomId) return;
    const { action, id, col } = btn.dataset;
    const path = `rooms/${state.roomId}`;

    try {
        if (action === "complete-task") {
            const snap = await get(ref(db, `${path}/tasks/${id}`));
            const t = snap.val();
            if (!t) return;
            await push(ref(db, `${path}/transactions`), {
                amount: Number(t.points) || 0,
                reason: t.title,
                type: "task",
                by: state.nickname,
                createdAt: Date.now()
            });
            if (t.repeatable === false) {
                await update(ref(db, `${path}/tasks/${id}`), { status: "done", pendingReview: false });
            } else {
                await update(ref(db, `${path}/tasks/${id}`), { pendingReview: false });
            }
            showToast(`+${t.points} ${state.pointName} ✨`);
        } else if (action === "reopen-task") {
            await update(ref(db, `${path}/tasks/${id}`), { status: "open", pendingReview: false });
            showToast("Tarea reactivada");
        } else if (action === "request-task") {
            await update(ref(db, `${path}/tasks/${id}`), { pendingReview: true });
            showToast("Enviada al Owner para aprobar 🐾");
        } else if (action === "redeem-reward") {
            const snap = await get(ref(db, `${path}/rewards/${id}`));
            const r = snap.val();
            if (!r) return;
            const cost = Number(r.cost) || 0;
            if (state.balance < cost) {
                showToast(`Te faltan ${cost - state.balance} ${state.pointName}`);
                return;
            }
            await push(ref(db, `${path}/transactions`), {
                amount: -cost,
                reason: r.title,
                type: "reward",
                by: state.nickname,
                createdAt: Date.now()
            });
            await update(ref(db, `${path}/rewards/${id}`), {
                pendingCount: (Number(r.pendingCount) || 0) + 1
            });
            showToast(`¡Canjeaste "${r.title}"! 🎁`);
        } else if (action === "fulfill-reward") {
            const snap = await get(ref(db, `${path}/rewards/${id}`));
            const r = snap.val();
            if (!r) return;
            const next = Math.max(0, (Number(r.pendingCount) || 1) - 1);
            await update(ref(db, `${path}/rewards/${id}`), { pendingCount: next });
            showToast("Recompensa marcada como entregada ✓");
        } else if (action === "apply-punishment") {
            const snap = await get(ref(db, `${path}/punishments/${id}`));
            const p = snap.val();
            if (!p) return;
            const pts = Number(p.points) || 0;
            await push(ref(db, `${path}/transactions`), {
                amount: -pts,
                reason: p.title,
                type: "punishment",
                by: state.nickname,
                createdAt: Date.now()
            });
            showToast(`-${pts} ${state.pointName} ⚡`);
        } else if (action === "convert-wish") {
            openModal("convert-wish", { wishId: id, defaultCost: "50" });
        } else if (action === "delete-item" && col) {
            await remove(ref(db, `${path}/${col}/${id}`));
            showToast("Eliminado");
        }
    } catch (err) {
        console.error(err);
        showToast("No se pudo completar la acción");
    }
});
