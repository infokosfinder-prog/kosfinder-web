
// =====================================
// KONEKSI SUPABASE
// =====================================

const SUPABASE_URL = "https://qfxsiuaagrrwniulnylk.supabase.co";
const SUPABASE_KEY = "sb_publishable_6NWCSvT06U96RozngaIdQQ_cLt4qDBI";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

const STORAGE_BUCKET = "kos-images";


// =====================================
// FUNGSI BANTU
// =====================================

const $ = id => document.getElementById(id);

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

function getStatusLabel(status) {
    return String(status || "").toLowerCase() === "published"
        ? "Published"
        : "Draft";
}

function getPhotoUrl(path) {
    if (!path) return "";

    return supabaseClient.storage
        .from(STORAGE_BUCKET)
        .getPublicUrl(path).data.publicUrl || "";
}


// =====================================
// ELEMEN PROFIL ADMIN
// =====================================

const profileToggle = $("profileToggle");
const profileModal = $("profileModal");
const profileOverlay = $("profileOverlay");
const profileClose = $("profileClose");
const logoutButton = $("logoutButton");


// =====================================
// BUKA DAN TUTUP PROFIL
// =====================================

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


// =====================================
// CEK SESSION DAN TAMPILKAN PROFIL
// =====================================

async function loadAdminProfile() {
    const {
        data: { session },
        error
    } = await supabaseClient.auth.getSession();

    if (error || !session) {
        window.location.href = "login.html";
        return null;
    }

    const user = session.user;
    const email = user.email || "Email tidak tersedia";
    const metadata = user.user_metadata || {};

    const name =
        metadata.full_name ||
        metadata.name ||
        email.split("@")[0];

    const initial = name.charAt(0).toUpperCase();

    $("adminName").textContent = name;
    $("adminAvatar").textContent = initial;

    $("profileName").textContent = name;
    $("profileEmail").textContent = email;
    $("profileAvatar").textContent = initial;

    return user;
}


// =====================================
// STATISTIK DATA KOS
// =====================================

function updateKosStatistics(kosData) {
    $("totalKos").textContent = kosData.length;

    $("totalPublished").textContent = kosData.filter(
        kos => String(kos.status || "").toLowerCase() === "published"
    ).length;

    $("totalDraft").textContent = kosData.filter(
        kos => String(kos.status || "").toLowerCase() === "draft"
    ).length;
}


// =====================================
// TAMPILKAN DATA KOS TERBARU
// =====================================

