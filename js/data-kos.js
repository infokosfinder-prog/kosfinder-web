
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const SUPABASE_URL = "https://qfxsiuaagrrwniulnylk.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_6NWCSvT06U96RozngaIdQQ_cLt4qDBI";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const STORAGE_BUCKET = "kos-images";
const ITEMS_PER_PAGE = 5;

const $ = id => document.getElementById(id);

const totalKosElement = $("totalKos");
const publishedKosElement = $("publishedKos");
const draftKosElement = $("draftKos");
const searchInput = $("searchKos");
const filterStatus = $("filterStatus");

const loadingState = $("loadingState");
const errorState = $("errorState");
const errorMessage = $("errorMessage");
const emptyState = $("emptyState");

const tableWrapper = $("tableWrapper");
const tableBody = $("kosTableBody");
const kosGrid = $("kosGrid");

const paginationArea = $("paginationArea");
const paginationInfo = $("paginationInfo");
const paginationButtons = $("paginationButtons");

const tableViewBtn = $("tableViewBtn");
const gridViewBtn = $("gridViewBtn");

const detailModal = $("detailModal");
const detailContent = $("detailContent");
const closeDetailModal = $("closeDetailModal");

const deleteModal = $("deleteModal");
const cancelDelete = $("cancelDelete");
const confirmDelete = $("confirmDelete");

const retryButton = $("retryButton");
const adminAvatar = $("adminAvatar");

let allKos = [];
let filteredKos = [];
let currentPage = 1;
let currentView = "table";
let kosToDelete = null;
let isDeleting = false;


// =========================================
// FUNGSI BANTU
// =========================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

function formatRupiah(value) {
    const amount = Number(value);

    if (!Number.isFinite(amount)) return "Harga belum tersedia";

    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0
    }).format(amount);
}

function formatDate(value) {
    if (!value) return "-";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "-";

    return new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric"
    }).format(date);
}

function getStatusLabel(status) {
    return String(status || "").toLowerCase() === "published"
        ? "Published"
        : "Draft";
}

function getStatusClass(status) {
    return String(status || "").toLowerCase() === "published"
        ? "published"
        : "draft";
}

function getPhotoUrl(path) {
    if (!path) return "";

    return supabase.storage
        .from(STORAGE_BUCKET)
        .getPublicUrl(path).data.publicUrl || "";
}

function showToast(message, type = "success") {
    const container = $("toastContainer");
    const toast = document.createElement("div");

    toast.className = `toast-message ${type}`;
    toast.textContent = message;

    container.appendChild(toast);

    setTimeout(() => toast.remove(), 4000);
}

function showLoading() {
    loadingState.hidden = false;
    errorState.hidden = true;
    emptyState.hidden = true;
    tableWrapper.hidden = true;
    kosGrid.hidden = true;
    paginationArea.hidden = true;
}

function hideAllContentStates() {
    loadingState.hidden = true;
    errorState.hidden = true;
    emptyState.hidden = true;
    tableWrapper.hidden = true;
    kosGrid.hidden = true;
    paginationArea.hidden = true;
}


// =========================================
// PEMERIKSAAN ADMIN
// =========================================

async function checkAdminAccess() {
    const {
        data: { user },
        error: authError
    } = await supabase.auth.getUser();

    if (authError || !user) {
        window.location.href = "login.html";
        return null;
    }

    const { data: profile, error } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

    if (error || !profile || profile.role !== "admin") {
        alert("Akses hanya untuk Admin.");
        window.location.href = "index.html";
        return null;
    }

    const metadata = user.user_metadata || {};
    const email = user.email || "Email tidak tersedia";
    const name = metadata.full_name || metadata.name || email.split("@")[0];
    const initial = name.trim().charAt(0).toUpperCase() || "A";

    $("adminName").textContent = name;
    adminAvatar.textContent = initial;
    $("profileName").textContent = name;
    $("profileEmail").textContent = email;
    $("profileAvatar").textContent = initial;

    return user;
}


