
/* =====================================================
   KOSFINDER - CONTACT PAGE
   EmailJS Integration
===================================================== */

const CONTACT_EMAIL = "infokosfinder@gmail.com";
const WHATSAPP_NUMBER = "6285256647202";

// EMAILJS CONFIGURATION
const EMAILJS_PUBLIC_KEY = "Q54CgGuTADi4srHUu";
const EMAILJS_SERVICE_ID = "service_b8aw9fq";
const EMAILJS_TEMPLATE_ID = "template_r5k2iqk";

// ELEMENTS
const contactForm = document.getElementById("contactForm");
const contactStatus = document.getElementById("contactFormStatus");
const contactSubmit = document.getElementById("contactSubmit");

function setContactStatus(message, type = "info") {
    if (!contactStatus) return;

    contactStatus.textContent = message;
    contactStatus.className = `contact-form-status is-${type}`;
}

if (contactForm) {

    contactForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        if (!contactForm.reportValidity()) return;

        const formData = new FormData(contactForm);

        // Proteksi spam sederhana
        if (String(formData.get("company_website") || "").trim()) {
            return;
        }

        const name = String(formData.get("from_name") || "").trim();
        const email = String(formData.get("reply_to") || "").trim();
        const whatsapp = String(formData.get("phone") || "").trim();
        const subject = String(formData.get("subject") || "").trim();
        const message = String(formData.get("message") || "").trim();

        if (!name || !email || !subject || !message) {
            setContactStatus(
                "Mohon lengkapi seluruh kolom yang wajib diisi.",
                "error"
            );
            return;
        }

        if (!window.emailjs) {
            setContactStatus(
                "EmailJS gagal dimuat. Periksa koneksi internet.",
                "error"
            );
            return;
        }

        contactSubmit.disabled = true;
        contactSubmit.querySelector("span").textContent = "Mengirim...";

        setContactStatus(
            "Pesan sedang dikirim ke email KOSFINDER...",
            "info"
        );

        try {

            // Nama variabel harus sesuai dengan template EmailJS
            const templateParams = {
                name: name,
                email: email,
                whatsapp: whatsapp || "-",
                subject: subject,
                message: message
            };

            await window.emailjs.send(
                EMAILJS_SERVICE_ID,
                EMAILJS_TEMPLATE_ID,
                templateParams,
                {
                    publicKey: EMAILJS_PUBLIC_KEY
                }
            );

            setContactStatus(
                "Pesan berhasil dikirim! Terima kasih telah menghubungi KOSFINDER.",
                "success"
            );

            contactForm.reset();

        } catch (error) {

            console.error("EmailJS Error:", error);

            setContactStatus(
                "Pesan gagal dikirim. Silakan coba kembali atau hubungi kami melalui WhatsApp.",
                "error"
            );

        } finally {

            contactSubmit.disabled = false;
            contactSubmit.querySelector("span").textContent = "Kirim Pesan";

        }
    });
}

// WHATSAPP LINK
document.querySelectorAll('a[href*="wa.me"]').forEach((link) => {

    const url = new URL(link.href);
    url.pathname = `/${WHATSAPP_NUMBER}`;

    link.href = url.toString();

});