async function renderLatestKos(kosData) {
    const list = $("latestKosList");
    const emptyState = $("emptyKosState");

    if (!list || !emptyState) return;

    // Hapus tampilan sebelumnya, tetapi pertahankan empty state.
    list.replaceChildren();

    if (!kosData.length) {
        list.appendChild(emptyState);
        emptyState.hidden = false;
        return;
    }

    emptyState.hidden = true;

    // Ambil foto dari tabel kos_images.
    const kosIds = kosData.map(kos => kos.id);

    const { data: images, error: imageError } = await supabaseClient
        .from("kos_images")
        .select("kos_id, storage_path, is_primary")
        .in("kos_id", kosIds);

    if (imageError) {
        console.error("Gagal mengambil foto kos:", imageError);
    }

    const imageData = images || [];

    kosData.forEach(kos => {
        const kosImages = imageData
            .filter(image => String(image.kos_id) === String(kos.id))
            .sort((a, b) => Number(b.is_primary) - Number(a.is_primary));

        const photoUrl = kosImages.length
            ? getPhotoUrl(kosImages[0].storage_path)
            : "";

        const status = String(kos.status || "").toLowerCase();
        const statusLabel = getStatusLabel(status);

        const item = document.createElement("article");

        item.className = "admin-latest-kos-item";

        item.style.cssText = `
            display: flex;
            align-items: center;
            gap: 16px;
            padding: 16px 0;
            border-bottom: 1px solid #eee7f5;
        `;

        const photo = photoUrl
            ? `<img src="${escapeHTML(photoUrl)}"
                    alt="Foto ${escapeHTML(kos.nama_kos)}"
                    style="width:90px;height:76px;object-fit:cover;border-radius:12px;flex-shrink:0;">`
            : `<div style="
                    width:90px;
                    height:76px;
                    display:flex;
                    align-items:center;
                    justify-content:center;
                    background:#f1e7ff;
                    color:#7136b5;
                    border-radius:12px;
                    font-size:30px;
                    flex-shrink:0;
                ">⌂</div>`;

        const statusColor = status === "published"
            ? "#078c5b"
            : "#b77900";

        const statusBackground = status === "published"
            ? "#d9f7e9"
            : "#fff0c2";

        item.innerHTML = `
            ${photo}

            <div style="flex:1;min-width:0;">
                <h3 style="
                    margin:0 0 6px;
                    font-size:15px;
                    color:#25133d;
                    font-weight:700;
                ">
                    ${escapeHTML(kos.nama_kos || "Tanpa Nama")}
                </h3>

                <p style="
                    margin:0 0 6px;
                    font-size:13px;
                    color:#82768f;
                    overflow:hidden;
                    text-overflow:ellipsis;
                    white-space:nowrap;
                ">
                    ${escapeHTML(kos.alamat || "Alamat belum tersedia")}
                </p>

                <strong style="
                    display:block;
                    font-size:14px;
                    color:#7136b5;
                ">
                    ${escapeHTML(formatRupiah(kos.harga))} / bulan
                </strong>
            </div>

            <span style="
                flex-shrink:0;
                padding:8px 13px;
                border-radius:10px;
                background:${statusBackground};
                color:${statusColor};
                font-size:12px;
                font-weight:700;
            ">
                ${statusLabel}
            </span>
        `;

        list.appendChild(item);
    });
}


// =====================================
// AMBIL DATA KOS DARI SUPABASE
// =====================================

async function loadDashboardKos() {
    try {
        const { data: kosData, error } = await supabaseClient
            .from("kos")
            .select("*")
            .order("created_at", { ascending: false });

        if (error) throw error;

        const allKos = kosData || [];

        // Statistik menghitung semua data, termasuk Draft.
        updateKosStatistics(allKos);

        // Tampilkan maksimal 5 kos terbaru.
        await renderLatestKos(allKos.slice(0, 5));

    } catch (error) {
        console.error("Gagal memuat data dashboard:", error);

        $("totalKos").textContent = "-";
        $("totalPublished").textContent = "-";
        $("totalDraft").textContent = "-";

        const list = $("latestKosList");

        list.innerHTML = `
            <div class="admin-empty-state">
                <h3>Gagal Memuat Data Kos</h3>
                <p>${escapeHTML(error.message)}</p>
                <button type="button"
                    onclick="loadDashboardKos()"
                    class="admin-primary-button">
                    Coba Lagi
                </button>
            </div>
        `;
    }
}


// =====================================
// AMBIL TOTAL PENGGUNA
// =====================================

async function loadTotalUsers() {
    try {
        const { count, error } = await supabaseClient
            .from("profiles")
            .select("id", {
                count: "exact",
                head: true
            });

        if (error) throw error;

        $("totalUsers").textContent = count ?? 0;

    } catch (error) {
        console.error("Gagal memuat jumlah pengguna:", error);
        $("totalUsers").textContent = "-";
    }
}


// =====================================
// LOGOUT
// =====================================

logoutButton.addEventListener("click", async function () {
    const konfirmasi = confirm(
        "Apakah kamu yakin ingin keluar dari akun?"
    );

    if (!konfirmasi) return;

    logoutButton.disabled = true;
    logoutButton.textContent = "Memproses...";

    const { error } = await supabaseClient.auth.signOut();

    if (error) {
        alert("Gagal logout: " + error.message);

        logoutButton.disabled = false;
        logoutButton.innerHTML = "<span>↪</span> Logout";

        return;
    }

    window.location.href = "login.html";
});


// =====================================
// JALANKAN DASHBOARD
// =====================================

async function initializeDashboard() {
    const user = await loadAdminProfile();

    if (!user) return;

    await Promise.all([
        loadDashboardKos(),
        loadTotalUsers()
    ]);
}

initializeDashboard();