// =========================================
// PROFIL ADMIN DAN LOGOUT
// =========================================

const profileToggle = $("profileToggle");
const profileModal = $("profileModal");
const profileOverlay = $("profileOverlay");
const profileClose = $("profileClose");
const logoutButton = $("logoutButton");

function openProfile() {
    profileModal.classList.add("show");
    profileOverlay.classList.add("show");
    profileToggle.setAttribute("aria-expanded", "true");
}

function closeProfile() {
    profileModal.classList.remove("show");
    profileOverlay.classList.remove("show");
    profileToggle.setAttribute("aria-expanded", "false");
}

profileToggle.addEventListener("click", openProfile);
profileClose.addEventListener("click", closeProfile);
profileOverlay.addEventListener("click", closeProfile);

document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeProfile();
});

logoutButton.addEventListener("click", async () => {
    const confirmed = confirm("Apakah kamu yakin ingin keluar dari akun?");
    if (!confirmed) return;

    logoutButton.disabled = true;
    logoutButton.innerHTML = "Memproses...";

    try {
        const { error } = await supabase.auth.signOut();
        if (error) throw error;

        window.location.href = "login.html";

    } catch (error) {
        console.error("Logout gagal:", error);
        alert("Gagal logout: " + error.message);

        logoutButton.disabled = false;
        logoutButton.innerHTML = "<span aria-hidden=\"true\">↪</span> Logout";
    }
});


// =========================================
// AMBIL DATA KOS
// =========================================

async function fetchKosData() {
    showLoading();

    try {
        const { data: kosData, error: kosError } = await supabase
            .from("kos")
            .select("*")
            .order("created_at", { ascending: false });

        if (kosError) throw kosError;

        allKos = kosData || [];

        if (allKos.length) {
            const ids = allKos.map(kos => kos.id);

            const { data: images, error: imageError } = await supabase
                .from("kos_images")
                .select("id, kos_id, storage_path, is_primary")
                .in("kos_id", ids);

            if (imageError) throw imageError;

            allKos = allKos.map(kos => {
                const kosImages = (images || [])
                    .filter(image => String(image.kos_id) === String(kos.id))
                    .sort((a, b) =>
                        Number(b.is_primary) - Number(a.is_primary)
                    );

                return {
                    ...kos,
                    images: kosImages,
                    photoUrl: kosImages.length
                        ? getPhotoUrl(kosImages[0].storage_path)
                        : ""
                };
            });
        }

        updateStatistics();
        applyFilters();

    } catch (error) {
        console.error(error);

        hideAllContentStates();
        errorState.hidden = false;
        errorMessage.textContent = error.message;
    }
}


// =========================================
// STATISTIK
// =========================================

function updateStatistics() {
    totalKosElement.textContent = allKos.length;

    publishedKosElement.textContent = allKos.filter(
        kos => String(kos.status).toLowerCase() === "published"
    ).length;

    draftKosElement.textContent = allKos.filter(
        kos => String(kos.status).toLowerCase() === "draft"
    ).length;
}


// =========================================
// PENCARIAN DAN FILTER
// =========================================

function applyFilters() {
    const keyword = searchInput.value.trim().toLowerCase();
    const status = filterStatus.value;

    filteredKos = allKos.filter(kos => {
        const name = String(kos.nama_kos || "").toLowerCase();
        const address = String(kos.alamat || "").toLowerCase();

        return (
            (name.includes(keyword) || address.includes(keyword)) &&
            (status === "all" ||
                String(kos.status).toLowerCase() === status)
        );
    });

    currentPage = 1;
    renderCurrentPage();
}

searchInput.addEventListener("input", applyFilters);
filterStatus.addEventListener("change", applyFilters);


// =========================================
// PAGINATION
// =========================================

function getCurrentPageData() {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredKos.slice(start, start + ITEMS_PER_PAGE);
}

function createPageButton(label, disabled, active = false) {
    const button = document.createElement("button");

    button.type = "button";
    button.className = "page-button";
    button.textContent = label;
    button.disabled = disabled;

    if (active) button.classList.add("active");

    return button;
}

