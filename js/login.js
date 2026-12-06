
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

// =====================================================
// 1. KONFIGURASI SUPABASE
// =====================================================

const SUPABASE_URL = "https://qfxsiuaagrrwniulnylk.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_6NWCSvT06U96RozngaIdQQ_cLt4qDBI";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// =====================================================
// 2. ELEMEN HTML
// =====================================================

const formLogin = document.getElementById("formLogin");
const emailLogin = document.getElementById("emailLogin");
const passwordLogin = document.getElementById("passwordLogin");

const togglePassword = document.getElementById("togglePassword");
const loginMessage = document.getElementById("loginMessage");

const btnLogin = document.getElementById("btnLogin");
const btnGoogle = document.getElementById("btnGoogle");
const btnFacebook = document.getElementById("btnFacebook");

// =====================================================
// 3. PESAN STATUS
// =====================================================

function showMessage(message, type = "error") {
    if (!loginMessage) return;

    loginMessage.textContent = message;
    loginMessage.className = `login-message show ${type}`;
}

function hideMessage() {
    if (!loginMessage) return;

    loginMessage.textContent = "";
    loginMessage.className = "login-message";
}

// =====================================================
// 4. TOGGLE PASSWORD
// =====================================================

if (togglePassword && passwordLogin) {
    togglePassword.addEventListener("click", function () {
        const isPassword = passwordLogin.type === "password";

        passwordLogin.type = isPassword ? "text" : "password";

        togglePassword.setAttribute(
            "aria-label",
            isPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"
        );

        togglePassword.classList.toggle("password-visible", isPassword);
    });
}

// =====================================================
// 5. CEK PROFIL DAN ROLE
// =====================================================

async function redirectUser(user) {
    console.log("LOGIN USER ID:", user.id);
    console.log("LOGIN EMAIL:", user.email);

    const { data: profile, error } = await supabase
        .from("profiles")
        .select("id, full_name, role")
        .eq("id", user.id)
        .single();

    console.log("PROFILE DATA:", profile);
    console.log("PROFILE ERROR:", error);

    if (error) {
        console.error("Gagal mengambil profil:", error);

        showMessage(
            "Login berhasil, tetapi profil gagal dimuat: " + error.message
        );

        return;
    }

    if (!profile) {
        showMessage("Profil akun tidak ditemukan.");
        return;
    }

    console.log("ROLE PENGGUNA:", profile.role);

    if (profile.role === "admin") {
        window.location.href = "admin.html";
    } else if (profile.role === "user") {
        window.location.href = "index.html";
    } else {
        showMessage("Role akun tidak dikenali. Hubungi Admin.");
    }
}

// =====================================================
// 6. LOGIN EMAIL DAN PASSWORD
// =====================================================

if (formLogin) {
    formLogin.addEventListener("submit", async function (event) {
        event.preventDefault();

        hideMessage();

        const email = emailLogin.value.trim();
        const password = passwordLogin.value;

        if (!email || !password) {
            showMessage("Email dan kata sandi wajib diisi.");
            return;
        }

        btnLogin.disabled = true;
        btnLogin.textContent = "Memproses...";

        try {
            const { data, error } = await supabase.auth.signInWithPassword({
                email,
                password
            });

            if (error) throw error;

            console.log("LOGIN BERHASIL:", data.user);

            showMessage("Login berhasil. Memeriksa profil...", "success");

            await redirectUser(data.user);

        } catch (error) {
            console.error("LOGIN ERROR:", error);

            if (error.message.includes("Invalid login credentials")) {
                showMessage("Email atau kata sandi salah.");
            } else if (error.message.includes("Email not confirmed")) {
                showMessage("Email belum dikonfirmasi.");
            } else {
                showMessage(error.message || "Terjadi kesalahan saat login.");
            }

        } finally {
            btnLogin.disabled = false;
            btnLogin.textContent = "Masuk";
        }
    });
}

// =====================================================
// 7. LOGIN GOOGLE
// =====================================================

if (btnGoogle) {
    btnGoogle.addEventListener("click", async function () {
        hideMessage();

        try {
            const { error } = await supabase.auth.signInWithOAuth({
                provider: "google",
                options: {
                    redirectTo: window.location.origin + "/index.html"
                }
            });

            if (error) throw error;

        } catch (error) {
            console.error("GOOGLE LOGIN ERROR:", error);
            showMessage("Login Google gagal: " + error.message);
        }
    });
}

// =====================================================
// 8. LOGIN FACEBOOK
// =====================================================

if (btnFacebook) {
    btnFacebook.addEventListener("click", async function () {
        hideMessage();

        try {
            const { error } = await supabase.auth.signInWithOAuth({
                provider: "facebook",
                options: {
                    redirectTo: window.location.origin + "/index.html"
                }
            });

            if (error) throw error;

        } catch (error) {
            console.error("FACEBOOK LOGIN ERROR:", error);
            showMessage("Login Facebook gagal: " + error.message);
        }
    });
}

// =====================================================
// 9. CEK SESSION
// =====================================================

async function initializeLogin() {
    try {
        const { data, error } = await supabase.auth.getSession();

        if (error) throw error;

        if (data.session) {
            await redirectUser(data.session.user);
        }

    } catch (error) {
        console.error("SESSION ERROR:", error);
    }
}

initializeLogin();
