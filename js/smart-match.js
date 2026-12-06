import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

/* =========================================================
   KONFIGURASI SUPABASE KOSFINDER
   Mengikuti project dan bucket yang dipakai halaman Cari Kos.
   ========================================================= */
const SUPABASE_URL = "https://qfxsiuaagrrwniulnylk.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_6NWCSvT06U96RozngaIdQQ_cLt4qDBI";
const STORAGE_BUCKET = "kos-images";
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const CAMPUS_4 = {
    name: "Universitas Negeri Gorontalo – Kampus 4",
    latitude: 0.554461,
    longitude: 123.1365838
};

const CRITERIA = [
    { key: "price", code: "C01", label: "Harga", type: "cost" },
    { key: "distance", code: "C02", label: "Jarak", type: "cost" },
    { key: "area", code: "C03", label: "Luas Kamar", type: "benefit" },
    { key: "facilities", code: "C04", label: "Fasilitas", type: "benefit" }
];

const DEFAULT_WEIGHTS = { price: 30, distance: 25, area: 20, facilities: 25 };
const $ = id => document.getElementById(id);

let rawKos = [];
let alternatives = [];
let rankedResults = [];
let calculatedRows = [];
let weights = { ...DEFAULT_WEIGHTS };
let excludedKos = [];
let toastTimer = null;

/* UTILITAS */
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
    })[char]);
}

function rupiah(value) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency", currency: "IDR", maximumFractionDigits: 0
    }).format(Number(value) || 0);
}

function numberID(value, digits = 2) {
    return new Intl.NumberFormat("id-ID", {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits
    }).format(Number(value) || 0);
}

function formatDistance(km) {
    if (!Number.isFinite(km)) return "Jarak tidak tersedia";
    if (km < 1) return `${Math.round(km * 1000)} m`;
    return `${numberID(km, 2)} km`;
}

function showToast(message) {
    const toast = $("smToast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 3200);
}

function showAlert(message, type = "info") {
    const alert = $("smAlert");
    alert.textContent = message;
    alert.className = "sm-alert";
    if (type === "error") alert.classList.add("is-error");
    if (type === "success") alert.classList.add("is-success");
    alert.hidden = false;
}

function hideAlert() {
    $("smAlert").hidden = true;
    $("smAlert").textContent = "";
}

function publicImageUrl(path) {
    if (!path) return "";
    return supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path).data.publicUrl || "";
}

function validNumber(value) {
    if (value === null || value === undefined || value === "") return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
}

