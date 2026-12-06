
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

// =====================================================
// 1. KONFIGURASI SUPABASE
// =====================================================

const SUPABASE_URL = "https://qfxsiuaagrrwniulnylk.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_6NWCSvT06U96RozngaIdQQ_cLt4qDBI";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const authButton = document.getElementById("authButton");

let currentSession = null;
let currentProfile = null;
let profilePanel = null;


// =====================================================
// 2. STYLE KARTU PROFIL
// =====================================================

const profileStyles = document.createElement("style");

profileStyles.textContent = `
.account-trigger {
    display: flex !important;
    align-items: center;
    gap: 10px;
    min-height: 46px;
    padding: 6px 15px !important;
    border-radius: 28px !important;
    max-width: 260px;
    cursor: pointer;
}

.account-avatar {
    width: 32px;
    height: 32px;
    flex-shrink: 0;
    border-radius: 50%;
    object-fit: cover;
    background: #f0e7ff;
    border: 2px solid #fff;
}

.account-trigger-info {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    min-width: 0;
    gap: 2px;
}

.account-trigger-name {
    font-size: 13px;
    font-weight: 750;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 160px;
}

.profile-panel {
    position: absolute;
    top: calc(100% + 14px);
    right: 0;
    width: 465px;
    max-width: calc(100vw - 24px);
    background: #fff;
    border: 1px solid #eee7f7;
    border-radius: 24px;
    padding: 27px;
    box-shadow: 0 18px 55px #24104425;
    z-index: 100;
    color: #25183a;
}

.profile-panel[hidden] {
    display: none;
}

.profile-panel-head {
    display: flex;
    align-items: center;
    gap: 18px;
}

.profile-avatar-wrap {
    position: relative;
    width: 88px;
    height: 88px;
    flex-shrink: 0;
}

.profile-avatar-large {
    width: 88px;
    height: 88px;
    object-fit: cover;
    border-radius: 50%;
    border: 3px solid #e7dcfa;
    background: #f3edff;
}

.profile-info {
    min-width: 0;
    flex: 1;
}

.profile-name {
    font-size: 21px;
    font-weight: 800;
    color: #28163f;
    margin: 0 0 5px;
    overflow-wrap: anywhere;
}

.profile-email {
    font-size: 13px;
    color: #85818d;
    overflow-wrap: anywhere;
    margin: 0 0 9px;
}

.profile-role {
    display: inline-block;
    background: #f0e7ff;
    color: #5928ad;
    font-size: 12px;
    font-weight: 750;
    line-height: 1.5;
    padding: 7px 11px;
    border-radius: 10px;
    overflow-wrap: anywhere;
}

.profile-close {
    border: 0;
    width: 34px;
    height: 34px;
    flex-shrink: 0;
    border-radius: 50%;
    background: #f5f2f8;
    color: #77717e;
    font-size: 22px;
    cursor: pointer;
}

.profile-divider {
    border: 0;
    border-top: 1px solid #eeeaf3;
    margin: 22px 0;
}

.profile-photo-button,
.profile-logout-button {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    min-height: 54px;
    border-radius: 15px;
    font-size: 15px;
    font-weight: 750;
    cursor: pointer;
    transition: .2s;
}

.profile-photo-button {
    border: 0;
    background: #7136b5;
    color: #fff;
}

.profile-photo-button:hover {
    background: #542493;
}

.profile-logout-button {
    margin-top: 13px;
    background: #fff7f7;
    border: 1px solid #f4d4d4;
    color: #c34a4a;
}

.profile-logout-button:hover {
    background: #ffecec;
}

.profile-photo-note {
    text-align: center;
    color: #99939f;
    font-size: 12px;
    margin: 25px 0 0;
}

.profile-upload-input {
    display: none;
}

.profile-loading {
    color: #77717e;
    font-size: 13px;
    margin-top: 12px;
    text-align: center;
}

.header-actions {
    position: relative;
}

@media (max-width: 650px) {
    .account-trigger {
        padding: 5px 9px !important;
        gap: 6px;
        max-width: 145px;
    }

    .account-trigger .account-avatar {
        width: 30px;
        height: 30px;
    }

    .account-trigger-name {
        display: block !important;
        max-width: 82px;
        font-size: 11px;
    }

    .profile-panel {
        position: fixed;
        top: 80px;
        left: 12px;
        right: 12px;
        width: auto;
        max-width: none;
        padding: 21px;
        border-radius: 20px;
    }

    .profile-avatar-wrap,
    .profile-avatar-large {
        width: 68px;
        height: 68px;
    }

    .profile-name {
        font-size: 17px;
    }

    .profile-email {
        font-size: 11px;
    }
}
`;