function renderPagination() {
    const totalPages = Math.ceil(filteredKos.length / ITEMS_PER_PAGE);

    if (!filteredKos.length) {
        paginationArea.hidden = true;
        return;
    }

    paginationArea.hidden = false;

    const start = (currentPage - 1) * ITEMS_PER_PAGE + 1;
    const end = Math.min(currentPage * ITEMS_PER_PAGE, filteredKos.length);

    paginationInfo.textContent =
        `Menampilkan ${start}–${end} dari ${filteredKos.length} data kos`;

    paginationButtons.replaceChildren();

    const previous = createPageButton("←", currentPage <= 1);

    previous.addEventListener("click", () => {
        if (currentPage > 1) {
            currentPage--;
            renderCurrentPage();
        }
    });

    paginationButtons.appendChild(previous);

    for (let page = 1; page <= totalPages; page++) {
        const button = createPageButton(
            String(page),
            false,
            page === currentPage
        );

        button.addEventListener("click", () => {
            currentPage = page;
            renderCurrentPage();
        });

        paginationButtons.appendChild(button);
    }

    const next = createPageButton("→", currentPage >= totalPages);

    next.addEventListener("click", () => {
        if (currentPage < totalPages) {
            currentPage++;
            renderCurrentPage();
        }
    });

    paginationButtons.appendChild(next);
}


// =========================================
// RENDER HALAMAN
// =========================================

function renderCurrentPage() {
    hideAllContentStates();

    if (!filteredKos.length) {
        emptyState.hidden = false;

        const hasData = allKos.length > 0;

        $("emptyTitle").textContent = hasData
            ? "Data Tidak Ditemukan"
            : "Belum Ada Data Kos";

        $("emptyDescription").textContent = hasData
            ? "Tidak ada data yang sesuai dengan pencarian atau filter."
            : "Tambahkan data kos pertama untuk mulai mengelola KosFinder.";

        return;
    }

    const pageData = getCurrentPageData();

    if (currentView === "table") {
        tableWrapper.hidden = false;
        renderTable(pageData);
    } else {
        kosGrid.hidden = false;
        renderGrid(pageData);
    }

    renderPagination();
}


// =========================================
// IKON AKSI SVG
// =========================================

function detailIcon() {
    return `
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="7"></circle>
            <path d="m20 20-4-4"></path>
        </svg>
    `;
}

function editIcon() {
    return `
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m16 4 4 4"></path>
            <path d="M4 20l4.5-1 11-11a2.1 2.1 0 0 0-4-4l-11 11L4 20z"></path>
        </svg>
    `;
}

function deleteIcon() {
    return `
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 6h18"></path>
            <path d="M8 6V4h8v2"></path>
            <path d="m19 6-1 14H6L5 6"></path>
            <path d="M10 11v5M14 11v5"></path>
        </svg>
    `;
}


// =========================================
// TABEL DATA KOS
// =========================================

function renderTable(data) {
    tableBody.replaceChildren();

    const startNumber = (currentPage - 1) * ITEMS_PER_PAGE;

    data.forEach((kos, index) => {
        const row = document.createElement("tr");

        const photo = kos.photoUrl
            ? `<img class="kos-photo" src="${escapeHTML(kos.photoUrl)}" alt="Foto kos" loading="lazy">`
            : `<div class="photo-placeholder">⌂</div>`;

        row.innerHTML = `
            <td class="number-cell">${startNumber + index + 1}</td>
            <td>${photo}</td>

            <td>
                <div class="kos-name">
                    ${escapeHTML(kos.nama_kos || "Tanpa Nama")}
                </div>
            </td>

            <td>
                <div class="address-cell">
                    ${escapeHTML(kos.alamat || "-")}
                </div>
            </td>

            <td class="price-cell">
                ${escapeHTML(formatRupiah(kos.harga))}
            </td>

            <td>
                <span class="status-badge ${getStatusClass(kos.status)}">
                    ${getStatusLabel(kos.status)}
                </span>
            </td>

            <td class="action-cell">
                <button type="button"
                    class="action-button"
                    data-action="detail"
                    data-id="${escapeHTML(kos.id)}"
                    title="Detail"
                    aria-label="Lihat detail kos">
                    ${detailIcon()}
                </button>

                <button type="button"
                    class="action-button edit"
                    data-action="edit"
                    data-id="${escapeHTML(kos.id)}"
                    title="Edit"
                    aria-label="Edit data kos">
                    ${editIcon()}
                </button>

                <button type="button"
                    class="action-button delete"
                    data-action="delete"
                    data-id="${escapeHTML(kos.id)}"
                    title="Hapus"
                    aria-label="Hapus data kos">
                    ${deleteIcon()}
                </button>
            </td>
        `;

        tableBody.appendChild(row);
    });
}


