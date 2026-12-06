
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const SUPABASE_URL = "https://qfxsiuaagrrwniulnylk.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_6NWCSvT06U96RozngaIdQQ_cLt4qDBI";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const $ = (id) => document.getElementById(id);
const ITEMS_PER_PAGE = 5;

let allUsers = [];
let filteredUsers = [];
let currentPage = 1;
let selectedUserId = null;

const elements = {
    total: $("totalUsers"),
    admins: $("adminUsers"),
    regular: $("regularUsers"),
    search: $("searchUsers"),
    filter: $("roleFilter"),
    tableBody: $("usersTableBody"),
    paginationInfo: $("paginationInfo"),
    pagination: $("paginationButtons"),
    alert: $("pageAlert"),
    userModal: $("userModal"),
    userModalContent: $("userModalContent")
};

// ==========================================
// FUNGSI UMUM
// ==========================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

function showAlert(message, type = "info") {
    if (!elements.alert) return;

    elements.alert.textContent = message;
    elements.alert.className = `page-alert ${type}`;
    elements.alert.hidden = false;

    clearTimeout(showAlert.timer);

    showAlert.timer = setTimeout(() => {
        elements.alert.hidden = true;
    }, 4200);
}

function getRoleLabel(role) {
    return String(role || "user").toLowerCase() === "admin"
        ? "Administrator"
        : "Pengguna";
}

function getRoleClass(role) {
    return String(role || "user").toLowerCase() === "admin"
        ? "admin"
        : "user";
}

// ==========================================
// CEK LOGIN DAN AKSES ADMIN
// ==========================================

async function checkAdminAccess() {
    const { data, error: authError } = await supabase.auth.getUser();
    const user = data?.user;

    if (authError || !user) {
        window.location.href = "login.html";
        return null;
    }

    const { data: ownProfile, error } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

    if (
        error ||
        !ownProfile ||
        String(ownProfile.role).toLowerCase() !== "admin"
    ) {
        alert("Akses hanya untuk Admin.");
        window.location.href = "index.html";
        return null;
    }

    // Mengambil identitas admin yang sedang login.
    const metadata = user.user_metadata || {};
    const email = user.email || "Email tidak tersedia";

    const name =
        metadata.full_name ||
        metadata.name ||
        email.split("@")[0];

    const initial = name.trim().charAt(0).toUpperCase() || "A";

    if ($("adminName")) $("adminName").textContent = name;
    if ($("adminAvatar")) $("adminAvatar").textContent = initial;

    if ($("profileName")) $("profileName").textContent = name;
    if ($("profileEmail")) $("profileEmail").textContent = email;
    if ($("profileAvatar")) $("profileAvatar").textContent = initial;

    return user;
}

// ==========================================
// DROPDOWN PROFIL ADMIN
// ==========================================

const profileToggle = $("profileToggle");
const profileModal = $("profileModal");
const profileOverlay = $("profileOverlay");
const profileClose = $("profileClose");
const logoutButton = $("logoutButton");

function openProfile() {
    if (!profileModal || !profileOverlay || !profileToggle) return;

    profileModal.classList.add("show");
    profileOverlay.classList.add("show");
    profileToggle.setAttribute("aria-expanded", "true");
}

function closeProfile() {
    if (!profileModal || !profileOverlay || !profileToggle) return;

    profileModal.classList.remove("show");
    profileOverlay.classList.remove("show");
    profileToggle.setAttribute("aria-expanded", "false");
}

profileToggle?.addEventListener("click", () => {
    const isOpen = profileToggle.getAttribute("aria-expanded") === "true";

    if (isOpen) {
        closeProfile();
    } else {
        openProfile();
    }
});

profileClose?.addEventListener("click", closeProfile);
profileOverlay?.addEventListener("click", closeProfile);

// ==========================================
// LOGOUT
// ==========================================

logoutButton?.addEventListener("click", async () => {
    const confirmed = confirm("Apakah kamu yakin ingin keluar dari akun?");

    if (!confirmed) return;

    logoutButton.disabled = true;
    logoutButton.textContent = "Memproses...";

    const { error } = await supabase.auth.signOut();

    if (error) {
        showAlert("Gagal logout: " + error.message, "error");

        logoutButton.disabled = false;
        logoutButton.innerHTML =
            '<span aria-hidden="true">↪</span> Logout';

        return;
    }

    window.location.href = "login.html";
});

// ==========================================
// SIDEBAR RESPONSIVE
// ==========================================

const sidebar = $("adminSidebar");
const sidebarOverlay = $("adminSidebarOverlay");
const mobileMenuToggle = $("mobileMenuToggle");

function closeSidebar() {
    sidebar?.classList.remove("open");
    sidebarOverlay?.classList.remove("show");
}