document.head.appendChild(profileStyles);


// =====================================================
// 3. MEMBUAT PANEL PROFIL
// =====================================================

function createProfilePanel() {
    if (!authButton || profilePanel) return;

    profilePanel = document.createElement("div");
    profilePanel.className = "profile-panel";
    profilePanel.hidden = true;

    profilePanel.innerHTML = `
        <div class="profile-panel-head">

            <div class="profile-avatar-wrap">
                <img class="profile-avatar-large"
                     id="profileAvatarLarge"
                     src=""
                     alt="Foto profil">
            </div>

            <div class="profile-info">
                <h3 class="profile-name" id="profileName">
                    Pengguna
                </h3>

                <p class="profile-email" id="profileEmail"></p>

                <div class="profile-role" id="profileRole">
                    Pengguna KosFinder
                </div>
            </div>

            <button class="profile-close"
                    id="profileClose"
                    type="button"
                    aria-label="Tutup profil">
                ×
            </button>

        </div>

        <hr class="profile-divider">

        <input type="file"
               id="profilePhotoInput"
               class="profile-upload-input"
               accept="image/png,image/jpeg,image/webp,image/gif">

        <button class="profile-photo-button"
                id="changeProfilePhoto"
                type="button">
            📷 Ganti Foto Profil
        </button>

        <button class="profile-logout-button"
                id="profileLogout"
                type="button">
            ↪ Logout
        </button>

        <p class="profile-photo-note">
            PNG, JPG, WEBP, atau GIF · Maksimal 3 MB
        </p>

        <p class="profile-loading"
           id="profileMessage"
           aria-live="polite">
        </p>
    `;

    authButton.parentElement.appendChild(profilePanel);

    document.getElementById("profileClose")
        .addEventListener("click", closeProfile);

    document.getElementById("changeProfilePhoto")
        .addEventListener("click", () => {
            document.getElementById("profilePhotoInput").click();
        });

    document.getElementById("profilePhotoInput")
        .addEventListener("change", uploadProfilePhoto);

    document.getElementById("profileLogout")
        .addEventListener("click", logout);
}


// =====================================================
// 4. INISIAL NAMA PENGGUNA
// =====================================================

function getInitials(name) {
    return (name || "K")
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(part => part.charAt(0).toUpperCase())
        .join("");
}


// =====================================================
// 5. MENGAMBIL DATA PROFIL
// =====================================================

async function loadProfile(session) {
    if (!session?.user) return;

    const user = session.user;

    const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();

    if (error) {
        console.error("Gagal mengambil profil:", error);
    }

    currentProfile = data || {};

    const name =
        currentProfile.full_name ||
        user.user_metadata?.full_name ||
        user.user_metadata?.name ||
        "Pengguna KosFinder";

    const email = user.email || "";

    const role = currentProfile.role || "user";

    const storeName =
        currentProfile.store_name ||
        currentProfile.business_name ||
        "";

    let roleLabel = "Pengguna KosFinder";

    if (role === "admin") {
        roleLabel = "Administrator KosFinder";
    } else if (role === "owner" || role === "pemilik") {
        roleLabel = storeName
            ? "Owner Toko · " + storeName
            : "Owner Toko";
    }

    const avatarUrl = currentProfile.avatar_url || "";

    updateAccountButton(name, avatarUrl);

    updateProfilePanel(
        name,
        email,
        roleLabel,
        avatarUrl
    );
}


// =====================================================
// 6. TOMBOL IDENTITAS AKUN
// =====================================================

