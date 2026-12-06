
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

// =====================================================
// 1. KONFIGURASI SUPABASE
// =====================================================

const SUPABASE_URL = "https://qfxsiuaagrrwniulnylk.supabase.co";

const SUPABASE_ANON_KEY = "sb_publishable_6NWCSvT06U96RozngaIdQQ_cLt4qDBI";

const supabase = createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);

// =====================================================
// 2. MENGAMBIL ELEMEN HTML
// =====================================================

const formRegister = document.getElementById("formRegister");

const namaRegister = document.getElementById("namaRegister");
const emailRegister = document.getElementById("emailRegister");
const passwordRegister = document.getElementById("passwordRegister");
const konfirmasiPassword = document.getElementById("konfirmasiPassword");

const registerMessage = document.getElementById("registerMessage");
const btnRegister = document.getElementById("btnRegister");

const btnRegisterGoogle = document.getElementById("btnRegisterGoogle");
const btnRegisterFacebook = document.getElementById("btnRegisterFacebook");

// =====================================================
// 3. MENAMPILKAN PESAN
// =====================================================

function showMessage(message, type = "error") {
    if (!registerMessage) return;

    registerMessage.textContent = message;
    registerMessage.className = `register-message show ${type}`;

    registerMessage.scrollIntoView({
        behavior: "smooth",
        block: "nearest"
    });
}

function hideMessage() {
    if (!registerMessage) return;

    registerMessage.textContent = "";
    registerMessage.className = "register-message";
}

// =====================================================
// 4. TOMBOL TAMPILKAN / SEMBUNYIKAN PASSWORD
// =====================================================

function setupPasswordToggle(inputId, buttonId) {
    const passwordInput = document.getElementById(inputId);
    const toggleButton = document.getElementById(buttonId);

    if (!passwordInput || !toggleButton) return;

    toggleButton.addEventListener("click", function () {
        const isPassword = passwordInput.type === "password";

        passwordInput.type = isPassword ? "text" : "password";

        toggleButton.setAttribute(
            "aria-label",
            isPassword
                ? "Sembunyikan kata sandi"
                : "Tampilkan kata sandi"
        );

        toggleButton.classList.toggle("password-visible", isPassword);
    });
}

setupPasswordToggle(
    "passwordRegister",
    "toggleRegisterPassword"
);

setupPasswordToggle(
    "konfirmasiPassword",
    "toggleConfirmPassword"
);

// =====================================================
// 5. VALIDASI FORM
// =====================================================

function validateRegisterForm() {
    const nama = namaRegister.value.trim();
    const email = emailRegister.value.trim();
    const password = passwordRegister.value;
    const konfirmasi = konfirmasiPassword.value;

    if (!nama || !email || !password || !konfirmasi) {
        showMessage("Semua kolom wajib diisi.");
        return false;
    }

    if (nama.length < 3) {
        showMessage("Nama lengkap minimal 3 karakter.");
        return false;
    }

    if (password.length < 8) {
        showMessage("Kata sandi minimal 8 karakter.");
        return false;
    }

    if (password !== konfirmasi) {
        showMessage("Konfirmasi kata sandi tidak sesuai.");
        return false;
    }

    return true;
}

// =====================================================
// 6. PROSES PENDAFTARAN
// =====================================================

if (formRegister) {
    formRegister.addEventListener("submit", async function (event) {
        event.preventDefault();

        hideMessage();

        if (!validateRegisterForm()) return;

        const nama = namaRegister.value.trim();
        const email = emailRegister.value.trim();
        const password = passwordRegister.value;

        btnRegister.disabled = true;
        btnRegister.textContent = "Memproses...";

        try {
            // Membuat akun baru
            const { data, error } = await supabase.auth.signUp({
                email: email,
                password: password,

                options: {
                    data: {
                        full_name: nama
                    }
                }
            });

            if (error) throw error;

            if (!data.user) {
                throw new Error("Akun gagal dibuat. Silakan coba kembali.");
            }

            // Jika email confirmation masih aktif
            if (!data.session) {
                showMessage(
                    "Akun berhasil dibuat. Silakan konfirmasi email sebelum login.",
                    "success"
                );

                formRegister.reset();
                return;
            }

            // Menutup sesi otomatis setelah pendaftaran
            const { error: signOutError } = await supabase.auth.signOut();

            if (signOutError) {
                throw signOutError;
            }

            // Mengosongkan form
            formRegister.reset();

            // Menampilkan pesan berhasil
            showMessage(
                "Pendaftaran berhasil! Silakan login menggunakan akun yang baru dibuat.",
                "success"
            );

            // Mengarahkan pengguna ke halaman login
            setTimeout(() => {
                window.location.href = "login.html";
            }, 1800);

        } catch (error) {
            console.error("Register error:", error);

            if (error.message.includes("User already registered")) {
                showMessage("Email tersebut sudah terdaftar. Silakan login.");

            } else if (error.message.includes("Password should be")) {
                showMessage("Kata sandi belum memenuhi ketentuan.");

            } else if (error.message.includes("Invalid email")) {
                showMessage("Format email yang kamu masukkan tidak valid.");

            } else if (error.message.includes("Failed to fetch")) {
                showMessage("Koneksi ke server gagal. Periksa internet dan konfigurasi Supabase.");

            } else {
                showMessage(
                    error.message || "Pendaftaran gagal. Silakan coba kembali."
                );
            }

        } finally {
            btnRegister.disabled = false;
            btnRegister.textContent = "Daftar";
        }
    });
}

// =====================================================
// 7. PENDAFTARAN GOOGLE
// =====================================================

if (btnRegisterGoogle) {
    btnRegisterGoogle.addEventListener("click", async function () {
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
            console.error("Google register error:", error);
            showMessage("Pendaftaran Google gagal: " + error.message);
        }
    });
}

// =====================================================
// 8. PENDAFTARAN FACEBOOK
// =====================================================

if (btnRegisterFacebook) {
    btnRegisterFacebook.addEventListener("click", async function () {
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
            console.error("Facebook register error:", error);
            showMessage("Pendaftaran Facebook gagal: " + error.message);
        }
    });
}

// =====================================================
// 9. INISIALISASI
// =====================================================

console.log("Register KosFinder berhasil dimuat.");
