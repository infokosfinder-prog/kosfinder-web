
import { createClient } from
    "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const SUPABASE_URL = "https://qfxsiuaagrrwniulnylk.supabase.co";
const SUPABASE_KEY = "sb_publishable_6NWCSvT06U96RozngaIdQQ_cLt4qDBI";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function initNotifications() {
    const bell = document.querySelector(".kf-notification");

    if (!bell || bell.dataset.notificationReady === "true") return;

    bell.dataset.notificationReady = "true";

    // Hilangkan indikator oranye statis bawaan HTML/CSS.
    bell.querySelectorAll("*").forEach(element => {
        if (/dot|badge|indicator|unread|notification-count/i.test(element.className?.baseVal || element.className || "")) {
            element.remove();
        }
    });

    const style = document.createElement("style");

    style.textContent = `
        .kf-notification {
            position: relative;
            cursor: pointer;
        }

        .kf-notification::before,
        .kf-notification::after {
            content: none !important;
            display: none !important;
        }

        .kf-notification-count {
            position: absolute;
            top: 2px;
            right: 1px;
            min-width: 19px;
            height: 19px;
            padding: 0 4px;
            display: flex;
            align-items: center;
            justify-content: center;
            border: 2px solid white;
            border-radius: 20px;
            background: #ffbd24;
            color: #43216e;
            font-size: 10px;
            font-weight: 800;
            box-sizing: border-box;
        }

        .kf-notification-count[hidden] {
            display: none !important;
        }

        .kf-notification-panel {
            position: fixed;
            z-index: 99999;
            width: min(390px, calc(100vw - 24px));
            max-height: min(520px, calc(100vh - 110px));
            overflow: hidden;
            border: 1px solid #eadcf7;
            border-radius: 18px;
            background: white;
            box-shadow: 0 15px 45px rgba(38,16,62,.18);
            font-family: Poppins, sans-serif;
        }

        .kf-notification-panel[hidden] {
            display: none !important;
        }

        .kf-notification-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            padding: 19px 20px;
            border-bottom: 1px solid #eee7f5;
        }

        .kf-notification-heading strong {
            display: block;
            color: #291344;
            font-size: 16px;
            font-weight: 800;
        }

        .kf-notification-heading span {
            display: block;
            margin-top: 3px;
            color: #978aa5;
            font-size: 11px;
        }

        .kf-notification-read-all {
            padding: 8px 11px;
            border: 0;
            border-radius: 9px;
            background: #f2e8ff;
            color: #7136b5;
            font-family: inherit;
            font-size: 10px;
            font-weight: 700;
            cursor: pointer;
        }

        .kf-notification-read-all:disabled {
            opacity: .45;
            cursor: default;
        }

        .kf-notification-list {
            max-height: 390px;
            overflow-y: auto;
        }

        .kf-notification-item {
            width: 100%;
            display: flex;
            align-items: flex-start;
            gap: 12px;
            padding: 16px 19px;
            border: 0;
            border-bottom: 1px solid #f1ebf6;
            background: white;
            text-align: left;
            cursor: pointer;
            font-family: inherit;
        }

        .kf-notification-item:hover {
            background: #faf7ff;
        }

        .kf-notification-item.unread {
            background: #f8f2ff;
        }

        .kf-notification-icon {
            width: 40px;
            height: 40px;
            min-width: 40px;
            display: flex;
            align-items: center;
            justify-content: center;
            border-radius: 12px;
            background: #eee3ff;
            color: #7838bd;
        }

        .kf-notification-icon svg {
            width: 21px;
            height: 21px;
            stroke: currentColor;
            fill: none;
            stroke-width: 1.8;
            stroke-linecap: round;
            stroke-linejoin: round;
        }

        .kf-notification-content {
            flex: 1;
            min-width: 0;
        }

        .kf-notification-content strong {
            display: block;
            margin-bottom: 4px;
            color: #291344;
            font-size: 12px;
            font-weight: 700;
        }

        .kf-notification-content p {
            margin: 0;
            color: #786b87;
            font-size: 11px;
            line-height: 1.65;
            overflow-wrap: anywhere;
        }

        .kf-notification-content time {
            display: block;
            margin-top: 7px;
            color: #a094ae;
            font-size: 10px;
        }

        .kf-notification-unread-dot {
            width: 8px;
            height: 8px;
            min-width: 8px;
            margin-top: 6px;
            border-radius: 50%;
            background: #803dc4;
        }

        .kf-notification-empty {
            padding: 42px 20px;
            text-align: center;
        }

        .kf-notification-empty-icon {
            width: 60px;
            height: 60px;
            display: flex;
            align-items: center;
            justify-content: center;
            margin: 0 auto 13px;
            border-radius: 50%;
            background: #f2e8ff;
            color: #7838bd;
        }

        .kf-notification-empty-icon svg {
            width: 27px;
            height: 27px;
            stroke: currentColor;
            fill: none;
            stroke-width: 1.8;
            stroke-linecap: round;
            stroke-linejoin: round;
        }

        .kf-notification-empty strong {
            display: block;
            color: #291344;
            font-size: 13px;
        }

        .kf-notification-empty p {
            margin: 5px 0 0;
            color: #978aa5;
            font-size: 11px;
        }

        .kf-notification-error {
            padding: 25px 20px;
            color: #bd3434;
            text-align: center;
            font-size: 11px;
        }
    `;

    document.head.appendChild(style);

    const bellCount = document.createElement("span");
    bellCount.className = "kf-notification-count";
    bellCount.hidden = true;
    bell.appendChild(bellCount);

    const panel = document.createElement("section");
    panel.className = "kf-notification-panel";
    panel.hidden = true;

    panel.innerHTML = `
        <div class="kf-notification-header">
            <div class="kf-notification-heading">
                <strong>Notifikasi</strong>
                <span id="kfNotificationSubtitle">Memuat...</span>
            </div>

            <button type="button"
                class="kf-notification-read-all"
                id="kfNotificationReadAll">
                Tandai semua dibaca
            </button>
        </div>

        <div class="kf-notification-list" id="kfNotificationList"></div>
    `;

    document.body.appendChild(panel);

    const list = panel.querySelector("#kfNotificationList");
    const subtitle = panel.querySelector("#kfNotificationSubtitle");
    const readAll = panel.querySelector("#kfNotificationReadAll");

    let notifications = [];
    let unreadCount = 0;

    const emptyIcon = `
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/>
            <path d="M10 21h4"/>
        </svg>
    `;

    function formatDate(value) {
        return new Intl.DateTimeFormat("id-ID", {
            day: "numeric",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        }).format(new Date(value));
    }

    function iconFor(type) {
        if (type === "kos_created") {
            return `
                <svg viewBox="0 0 24 24">
                    <path d="M3 10 12 3l9 7"/>
                    <path d="M5 9v12h14V9"/>
                    <path d="M9 21v-7h6v7"/>
                </svg>`;
        }

        if (type === "kos_status") {
            return `
                <svg viewBox="0 0 24 24">
                    <path d="m5 12 4 4L19 6"/>
                    <circle cx="12" cy="12" r="10"/>
                </svg>`;
        }

        return `
            <svg viewBox="0 0 24 24">
                <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                <circle cx="10" cy="7" r="4"/>
                <path d="M20 8v6m-3-3h6"/>
            </svg>`;
    }

    function updateBadge(count) {
        unreadCount = count;

        bellCount.hidden = count === 0;
        bellCount.textContent = count > 99 ? "99+" : String(count);

        subtitle.textContent = count > 0
            ? `${count} notifikasi belum dibaca`
            : "Semua notifikasi telah dibaca";

        readAll.disabled = count === 0;
    }

    function renderNotifications() {
        list.replaceChildren();

        if (notifications.length === 0) {
            const empty = document.createElement("div");
            empty.className = "kf-notification-empty";

            empty.innerHTML = `
                <div class="kf-notification-empty-icon">
                    ${emptyIcon}
                </div>
                <strong>Belum Ada Notifikasi</strong>
                <p>Aktivitas baru akan muncul di sini.</p>
            `;

            list.appendChild(empty);
            return;
        }

        notifications.forEach(item => {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "kf-notification-item";

            if (!item.is_read) {
                button.classList.add("unread");
            }

            const icon = document.createElement("div");
            icon.className = "kf-notification-icon";
            icon.innerHTML = iconFor(item.type);

            const content = document.createElement("div");
            content.className = "kf-notification-content";

            const title = document.createElement("strong");
            title.textContent = item.title;

            const message = document.createElement("p");
            message.textContent = item.message;

            const time = document.createElement("time");
            time.textContent = formatDate(item.created_at);

            content.append(title, message, time);
            button.append(icon, content);

            if (!item.is_read) {
                const dot = document.createElement("span");
                dot.className = "kf-notification-unread-dot";
                button.appendChild(dot);
            }

            button.addEventListener("click", async () => {
                if (!item.is_read) {
                    const { error } = await supabase
                        .from("admin_notifications")
                        .update({ is_read: true })
                        .eq("id", item.id);

                    if (error) {
                        alert("Gagal memperbarui notifikasi.");
                        console.error(error);
                        return;
                    }
                }

                if (item.link) {
                    window.location.href = item.link;
                } else {
                    await loadNotifications();
                }
            });

            list.appendChild(button);
        });
    }

    async function loadNotifications() {
        try {
            const [dataResult, countResult] = await Promise.all([
                supabase
                    .from("admin_notifications")
                    .select("id,type,title,message,link,is_read,created_at")
                    .order("created_at", { ascending: false })
                    .limit(30),

                supabase
                    .from("admin_notifications")
                    .select("id", { count: "exact", head: true })
                    .eq("is_read", false)
            ]);

            if (dataResult.error) throw dataResult.error;
            if (countResult.error) throw countResult.error;

            notifications = dataResult.data || [];

            updateBadge(countResult.count || 0);
            renderNotifications();

        } catch (error) {
            console.error("Notifikasi gagal dimuat:", error);

            list.innerHTML = `
                <div class="kf-notification-error">
                    Notifikasi gagal dimuat. Periksa koneksi dan
                    konfigurasi tabel Supabase.
                </div>
            `;
        }
    }

    function positionPanel() {
        const rect = bell.getBoundingClientRect();

        panel.style.top = Math.min(
            rect.bottom + 12,
            window.innerHeight - 120
        ) + "px";

        panel.style.right = Math.max(
            12,
            window.innerWidth - rect.right
        ) + "px";

        panel.style.left = "auto";
    }

    bell.addEventListener("click", event => {
        event.stopPropagation();

        if (panel.hidden) {
            positionPanel();
            panel.hidden = false;
            bell.setAttribute("aria-expanded", "true");
            loadNotifications();
        } else {
            panel.hidden = true;
            bell.setAttribute("aria-expanded", "false");
        }
    });

    panel.addEventListener("click", event => event.stopPropagation());

    document.addEventListener("click", event => {
        if (
            !panel.hidden &&
            !panel.contains(event.target) &&
            !bell.contains(event.target)
        ) {
            panel.hidden = true;
            bell.setAttribute("aria-expanded", "false");
        }
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            panel.hidden = true;
            bell.setAttribute("aria-expanded", "false");
        }
    });

    window.addEventListener("resize", () => {
        if (!panel.hidden) positionPanel();
    });

    window.addEventListener("scroll", () => {
        if (!panel.hidden) positionPanel();
    }, true);

    readAll.addEventListener("click", async () => {
        if (unreadCount === 0) return;

        readAll.disabled = true;

        try {
            const { error } = await supabase
                .from("admin_notifications")
                .update({ is_read: true })
                .eq("is_read", false);

            if (error) throw error;

            await loadNotifications();

        } catch (error) {
            console.error(error);
            alert("Gagal menandai notifikasi sebagai dibaca.");
        }
    });

    // Muat notifikasi saat halaman dibuka
    await loadNotifications();

    // Periksa notifikasi baru setiap 15 detik
    window.setInterval(loadNotifications, 15000);
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initNotifications);
} else {
    initNotifications();
}