function updateAccountButton(name, avatarUrl) {
    if (!authButton) return;

    const fallback = getInitials(name);

    authButton.href = "#";
    authButton.classList.add("account-trigger");

    authButton.setAttribute(
        "aria-label",
        "Buka informasi akun"
    );

    authButton.setAttribute("aria-expanded", "false");

    authButton.innerHTML = `
        <img class="account-avatar"
             src="${avatarUrl || ""}"
             alt=""
             style="${avatarUrl ? "" : "display:none"}">

        <span class="account-avatar-fallback"
              style="${avatarUrl ? "display:none" : ""}">
            ${fallback}
        </span>

        <span class="account-trigger-info">
            <span class="account-trigger-name"></span>
        </span>
    `;

    authButton.querySelector(".account-trigger-name")
        .textContent = name;

    const fallbackElement =
        authButton.querySelector(".account-avatar-fallback");

    fallbackElement.style.cssText += `
        width:32px;
        height:32px;
        flex-shrink:0;
        border-radius:50%;
        display:${avatarUrl ? "none" : "grid"};
        place-items:center;
        background:#f0e7ff;
        color:#5928ad;
        font-weight:800;
    `;

    const image = authButton.querySelector(".account-avatar");

    image.onerror = () => {
        image.style.display = "none";
        fallbackElement.style.display = "grid";
    };
}


// =====================================================
// 7. MEMPERBARUI KARTU PROFIL
// =====================================================

function updateProfilePanel(name, email, roleLabel, avatarUrl) {
    createProfilePanel();

    document.getElementById("profileName").textContent = name;
    document.getElementById("profileEmail").textContent = email;
    document.getElementById("profileRole").textContent = roleLabel;

    const image = document.getElementById("profileAvatarLarge");

    image.src = avatarUrl || "";

    image.onerror = () => {
        image.removeAttribute("src");
        image.alt = "Foto profil belum tersedia";
    };

    document.getElementById("profileMessage").textContent = "";
}


// =====================================================
// 8. BUKA DAN TUTUP KARTU PROFIL
// =====================================================

function closeProfile() {
    if (!profilePanel) return;

    profilePanel.hidden = true;

    authButton?.setAttribute("aria-expanded", "false");
}

if (authButton) {
    authButton.addEventListener("click", event => {
        if (!currentSession) return;

        event.preventDefault();

        if (!profilePanel) createProfilePanel();

        profilePanel.hidden = !profilePanel.hidden;

        authButton.setAttribute(
            "aria-expanded",
            String(!profilePanel.hidden)
        );
    });
}

document.addEventListener("click", event => {
    if (
        profilePanel &&
        !profilePanel.hidden &&
        !profilePanel.contains(event.target) &&
        !authButton.contains(event.target)
    ) {
        closeProfile();
    }
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeProfile();
});


// =====================================================
// 9. UPLOAD FOTO PROFIL
// =====================================================

async function uploadProfilePhoto(event) {
    const file = event.target.files?.[0];

    if (!file || !currentSession) return;

    const message = document.getElementById("profileMessage");

    const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/webp",
        "image/gif"
    ];

    if (!allowedTypes.includes(file.type)) {
        message.textContent = "Format foto tidak didukung.";
        event.target.value = "";
        return;
    }

    if (file.size > 3 * 1024 * 1024) {
        message.textContent = "Ukuran foto maksimal 3 MB.";
        event.target.value = "";
        return;
    }

    message.textContent = "Mengunggah foto...";

    const userId = currentSession.user.id;

    const extension = file.name.split(".").pop().toLowerCase();

    const filePath = `${userId}/${Date.now()}.${extension}`;

    try {
        const { error: uploadError } = await supabase.storage
            .from("profile-photos")
            .upload(filePath, file, {
                upsert: true,
                contentType: file.type
            });

        if (uploadError) throw uploadError;

        const { data: publicData } = supabase.storage
            .from("profile-photos")
            .getPublicUrl(filePath);

        const avatarUrl = publicData.publicUrl;

        const { error: updateError } = await supabase
            .from("profiles")
            .update({ avatar_url: avatarUrl })
            .eq("id", userId);

        if (updateError) throw updateError;

        currentProfile = {
            ...currentProfile,
            avatar_url: avatarUrl
        };

        const name =
            currentProfile.full_name ||
            currentSession.user.user_metadata?.full_name ||
            currentSession.user.email;

        updateAccountButton(name, avatarUrl);

        document.getElementById("profileAvatarLarge").src = avatarUrl;

        message.textContent = "Foto profil berhasil diperbarui.";

    } catch (error) {
        console.error("Upload foto gagal:", error);

        message.textContent =
            "Gagal mengunggah foto. Periksa pengaturan Storage dan izin profil.";
    }

    event.target.value = "";
}