// =========================================
// TAMPILAN KARTU
// =========================================

function renderGrid(data) {
    kosGrid.replaceChildren();

    data.forEach(kos => {
        const card = document.createElement("article");
        card.className = "kos-card";

        const image = kos.photoUrl
            ? `<img class="kos-card-image" src="${escapeHTML(kos.photoUrl)}" alt="Foto kos">`
            : `<div class="kos-card-image photo-placeholder">⌂</div>`;

        card.innerHTML = `
            ${image}

            <div class="kos-card-content">
                <div class="kos-card-top">
                    <h3>${escapeHTML(kos.nama_kos || "Tanpa Nama")}</h3>

                    <span class="status-badge ${getStatusClass(kos.status)}">
                        ${getStatusLabel(kos.status)}
                    </span>
                </div>

                <p class="kos-card-address">
                    ${escapeHTML(kos.alamat || "-")}
                </p>

                <p class="kos-card-price">
                    ${escapeHTML(formatRupiah(kos.harga))}
                    <small>/bulan</small>
                </p>

                <div class="kos-card-actions">
                    <button type="button" class="action-button"
                        data-action="detail"
                        title="Detail"
                        aria-label="Lihat detail kos"
                        data-id="${escapeHTML(kos.id)}">
                        ${detailIcon()}
                    </button>

                    <button type="button" class="action-button edit"
                        data-action="edit"
                        title="Edit"
                        aria-label="Edit data kos"
                        data-id="${escapeHTML(kos.id)}">
                        ${editIcon()}
                    </button>

                    <button type="button" class="action-button delete"
                        data-action="delete"
                        title="Hapus"
                        aria-label="Hapus data kos"
                        data-id="${escapeHTML(kos.id)}">
                        ${deleteIcon()}
                    </button>
                </div>
            </div>
        `;

        kosGrid.appendChild(card);
    });
}


// =========================================
// AKSI DETAIL, EDIT, HAPUS
// =========================================

document.addEventListener("click", event => {
    const button = event.target.closest("[data-action]");
    if (!button) return;

    const kos = allKos.find(
        item => String(item.id) === String(button.dataset.id)
    );

    if (!kos) return;

    const action = button.dataset.action;

    if (action === "detail") showKosDetail(kos);

    if (action === "edit") {
        window.location.href =
            `tambah-kos.html?edit=${encodeURIComponent(kos.id)}`;
    }

    if (action === "delete") openDeleteModal(kos);
});


// =========================================
// DETAIL KOS
// =========================================

