
document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("heroSearch");
  const input = document.getElementById("locationInput");
  const hint = document.getElementById("searchHint");
  const toast = document.getElementById("toast");

  function showToast(message) {
    if (!toast) return;

    toast.textContent = message;
    toast.classList.add("show");

    window.clearTimeout(showToast.timer);

    showToast.timer = window.setTimeout(() => {
      toast.classList.remove("show");
    }, 2800);
  }

  // Pencarian dari halaman Beranda
  if (form && input) {
    form.addEventListener("submit", (event) => {
      event.preventDefault();

      const query = input.value.trim();

      if (!query) {
        if (hint) {
          hint.textContent =
            "Masukkan nama kos atau lokasi yang ingin kamu cari.";
        }

        input.focus();
        return;
      }

      if (hint) {
        hint.textContent = "";
      }

      // Arahkan ke search.html di folder utama proyek
      window.location.href =
        `search.html?q=${encodeURIComponent(query)}`;
    });

    input.addEventListener("input", () => {
      if (hint) {
        hint.textContent = "";
      }
    });
  }

  // Navigasi link yang belum tersedia
  document.querySelectorAll('a[href="#"]').forEach(link => {
    link.addEventListener("click", event => {
      event.preventDefault();

      showToast(
        "Bagian ini akan diaktifkan pada tahap pengembangan berikutnya."
      );
    });
  });
});