mobileMenuToggle?.addEventListener("click", () => {
    sidebar?.classList.toggle("open");
    sidebarOverlay?.classList.toggle("show");
});

sidebarOverlay?.addEventListener("click", closeSidebar);

// ==========================================
// MENGAMBIL DATA PENGGUNA
// ==========================================

async function fetchUsers() {
    elements.tableBody.innerHTML = `
        <tr>
            <td colspan="4" class="table-message">
                Memuat data pengguna...
            </td>
        </tr>
    `;

    // Tabel profiles yang digunakan saat ini memiliki kolom id dan role.
    const { data, error } = await supabase
        .from("profiles")
        .select("id, role")
        .order("id", { ascending: true });

    if (error) {
        console.error("Gagal mengambil data pengguna:", error);

        elements.tableBody.innerHTML = `
            <tr>
                <td colspan="4" class="table-message">
                    Gagal memuat data. Periksa izin SELECT pada tabel profiles untuk Admin.
                    (${escapeHTML(error.message)})
                </td>
            </tr>
        `;

        elements.total.textContent = "—";
        elements.admins.textContent = "—";
        elements.regular.textContent = "—";
        elements.paginationInfo.textContent = "Data tidak dapat dimuat.";
        elements.pagination.innerHTML = "";

        return;
    }

    allUsers = data || [];

    elements.total.textContent =
        allUsers.length.toLocaleString("id-ID");

    elements.admins.textContent =
        allUsers.filter(
            user => String(user.role).toLowerCase() === "admin"
        ).length.toLocaleString("id-ID");

    elements.regular.textContent =
        allUsers.filter(
            user => String(user.role).toLowerCase() !== "admin"
        ).length.toLocaleString("id-ID");

    applyFilters();
}

// ==========================================
// PENCARIAN DAN FILTER
// ==========================================

function applyFilters() {
    const query = elements.search.value.trim().toLowerCase();
    const role = elements.filter.value;

    filteredUsers = allUsers.filter((user) => {
        const matchesSearch = String(user.id)
            .toLowerCase()
            .includes(query);

        const normalizedRole =
            String(user.role || "user").toLowerCase() === "admin"
                ? "admin"
                : "user";

        const matchesRole =
            role === "all" || normalizedRole === role;

        return matchesSearch && matchesRole;
    });

    currentPage = 1;
    renderUsers();
}

// ==========================================
// MENAMPILKAN TABEL
// ==========================================