function showKosDetail(kos) {
    const imageHTML = kos.photoUrl
        ? `<img class="detail-photo" src="${escapeHTML(kos.photoUrl)}" alt="Foto kos">`
        : `<div class="photo-placeholder" style="width:100%;height:180px">⌂</div>`;

    detailContent.innerHTML = `
        ${imageHTML}

        <h3 class="detail-title">${escapeHTML(kos.nama_kos || "-")}</h3>

        <p class="detail-price">
            ${escapeHTML(formatRupiah(kos.harga))} / bulan
        </p>

        <div class="detail-list">
            <div class="detail-item">
                <small>Alamat</small>
                <strong>${escapeHTML(kos.alamat || "-")}</strong>
            </div>

            <div class="detail-item">
                <small>Status</small>
                <strong>${getStatusLabel(kos.status)}</strong>
            </div>

            <div class="detail-item">
                <small>Luas Kamar</small>
                <strong>${escapeHTML(kos.luas_kamar ?? "-")} m²</strong>
            </div>

            <div class="detail-item">
                <small>Latitude</small>
                <strong>${escapeHTML(kos.latitude ?? "-")}</strong>
            </div>

            <div class="detail-item">
                <small>Longitude</small>
                <strong>${escapeHTML(kos.longitude ?? "-")}</strong>
            </div>

            <div class="detail-item">
                <small>Tanggal Ditambahkan</small>
                <strong>${escapeHTML(formatDate(kos.created_at))}</strong>
            </div>
        </div>

        <div class="detail-description">
            <strong>Deskripsi Kos</strong>
            <p>${escapeHTML(kos.deskripsi || "Belum ada deskripsi.")}</p>
        </div>
    `;

    detailModal.hidden = false;
}

closeDetailModal.addEventListener("click", () => {
    detailModal.hidden = true;
});

detailModal.addEventListener("click", event => {
    if (event.target === detailModal) detailModal.hidden = true;
});


// =========================================
// HAPUS DATA KOS
// =========================================

function openDeleteModal(kos) {
    kosToDelete = kos;
    deleteModal.hidden = false;
}

function closeDeleteDialog() {
    deleteModal.hidden = true;
    kosToDelete = null;
}

cancelDelete.addEventListener("click", closeDeleteDialog);

deleteModal.addEventListener("click", event => {
    if (event.target === deleteModal) closeDeleteDialog();
});

async function deleteKos(kos) {
    const { data: images, error: imageReadError } = await supabase
        .from("kos_images")
        .select("storage_path")
        .eq("kos_id", kos.id);

    if (imageReadError) throw imageReadError;

    const paths = (images || [])
        .map(image => image.storage_path)
        .filter(Boolean);

    if (paths.length) {
        const { error } = await supabase.storage
            .from(STORAGE_BUCKET)
            .remove(paths);

        if (error) throw error;
    }

    const { error: facilityError } = await supabase
        .from("kos_facilities")
        .delete()
        .eq("kos_id", kos.id);

    if (facilityError) throw facilityError;

    const { error: imageError } = await supabase
        .from("kos_images")
        .delete()
        .eq("kos_id", kos.id);

    if (imageError) throw imageError;

    const { error: kosError } = await supabase
        .from("kos")
        .delete()
        .eq("id", kos.id);

    if (kosError) throw kosError;
}

confirmDelete.addEventListener("click", async () => {
    if (!kosToDelete || isDeleting) return;

    isDeleting = true;
    confirmDelete.disabled = true;
    confirmDelete.textContent = "Menghapus...";

    try {
        await deleteKos(kosToDelete);

        closeDeleteDialog();
        showToast("Data kos berhasil dihapus.");

        await fetchKosData();

    } catch (error) {
        console.error(error);
        showToast("Gagal menghapus: " + error.message, "error");

    } finally {
        isDeleting = false;
        confirmDelete.disabled = false;
        confirmDelete.textContent = "Ya, Hapus";
    }
});


// =========================================
// GANTI TAMPILAN
// =========================================

tableViewBtn.addEventListener("click", () => {
    currentView = "table";
    tableViewBtn.classList.add("active");
    gridViewBtn.classList.remove("active");
    renderCurrentPage();
});

gridViewBtn.addEventListener("click", () => {
    currentView = "grid";
    gridViewBtn.classList.add("active");
    tableViewBtn.classList.remove("active");
    renderCurrentPage();
});

retryButton.addEventListener("click", fetchKosData);


// =========================================
// MULAI HALAMAN
// =========================================

async function initializePage() {
    const user = await checkAdminAccess();
    if (!user) return;

    await fetchKosData();
}

initializePage();