// =====================================================
// 10. LOGOUT
// =====================================================

async function logout() {
    const logoutButton = document.getElementById("profileLogout");

    const message = document.getElementById("profileMessage");

    logoutButton.disabled = true;
    logoutButton.textContent = "Sedang keluar...";

    message.textContent = "";

    try {
        const { error } = await supabase.auth.signOut();

        if (error) throw error;

        closeProfile();

        currentProfile = null;
        currentSession = null;

        window.location.href = "index.html";

    } catch (error) {
        console.error("Logout gagal:", error);

        message.textContent =
            "Logout gagal. Silakan coba kembali.";

        logoutButton.disabled = false;
        logoutButton.textContent = "↪ Logout";
    }
}


// =====================================================
// 11. STATUS LOGIN DAN LOGOUT
// =====================================================

async function updateAuthState(session) {
    currentSession = session;

    if (!session) {
        currentProfile = null;

        closeProfile();

        if (authButton) {
            authButton.classList.remove("account-trigger");

            authButton.href = "login.html";

            authButton.innerHTML = `
                <svg xmlns="http://www.w3.org/2000/svg"
                     width="18"
                     height="18"
                     viewBox="0 0 24 24"
                     fill="none"
                     stroke="currentColor"
                     stroke-width="1.8"
                     stroke-linecap="round"
                     stroke-linejoin="round">

                    <circle cx="12" cy="8" r="4"/>

                    <path d="M5 21v-2a7 7 0 0 1 14 0v2"/>
                </svg>

                <span id="authButtonText">Masuk</span>
            `;

            authButton.setAttribute(
                "aria-label",
                "Masuk ke akun"
            );

            authButton.setAttribute(
                "aria-expanded",
                "false"
            );
        }

        return;
    }

    await loadProfile(session);
}


// =====================================================
// 12. MENDENGARKAN PERUBAHAN AUTENTIKASI
// =====================================================

supabase.auth.onAuthStateChange((event, session) => {
    queueMicrotask(() => {
        updateAuthState(session);
    });
});


// =====================================================
// 13. MEMERIKSA STATUS LOGIN
// =====================================================

async function checkLoginStatus() {
    try {
        const { data, error } = await supabase.auth.getSession();

        if (error) throw error;

        await updateAuthState(data.session);

    } catch (error) {
        console.error("Gagal memeriksa sesi:", error);
    }
}


// =====================================================
// 14. MENU HAMBURGER
// =====================================================

const menuButton = document.getElementById("mobileMenu");
const nav = document.getElementById("mainNav");

if (menuButton && nav) {
    menuButton.addEventListener("click", () => {
        const opened = nav.classList.toggle("open");

        menuButton.setAttribute(
            "aria-expanded",
            String(opened)
        );
    });
}


// =====================================================
// 15. NOTIFIKASI
// =====================================================

const notificationButton =
    document.getElementById("notificationButton");

const notificationPanel =
    document.getElementById("notificationPanel");

if (notificationButton && notificationPanel) {
    notificationButton.addEventListener("click", event => {
        event.stopPropagation();

        const willOpen = notificationPanel.hidden;

        notificationPanel.hidden = !willOpen;

        notificationButton.setAttribute(
            "aria-expanded",
            String(willOpen)
        );
    });

    notificationPanel.addEventListener("click", event => {
        event.stopPropagation();
    });

    document.addEventListener("click", event => {
        if (
            !notificationPanel.contains(event.target) &&
            !notificationButton.contains(event.target)
        ) {
            notificationPanel.hidden = true;

            notificationButton.setAttribute(
                "aria-expanded",
                "false"
            );
        }
    });
}


// =====================================================
// 16. JALANKAN SISTEM
// =====================================================

checkLoginStatus();