function renderUsers() {
    const totalPages = Math.max(
        1,
        Math.ceil(filteredUsers.length / ITEMS_PER_PAGE)
    );

    if (currentPage > totalPages) {
        currentPage = totalPages;
    }

    const start = (currentPage - 1) * ITEMS_PER_PAGE;

    const pageUsers = filteredUsers.slice(
        start,
        start + ITEMS_PER_PAGE
    );

    if (!pageUsers.length) {
        elements.tableBody.innerHTML = `
            <tr>
                <td colspan="4" class="table-message">
                    Tidak ada akun yang sesuai dengan pencarian.
                </td>
            </tr>
        `;
    } else {
        elements.tableBody.innerHTML = pageUsers.map((user, index) => {
            const roleLabel = getRoleLabel(user.role);
            const roleClass = getRoleClass(user.role);
            const id = escapeHTML(user.id);
            const initial = roleClass === "admin" ? "A" : "P";

            return `
                <tr>
                    <td class="number-col">${start + index + 1}</td>

                    <td class="user-id-cell">
                        <div class="user-id-wrap">
                            <span class="user-initial">${initial}</span>
                            <span class="user-id-text" title="${id}">
                                ${id}
                            </span>
                        </div>
                    </td>

                    <td>
                        <span class="role-badge ${roleClass}">
                            ${roleLabel}
                        </span>
                    </td>

                    <td>
                        <div class="row-actions">
                            <button
                                type="button"
                                class="icon-action"
                                data-action="view"
                                data-user-id="${id}"
                                aria-label="Lihat detail akun"
                                title="Lihat detail"
                            >
                                <svg viewBox="0 0 24 24" aria-hidden="true">
                                    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/>
                                    <circle cx="12" cy="12" r="3"/>
                                </svg>
                            </button>

                            <button
                                type="button"
                                class="icon-action"
                                data-action="copy"
                                data-user-id="${id}"
                                aria-label="Salin ID akun"
                                title="Salin ID"
                            >
                                <svg viewBox="0 0 24 24" aria-hidden="true">
                                    <rect x="8" y="8" width="12" height="12" rx="2"/>
                                    <path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>
                                </svg>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join("");
    }

    const shownFrom = filteredUsers.length ? start + 1 : 0;
    const shownTo = Math.min(
        start + ITEMS_PER_PAGE,
        filteredUsers.length
    );

    elements.paginationInfo.textContent =
        `Menampilkan ${shownFrom}–${shownTo} dari ${filteredUsers.length} akun`;

    renderPagination(totalPages);
}

// ==========================================
// PAGINATION
// ==========================================

function renderPagination(totalPages) {
    elements.pagination.innerHTML = "";

    const addButton = (
        label,
        page,
        disabled = false,
        active = false
    ) => {
        const button = document.createElement("button");

        button.type = "button";
        button.className = `page-button${active ? " active" : ""}`;
        button.textContent = label;
        button.disabled = disabled;

        button.addEventListener("click", () => {
            currentPage = page;
            renderUsers();
        });

        elements.pagination.appendChild(button);
    };

    addButton("‹", currentPage - 1, currentPage === 1);

    for (let page = 1; page <= totalPages; page++) {
        if (
            totalPages > 7 &&
            page > 3 &&
            page < totalPages - 1 &&
            Math.abs(page - currentPage) > 1
        ) {
            if (page === 4 || page === totalPages - 2) {
                const dots = document.createElement("span");

                dots.className = "page-ellipsis";
                dots.textContent = "…";

                elements.pagination.appendChild(dots);
            }

            continue;
        }

        addButton(
            String(page),
            page,
            false,
            page === currentPage
        );
    }

    addButton("›", currentPage + 1, currentPage === totalPages);
}

// ==========================================
// DETAIL PENGGUNA
// ==========================================

function openUserDetail(userId) {
    const user = allUsers.find(item => item.id === userId);

    if (!user) return;

    selectedUserId = user.id;

    elements.userModalContent.innerHTML = `
        <div class="detail-list">
            <div class="detail-row">
                <small>ID Pengguna</small>
                <strong>${escapeHTML(user.id)}</strong>
            </div>

            <div class="detail-row">
                <small>Peran Akun</small>
                <strong>${escapeHTML(getRoleLabel(user.role))}</strong>
            </div>
        </div>

        <p class="profile-note">
            Email, nama lengkap, dan tanggal pendaftaran belum tersedia
            pada kolom tabel profiles yang digunakan halaman ini.
        </p>
    `;

    elements.userModal.hidden = false;
}

function closeUserDetail() {
    if (!elements.userModal) return;

    elements.userModal.hidden = true;
    selectedUserId = null;
}

// ==========================================
// AKSI PADA TABEL
// ==========================================

elements.tableBody.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-action]");

    if (!button) return;

    const userId = button.dataset.userId;

    if (button.dataset.action === "view") {
        openUserDetail(userId);
    }

    if (button.dataset.action === "copy") {
        try {
            await navigator.clipboard.writeText(userId);
            showAlert("ID pengguna berhasil disalin.", "success");
        } catch {
            showAlert(
                "Browser tidak mengizinkan penyalinan otomatis.",
                "error"
            );
        }
    }
});

$("closeUserModal")?.addEventListener("click", closeUserDetail);
$("doneUserModal")?.addEventListener("click", closeUserDetail);

elements.userModal?.addEventListener("click", (event) => {
    if (event.target === elements.userModal) {
        closeUserDetail();
    }
});

$("copyUserId")?.addEventListener("click", async () => {
    if (!selectedUserId) return;

    try {
        await navigator.clipboard.writeText(selectedUserId);
        showAlert("ID pengguna berhasil disalin.", "success");
    } catch {
        showAlert("Gagal menyalin ID pengguna.", "error");
    }
});

// ==========================================
// EVENT PENCARIAN DAN FILTER
// ==========================================

elements.search.addEventListener("input", applyFilters);
elements.filter.addEventListener("change", applyFilters);

// ==========================================
// EKSPOR DATA CSV
// ==========================================

$("exportUsers")?.addEventListener("click", () => {
    if (!filteredUsers.length) {
        showAlert("Tidak ada data untuk diekspor.", "info");
        return;
    }

    const rows = [
        ["ID Pengguna", "Peran Akun"],
        ...filteredUsers.map(user => [
            user.id,
            getRoleLabel(user.role)
        ])
    ];

    const csv = rows
        .map(row =>
            row.map(value =>
                `"${String(value ?? "").replace(/"/g, '""')}"`
            ).join(",")
        )
        .join("\r\n");

    const blob = new Blob(
        ["\uFEFF" + csv],
        { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "data-pengguna-kosfinder.csv";

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);

    showAlert("Data pengguna berhasil diekspor.", "success");
});

// ==========================================
// TOMBOL ESCAPE
// ==========================================

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
        closeProfile();
        closeUserDetail();
        closeSidebar();
    }
});

// ==========================================
// INISIALISASI HALAMAN
// ==========================================

async function initializePage() {
    const admin = await checkAdminAccess();

    if (!admin) return;

    await fetchUsers();
}

initializePage();
