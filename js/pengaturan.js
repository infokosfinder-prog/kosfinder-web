
/* =====================================
   KONEKSI SUPABASE
===================================== */

const SUPABASE_URL = "https://qfxsiuaagrrwniulnylk.supabase.co";
const SUPABASE_KEY = "sb_publishable_6NWCSvT06U96RozngaIdQQ_cLt4qDBI";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

const $ = id => document.getElementById(id);

let currentUser = null;


/* =====================================
   ALERT
===================================== */

function showAlert(message, type = "success") {
    const alertBox = $("settingsAlert");

    alertBox.textContent = message;
    alertBox.className = "settings-alert " + type;
    alertBox.hidden = false;

    alertBox.scrollIntoView({
        behavior: "smooth",
        block: "center"
    });
}


/* =====================================
   FORMAT TANGGAL
===================================== */

function formatDate(dateValue) {
    if (!dateValue) return "Belum tersedia";

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) {
        return "Belum tersedia";
    }

    return new Intl.DateTimeFormat("id-ID", {
        day: "2-digit",
        month: "long",
        year: "numeric"
    }).format(date);
}


/* =====================================
   TAMPILKAN INFORMASI PROFIL
===================================== */

function updateProfileDisplay(user) {
    const metadata = user.user_metadata || {};
    const email = user.email || "";

    const name =
        metadata.full_name ||
        metadata.name ||
        email.split("@")[0] ||
        "Admin";

    const initial = name.charAt(0).toUpperCase();

    $("adminName").textContent = name;
    $("adminAvatar").textContent = initial;

    $("profileName").textContent = name;
    $("profileEmail").textContent = email;
    $("profileAvatar").textContent = initial;

    $("settingsDisplayName").textContent = name;
    $("settingsAvatar").textContent = initial;

    $("fullName").value = name;
    $("adminEmail").value = email;
}


/* =====================================
   STATUS AKUN
===================================== */

function updateAccountStatus(user) {
    const emailStatus = $("emailVerificationStatus");

    if (user.email_confirmed_at) {
        emailStatus.textContent = "Terverifikasi";
        emailStatus.className = "status-pill active";
    } else {
        emailStatus.textContent = "Belum Terverifikasi";
        emailStatus.className = "status-pill unverified";
    }

    $("accountCreatedAt").textContent = formatDate(user.created_at);
    $("lastLoginAt").textContent = formatDate(user.last_sign_in_at);
}


/* =====================================
   CEK SESSION DAN ROLE ADMIN
===================================== */

async function loadAdminProfile() {
    try {
        const {
            data: { session },
            error
        } = await supabaseClient.auth.getSession();

        if (error || !session) {
            window.location.href = "login.html";
            return false;
        }

        currentUser = session.user;

        const { data: profile, error: profileError } = await supabaseClient
            .from("profiles")
            .select("role")
            .eq("id", currentUser.id)
            .single();

        if (profileError || !profile || profile.role !== "admin") {
            alert("Akses ditolak. Halaman ini hanya untuk administrator.");
            window.location.href = "login.html";
            return false;
        }

        updateProfileDisplay(currentUser);
        updateAccountStatus(currentUser);

        return true;

    } catch (error) {
        console.error("Gagal memuat profil:", error);
        alert("Terjadi kesalahan saat memuat informasi akun.");
        return false;
    }
}


/* =====================================
   SIMPAN NAMA PROFIL
===================================== */

$("profileForm").addEventListener("submit", async event => {
    event.preventDefault();

    const name = $("fullName").value.trim();
    const button = $("saveProfileButton");

    if (name.length < 3) {
        showAlert("Nama minimal terdiri dari 3 karakter.", "error");
        return;
    }

    button.disabled = true;
    button.textContent = "Menyimpan...";

    try {
        const { data, error } = await supabaseClient.auth.updateUser({
            data: {
                full_name: name
            }
        });

        if (error) throw error;

        currentUser = data.user;
        updateProfileDisplay(currentUser);

        showAlert("Nama administrator berhasil diperbarui.", "success");

    } catch (error) {
        console.error(error);
        showAlert("Gagal memperbarui profil: " + error.message, "error");

    } finally {
        button.disabled = false;
        button.textContent = "Simpan Perubahan";
    }
});


/* =====================================
   UBAH KATA SANDI
===================================== */

$("passwordForm").addEventListener("submit", async event => {
    event.preventDefault();

    const newPassword = $("newPassword").value;
    const confirmPassword = $("confirmPassword").value;
    const button = $("savePasswordButton");

    if (newPassword.length < 8) {
        showAlert("Kata sandi minimal 8 karakter.", "error");
        return;
    }

    if (newPassword !== confirmPassword) {
        showAlert("Konfirmasi kata sandi tidak sama.", "error");
        return;
    }

    const konfirmasi = confirm(
        "Apakah kamu yakin ingin memperbarui kata sandi?"
    );

    if (!konfirmasi) return;

    button.disabled = true;
    button.textContent = "Memproses...";

    try {
        const { error } = await supabaseClient.auth.updateUser({
            password: newPassword
        });

        if (error) throw error;

        $("passwordForm").reset();

        showAlert("Kata sandi berhasil diperbarui.", "success");

    } catch (error) {
        console.error(error);
        showAlert("Gagal mengubah kata sandi: " + error.message, "error");

    } finally {
        button.disabled = false;
        button.textContent = "Perbarui Kata Sandi";
    }
});


/* =====================================
   PANEL PROFIL
===================================== */

const profileToggle = $("profileToggle");
const profileModal = $("profileModal");
const profileOverlay = $("profileOverlay");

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
$("profileClose").addEventListener("click", closeProfile);
profileOverlay.addEventListener("click", closeProfile);

document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        closeProfile();
    }
});


/* =====================================
   LOGOUT
===================================== */

$("logoutButton").addEventListener("click", async () => {
    const konfirmasi = confirm(
        "Apakah kamu yakin ingin keluar dari akun?"
    );

    if (!konfirmasi) return;

    const button = $("logoutButton");

    button.disabled = true;
    button.textContent = "Memproses...";

    try {
        const { error } = await supabaseClient.auth.signOut();

        if (error) throw error;

        window.location.href = "login.html";

    } catch (error) {
        alert("Gagal logout: " + error.message);

        button.disabled = false;
        button.innerHTML = "<span>↪</span> Logout";
    }
});


/* =====================================
   MENU MOBILE
===================================== */

const mobileMenuToggle = $("mobileMenuToggle");
const adminSidebar = $("adminSidebar");
const adminSidebarOverlay = $("adminSidebarOverlay");

if (mobileMenuToggle && adminSidebar && adminSidebarOverlay) {
    mobileMenuToggle.addEventListener("click", () => {
        adminSidebar.classList.toggle("active");
        adminSidebarOverlay.classList.toggle("active");
    });

    adminSidebarOverlay.addEventListener("click", () => {
        adminSidebar.classList.remove("active");
        adminSidebarOverlay.classList.remove("active");
    });
}


/* =====================================
   JALANKAN
===================================== */

loadAdminProfile();