function haversineKm(lat1, lon1, lat2, lon2) {
    const rad = degree => degree * Math.PI / 180;
    const dLat = rad(lat2 - lat1);
    const dLon = rad(lon2 - lon1);
    const a = Math.sin(dLat / 2) ** 2 +
        Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/* MEMUAT DATA ASLI DARI SUPABASE */
async function loadKosData() {
    showAlert("Sedang mengambil data kos published dari database KOSFINDER…");

    try {
        const { data: kosRows, error: kosError } = await supabase
            .from("kos")
            .select("*")
            .eq("status", "published")
            .order("created_at", { ascending: false });

        if (kosError) throw kosError;

        rawKos = kosRows || [];
        if (!rawKos.length) {
            showAlert("Belum ada data kos dengan status published. Publikasikan data kos terlebih dahulu melalui halaman admin.", "error");
            return;
        }

        const kosIds = rawKos.map(kos => kos.id);

        const [imageResponse, relationResponse] = await Promise.all([
            supabase.from("kos_images")
                .select("id, kos_id, storage_path, is_primary")
                .in("kos_id", kosIds),
            supabase.from("kos_facilities")
                .select("kos_id, facility_id")
                .in("kos_id", kosIds)
        ]);

        if (imageResponse.error) {
            console.warn("Foto kos tidak berhasil dimuat:", imageResponse.error.message);
        }
        if (relationResponse.error) {
            console.warn("Relasi fasilitas tidak berhasil dimuat:", relationResponse.error.message);
        }

        const relations = relationResponse.data || [];
        const facilityIds = [...new Set(relations.map(row => row.facility_id).filter(Boolean))];

        let facilityRows = [];
        if (facilityIds.length) {
            const { data, error } = await supabase
                .from("facilities")
                .select("id, nama_fasilitas")
                .in("id", facilityIds);
            if (error) {
                console.warn("Nama fasilitas tidak berhasil dimuat:", error.message);
            } else {
                facilityRows = data || [];
            }
        }

        const imageRows = imageResponse.data || [];
        const facilityNameById = new Map(
            facilityRows.map(item => [String(item.id), item.nama_fasilitas])
        );

        alternatives = [];
        excludedKos = [];

        rawKos.forEach(kos => {
            const price = validNumber(kos.harga ?? kos.harga_bulanan);
            const area = validNumber(kos.luas_kamar);
            const lat = validNumber(kos.latitude);
            const lon = validNumber(kos.longitude);

            const reasons = [];
            if (price === null || price <= 0) reasons.push("harga tidak tersedia atau tidak valid");
            if (area === null || area <= 0) reasons.push("luas kamar belum diisi atau tidak valid");
            if (lat === null || lon === null || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
                reasons.push("koordinat kos belum tersedia atau tidak valid");
            }

            const relatedFacilities = relations
                .filter(row => String(row.kos_id) === String(kos.id))
                .map(row => facilityNameById.get(String(row.facility_id)))
                .filter(Boolean);

            const uniqueFacilities = [...new Set(relatedFacilities)];
            const images = imageRows
                .filter(row => String(row.kos_id) === String(kos.id))
                .sort((a, b) => Number(Boolean(b.is_primary)) - Number(Boolean(a.is_primary)));

            if (reasons.length) {
                excludedKos.push({ name: kos.nama_kos || "Kos tanpa nama", reasons });
                return;
            }

            const distance = haversineKm(
                CAMPUS_4.latitude, CAMPUS_4.longitude, lat, lon
            );

            alternatives.push({
                id: kos.id,
                name: kos.nama_kos || "Kos tanpa nama",
                address: kos.alamat || "",
                price,
                distance,
                area,
                facilitiesCount: uniqueFacilities.length,
                facilities: uniqueFacilities,
                photoUrl: images.length ? publicImageUrl(images[0].storage_path) : "",
                description: kos.deskripsi || ""
            });
        });

        if (!alternatives.length) {
            const detail = excludedKos.slice(0, 4).map(item =>
                `${item.name}: ${item.reasons.join(", ")}`
            ).join(" | ");
            showAlert(
                `Data kos published ditemukan (${rawKos.length}), tetapi belum ada alternatif yang memenuhi data minimum SAW. Setiap kos perlu memiliki harga, luas kamar, latitude, dan longitude. ${detail}`,
                "error"
            );
            return;
        }

        hideAlert();
        if (excludedKos.length) {
            showAlert(
                `${alternatives.length} kos siap dihitung. ${excludedKos.length} kos dilewati karena data harga, luas kamar, atau koordinat belum lengkap. Periksa rincian pada console browser jika diperlukan.`,
                "info"
            );
        } else {
            showAlert(`${alternatives.length} data kos berhasil dimuat dari Supabase dan siap dihitung menggunakan SAW.`, "success");
        }

        console.info("KosFinder Smart Match:", {
            totalPublished: rawKos.length,
            included: alternatives.length,
            excluded: excludedKos
        });

    } catch (error) {
        console.error("Gagal memuat data Smart Match:", error);
        showAlert(
            `Gagal mengambil data dari Supabase: ${error.message || "Kesalahan tidak diketahui"}. Periksa koneksi, konfigurasi Supabase, dan kebijakan akses tabel.`,
            "error"
        );
    }
}

/* TAHAP 1 — BOBOT */
const weightInputs = {
    price: $("weightPrice"),
    distance: $("weightDistance"),
    area: $("weightArea"),
    facilities: $("weightFacilities")
};

const weightOutputs = {
    price: $("valuePrice"),
    distance: $("valueDistance"),
    area: $("valueArea"),
    facilities: $("valueFacilities")
};

function updateRangeFill(input) {
    const min = Number(input.min || 0);
    const max = Number(input.max || 100);
    const value = Number(input.value);
    const percent = ((value - min) / (max - min)) * 100;
    input.style.setProperty("--range-progress", `${percent}%`);
}

function updateWeightDisplay() {
    Object.keys(weights).forEach(key => {
        weightInputs[key].value = weights[key];
        weightOutputs[key].textContent = `${weights[key]}%`;
        updateRangeFill(weightInputs[key]);
    });

    const total = Object.values(weights).reduce((sum, value) => sum + value, 0);
    $("weightTotal").textContent = `${total}%`;
    $("weightTotal").parentElement.classList.toggle("is-invalid", total !== 100);
    $("weightValidation").textContent = total === 100 ? "Total Bobot:" : "Total belum 100%:";
    $("startCalculation").disabled = total !== 100 || alternatives.length === 0;
}

Object.entries(weightInputs).forEach(([key, input]) => {
    input.addEventListener("input", () => {
        weights[key] = Number(input.value);
        updateWeightDisplay();
    });
});

/* TAHAP 2 — PERHITUNGAN SAW */
function buildDecisionMatrix() {
    return alternatives.map(item => ({
        ...item,
        values: {
            price: item.price,
            distance: item.distance,
            area: item.area,
            facilities: item.facilitiesCount
        }
    }));
}

function normalizeMatrix(matrix) {
    const minima = {
        price: Math.min(...matrix.map(row => row.values.price)),
        distance: Math.min(...matrix.map(row => row.values.distance))
    };
    const maxima = {
        area: Math.max(...matrix.map(row => row.values.area)),
        facilities: Math.max(...matrix.map(row => row.values.facilities))
    };

    return matrix.map(row => {
        const normalized = {};
        normalized.price = row.values.price > 0
            ? minima.price / row.values.price
            : 0;
        normalized.distance = row.values.distance > 0
            ? minima.distance / row.values.distance
            : (minima.distance === 0 ? 1 : 0);
        normalized.area = maxima.area > 0
            ? row.values.area / maxima.area
            : 1;
        normalized.facilities = maxima.facilities > 0
            ? row.values.facilities / maxima.facilities
            : 1;

        return { ...row, normalized };
    });
}

function calculatePreference(normalizedRows) {
    return normalizedRows.map(row => {
        const weighted = {
            price: row.normalized.price * weights.price / 100,
            distance: row.normalized.distance * weights.distance / 100,
            area: row.normalized.area * weights.area / 100,
            facilities: row.normalized.facilities * weights.facilities / 100
        };
        const score = Object.values(weighted).reduce((sum, value) => sum + value, 0);
        return { ...row, weighted, score };
    });
}

function renderDecisionTable(rows) {
    $("decisionTableBody").innerHTML = rows.map((row, index) => `
        <tr>
            <td>${escapeHTML(row.name)}</td>
            <td>${rupiah(row.values.price)}</td>
            <td>${numberID(row.values.distance, 3)} km</td>
            <td>${numberID(row.values.area, 2)} m²</td>
            <td>${row.values.facilities}</td>
        </tr>
    `).join("");
}

function renderNormalizationTable(rows) {
    $("normalizationTableBody").innerHTML = rows.map(row => `
        <tr>
            <td>${escapeHTML(row.name)}</td>
            <td>${numberID(row.normalized.price, 4)}</td>
            <td>${numberID(row.normalized.distance, 4)}</td>
            <td>${numberID(row.normalized.area, 4)}</td>
            <td>${numberID(row.normalized.facilities, 4)}</td>
        </tr>
    `).join("");
}

function renderWeightedTable(rows) {
    $("weightedTableBody").innerHTML = rows.map(row => `
        <tr>
            <td>${escapeHTML(row.name)}</td>
            <td>${numberID(row.weighted.price, 4)}</td>
            <td>${numberID(row.weighted.distance, 4)}</td>
            <td>${numberID(row.weighted.area, 4)}</td>
            <td>${numberID(row.weighted.facilities, 4)}</td>
            <td><strong>${numberID(row.score, 4)}</strong></td>
        </tr>
    `).join("");

    $("weightReference").innerHTML = `
        <span>W1 Harga = ${weights.price}%</span>
        <span>W2 Jarak = ${weights.distance}%</span>
        <span>W3 Luas = ${weights.area}%</span>
        <span>W4 Fasilitas = ${weights.facilities}%</span>
    `;

    const first = rows[0];
    if (first) {
        $("equationNote").innerHTML =
            `<strong>Contoh perhitungan ${escapeHTML(first.name)}:</strong><br>` +
            `Vi = (${numberID(first.normalized.price, 4)} × ${numberID(weights.price / 100, 2)}) + ` +
            `(${numberID(first.normalized.distance, 4)} × ${numberID(weights.distance / 100, 2)}) + ` +
            `(${numberID(first.normalized.area, 4)} × ${numberID(weights.area / 100, 2)}) + ` +
            `(${numberID(first.normalized.facilities, 4)} × ${numberID(weights.facilities / 100, 2)}) ` +
            `= <strong>${numberID(first.score, 4)}</strong>.`;
    }
}


function runSAWCalculation() {
    const total = Object.values(weights).reduce((sum, value) => sum + value, 0);
    if (total !== 100) {
        showAlert(`Total bobot saat ini ${total}%. Sesuaikan hingga tepat 100% sebelum melanjutkan.`, "error");
        return false;
    }
    if (!alternatives.length) {
        showAlert("Belum ada data kos yang memenuhi syarat perhitungan SAW.", "error");
        return false;
    }

    const decisionRows = buildDecisionMatrix();
    const normalizedRows = normalizeMatrix(decisionRows);
    calculatedRows = calculatePreference(normalizedRows);
    rankedResults = [...calculatedRows].sort((a, b) => b.score - a.score);

    renderDecisionTable(decisionRows);
    renderNormalizationTable(normalizedRows);
    // Tahap 2 menampilkan nilai Vi untuk setiap alternatif, bukan tabel peringkat.
    renderWeightedTable(calculatedRows);

    const countMessage = excludedKos.length
        ? `Perhitungan menggunakan ${alternatives.length} alternatif. ${excludedKos.length} data kos tidak disertakan karena data wajib belum lengkap.`
        : `Perhitungan selesai menggunakan seluruh ${alternatives.length} alternatif kos yang tersedia.`;
    showAlert(countMessage, excludedKos.length ? "info" : "success");
    return true;
}

/* TAHAP 3 — HASIL REKOMENDASI */
function renderPreferenceSummary() {
    const labels = [
        ["Harga", weights.price],
        ["Jarak", weights.distance],
        ["Luas Kamar", weights.area],
        ["Fasilitas", weights.facilities]
    ];
    $("preferenceSummary").innerHTML = labels.map(([label, value]) => `
        <div class="sm-summary-row"><span>${label}</span><strong>${value} %</strong></div>
    `).join("");
}

function renderResultCards() {
    const cards = rankedResults.slice(0, 3);
    if (!rankedResults.length) {
        $("resultCards").innerHTML = `<div class="sm-empty">Belum ada hasil rekomendasi untuk ditampilkan.</div>`;
        return;
    }

    $("resultCards").innerHTML = cards.map((row, index) => {
        const photo = row.photoUrl
            ? `<img class="sm-result-photo" src="${escapeHTML(row.photoUrl)}" alt="Foto ${escapeHTML(row.name)}" loading="lazy">`
            : `<div class="sm-result-photo sm-photo-placeholder" role="img" aria-label="Foto kos belum tersedia">KosFinder</div>`;
        const tags = [
            `${numberID(row.area, 0)} m²`,
            ...row.facilities.slice(0, 2),
            ...(row.facilities.length > 2 ? [`+${row.facilities.length - 2}`] : [])
        ];
        return `
            <article class="sm-result-card ${index === 0 ? "is-first" : ""}">
                <div class="sm-rank-medal">${index + 1}</div>
                ${photo}
                <div class="sm-result-info">
                    <h3>${escapeHTML(row.name)}</h3>
                    <p class="sm-result-distance">${formatDistance(row.distance)} dari Kampus 4 UNG</p>
                    <p class="sm-result-price">${rupiah(row.price)}<small>/bulan</small></p>
                    <div class="sm-result-tags">${tags.map(tag => `<span>${escapeHTML(tag)}</span>`).join("")}</div>
                </div>
                <div class="sm-result-score">
                    <small>Nilai Preferensinya</small>
                    <strong>${numberID(row.score, 4)}</strong>
                </div>
            </article>
        `;
    }).join("");

    $("resultsSubtitle").textContent =
        `${rankedResults.length} alternatif kos diurutkan berdasarkan nilai preferensi tertinggi. Jarak dihitung dari ${CAMPUS_4.name}.`;
}

function renderFullRanking() {
    $("fullRankingBody").innerHTML = rankedResults.map((row, index) => `
        <tr>
            <td>${index + 1}</td>
            <td>${escapeHTML(row.name)}</td>
            <td>${rupiah(row.price)}</td>
            <td>${formatDistance(row.distance)}</td>
            <td>${numberID(row.area, 2)} m²</td>
            <td>${row.facilitiesCount}</td>
            <td><strong>${numberID(row.score, 4)}</strong></td>
        </tr>
    `).join("");
}

function renderStage3() {
    renderPreferenceSummary();
    renderResultCards();
    renderFullRanking();
}

/* NAVIGASI TIGA TAHAP */
function setStage(stageNumber) {
    [1, 2, 3].forEach(number => {
        const section = $(`stage${number}`);
        section.hidden = number !== stageNumber;
        section.classList.toggle("is-visible", number === stageNumber);

        const progress = document.querySelector(`[data-progress="${number}"]`);
        progress.classList.toggle("is-active", number === stageNumber);
        progress.classList.toggle("is-complete", number < stageNumber);
        const numberBadge = progress.querySelector(".sm-step-number");
        numberBadge.textContent = number < stageNumber ? "✓" : String(number);
    });

    window.scrollTo({ top: 0, behavior: "smooth" });
}

$("startCalculation").addEventListener("click", () => {
    if (!runSAWCalculation()) return;
    hideAlert();
    setStage(2);
    showAlert("Matriks keputusan, normalisasi, dan nilai preferensi dihitung dari data kos Supabase.", "success");
});

$("backToPreferences").addEventListener("click", () => setStage(1));

$("showRecommendations").addEventListener("click", () => {
    if (!rankedResults.length) {
        showAlert("Belum ada hasil perhitungan. Kembali dan jalankan proses SAW.", "error");
        return;
    }
    renderStage3();
    setStage(3);
    hideAlert();
});

$("backToCalculation").addEventListener("click", () => setStage(2));

$("restartSmartMatch").addEventListener("click", () => {
    setStage(1);
    showToast("Silakan ubah bobot preferensi, lalu hitung kembali.");
});

document.querySelectorAll(".sm-calculation-menu a").forEach(link => {
    link.addEventListener("click", () => {
        document.querySelectorAll(".sm-calculation-menu a").forEach(item => item.classList.remove("is-current"));
        link.classList.add("is-current");
    });
});

/* UNDUH HASIL DALAM FORMAT CSV */
function downloadCSV() {
    if (!rankedResults.length) {
        showToast("Belum ada hasil yang dapat diunduh.");
        return;
    }

    const rows = [
        ["Peringkat", "Nama Kos", "Harga per Bulan (Rp)", "Jarak dari Kampus 4 (km)", "Luas Kamar (m2)", "Jumlah Fasilitas", "Nilai Preferensi (Vi)"],
        ...rankedResults.map((row, index) => [
            index + 1, row.name, row.price, row.distance.toFixed(4),
            row.area, row.facilitiesCount, row.score.toFixed(6)
        ])
    ];

    const csv = "\uFEFF" + rows.map(row =>
        row.map(value => `"${String(value ?? "").replace(/"/g, '""')}"`).join(";")
    ).join("\r\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "hasil-smart-match-kosfinder.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}

$("downloadResults").addEventListener("click", downloadCSV);

/* INISIALISASI */
updateWeightDisplay();
loadKosData();
