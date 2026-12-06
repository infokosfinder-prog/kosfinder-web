import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const SUPABASE_URL = "https://qfxsiuaagrrwniulnylk.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_6NWCSvT06U96RozngaIdQQ_cLt4qDBI";
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const STORAGE_BUCKET = "kos-images";
const ITEMS_PER_PAGE = 5;
const FAVORITE_KEY = "kosfinder_favorites";

const $ = id => document.getElementById(id);

const form = $("searchFilterForm");
const locationInput = $("locationInput");
const locationHelp = $("locationHelp");
const locationSuggestions = $("locationSuggestions");
const minPriceInput = $("minPrice");
const maxPriceInput = $("maxPrice");
const minPriceLabel = $("minPriceLabel");
const maxPriceLabel = $("maxPriceLabel");
const maxDistanceSelect = $("maxDistance");
const facilityList = $("facilityList");
const resultsDescription = $("resultsDescription");
const resultsList = $("kosResultsList");
const searchStatus = $("searchStatus");
const sortResults = $("sortResults");
const pagination = $("searchPagination");
const paginationNumbers = $("paginationNumbers");
const previousPageButton = $("previousPage");
const nextPageButton = $("nextPage");
const resetFilterButton = $("resetFilterBtn");
const mobileFilterButton = $("mobileFilterBtn");
const filterSidebar = $("filterSidebar");
const favoriteCount = $("favoriteCount");
const navFavoriteButton = $("showFavoritesBtn") || $("navFavoriteBtn");
const detailOverlay = $("kosDetailOverlay");
const detailContent = $("kosDetailContent");
const closeDetailButton = $("closeDetailBtn");
const toast = $("searchToast");

let allKos = [];
let reviewSummary = {};
let currentUserId = null;
let currentReviewKosId = null;
let filteredKos = [];
let currentPage = 1;
let destinationCoordinates = null;
let destinationName = "";
let currentLocationRequest = 0;

// Lokasi kampus UNG berdasarkan daftar alamat pada situs resmi UNG.
// Koordinat diambil saat dipilih melalui geocoding alamat, bukan ditebak.
const CAMPUS_LOCATIONS = [
    {
        name: "Universitas Negeri Gorontalo – Kampus 1",
        address: "Jl. Jenderal Sudirman No. 6, Wumialo, Kota Tengah, Kota Gorontalo, Gorontalo 96128, Indonesia",
        searchTerms: ["kampus 1 ung", "ung kampus 1", "kampus satu ung", "universitas negeri gorontalo kampus 1"]
    },
    {
        name: "Universitas Negeri Gorontalo – Kampus 2",
        address: "Jl. Drs. Achmad Nadjamuddin, Limba U Dua, Kota Selatan, Kota Gorontalo, Gorontalo 96138, Indonesia",
        searchTerms: ["kampus 2 ung", "ung kampus 2", "kampus dua ung", "universitas negeri gorontalo kampus 2"]
    },
    {
        name: "Universitas Negeri Gorontalo – Kampus 3",
        address: "Jl. Andalas, Tanggikiki, Sipatana, Kota Gorontalo, Gorontalo 96138, Indonesia",
        searchTerms: ["kampus 3 ung", "ung kampus 3", "kampus tiga ung", "universitas negeri gorontalo kampus 3"]
    },
    {
        name: "Universitas Negeri Gorontalo – Kampus 4",
        address: "Jl. Prof. Ing. B.J. Habibie, Moutong, Tilongkabila, Kabupaten Bone Bolango, Gorontalo 96119, Indonesia",
        latitude: 0.554461,
        longitude: 123.1365838,
        searchTerms: ["kampus 4 ung", "ung kampus 4", "kampus empat ung", "universitas negeri gorontalo kampus 4", "moutong"]
    }
];
let lastGeocodeTime = 0;
let favoriteIds = loadFavorites();
let showingFavoritesOnly = false;

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

function normalizeText(value) {
    return String(value ?? "")
        .toLowerCase()
        .trim()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
}

function formatRupiah(value) {
    const amount = Number(value);

    if (!Number.isFinite(amount)) {
        return "Harga belum tersedia";
    }

    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0
    }).format(amount);
}

function formatDistance(meters) {
    if (!Number.isFinite(meters)) return "-";

    if (meters < 1000) {
        return `${Math.round(meters)} m`;
    }

    return `${(meters / 1000).toFixed(1).replace(".", ",")} km`;
}

function showToast(message) {
    if (!toast) return;

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(showToast.timer);

    showToast.timer = setTimeout(() => {
        toast.classList.remove("show");
    }, 3000);
}

function showStatus(message) {
    if (!searchStatus) return;

    searchStatus.textContent = message;
    searchStatus.hidden = false;
}

function hideStatus() {
    if (!searchStatus) return;

    searchStatus.hidden = true;
    searchStatus.textContent = "";
}

function getPublicImageUrl(path) {
    if (!path) return "";

    return supabase.storage
        .from(STORAGE_BUCKET)
        .getPublicUrl(path).data.publicUrl || "";
}

function getKosPrice(kos) {
    return Number(kos.harga ?? kos.harga_bulanan ?? 0);
}

function getKosCoordinates(kos) {
    const latitude = Number(kos.latitude);
    const longitude = Number(kos.longitude);

    if (
        kos.latitude === null ||
        kos.latitude === undefined ||
        kos.longitude === null ||
        kos.longitude === undefined ||
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        latitude < -90 ||
        latitude > 90 ||
        longitude < -180 ||
        longitude > 180
    ) {
        return null;
    }

    return { latitude, longitude };
}

/* FAVORIT */

function loadFavorites() {
    try {
        const stored = JSON.parse(
            localStorage.getItem(FAVORITE_KEY) || "[]"
        );

        return Array.isArray(stored)
            ? stored.map(String)
            : [];

    } catch {
        return [];
    }
}

function saveFavorites() {
    localStorage.setItem(
        FAVORITE_KEY,
        JSON.stringify(favoriteIds)
    );

    updateFavoriteCount();
}

function updateFavoriteCount() {
    if (!favoriteCount) return;

    favoriteCount.textContent = favoriteIds.length;

    favoriteCount.classList.toggle(
        "show",
        favoriteIds.length > 0
    );
}

function toggleFavorite(kosId) {
    const id = String(kosId);

    if (favoriteIds.includes(id)) {
        favoriteIds = favoriteIds.filter(
            item => item !== id
        );

        showToast("Kos dihapus dari favorit.");

    } else {
        favoriteIds.push(id);

        showToast("Kos berhasil ditambahkan ke favorit.");
    }

    saveFavorites();
    renderCurrentPage();
}

navFavoriteButton?.addEventListener("click", event => {
    event.preventDefault();

    showingFavoritesOnly = !showingFavoritesOnly;
    currentPage = 1;

    applyFilters();

    navFavoriteButton.classList.toggle(
        "favorite-filter-active",
        showingFavoritesOnly
    );

    navFavoriteButton.setAttribute(
        "aria-pressed",
        String(showingFavoritesOnly)
    );

    showToast(
        showingFavoritesOnly
            ? "Menampilkan kos favorit."
            : "Menampilkan semua kos."
    );
});

updateFavoriteCount();

/* AMBIL DATA KOS DARI SUPABASE */

async function loadKosData() {
    if (!resultsList) return;

    resultsList.innerHTML = `
        <div class="search-loading">
            <div class="loading-spinner"></div>
            <p>Sedang memuat data kos...</p>
        </div>
    `;

    try {
        const { data: kosData, error: kosError } = await supabase
            .from("kos")
            .select("*")
            .eq("status", "published")
            .order("created_at", { ascending: false });

        if (kosError) throw kosError;

        allKos = kosData || [];

        console.info(
            `KosFinder: ${allKos.length} data kos published berhasil dibaca.`
        );

        if (allKos.length === 0) {
            filteredKos = [];
            renderCurrentPage();

            if (resultsDescription) {
                resultsDescription.textContent =
                    "Belum ada kos yang dipublikasikan.";
            }

            return;
        }

        const kosIds = allKos.map(kos => kos.id);

        // Mengambil foto kos.
        // Jika foto gagal dibaca, data utama kos tetap ditampilkan.
        const { data: imageData, error: imageError } = await supabase
            .from("kos_images")
            .select("id, kos_id, storage_path, is_primary")
            .in("kos_id", kosIds);

        if (imageError) {
            console.warn(
                "Foto kos tidak dapat dimuat:",
                imageError.message
            );
        }

        // Mengambil relasi fasilitas.
        const {
            data: kosFacilityData,
            error: facilityRelationError
        } = await supabase
            .from("kos_facilities")
            .select("kos_id, facility_id")
            .in("kos_id", kosIds);

        if (facilityRelationError) {
            console.warn(
                "Relasi fasilitas kos tidak dapat dimuat:",
                facilityRelationError.message
            );
        }

        // Mengambil daftar nama fasilitas.
        const facilityIds = [
            ...new Set(
                (kosFacilityData || [])
                    .map(item => item.facility_id)
                    .filter(Boolean)
            )
        ];

        let facilitiesData = [];

        if (facilityIds.length) {
            const { data, error } = await supabase
                .from("facilities")
                .select("id, nama_fasilitas")
                .in("id", facilityIds);

            if (error) {
                console.warn(
                    "Daftar fasilitas tidak dapat dimuat:",
                    error.message
                );
            } else {
                facilitiesData = data || [];
            }
        }

        // Menggabungkan data kos, foto, dan fasilitas.
        allKos = allKos.map(kos => {
            const kosImages = (imageData || [])
                .filter(image =>
                    String(image.kos_id) === String(kos.id)
                )
                .sort((a, b) =>
                    Number(b.is_primary) - Number(a.is_primary)
                );

            const relatedFacilityIds = (kosFacilityData || [])
                .filter(item =>
                    String(item.kos_id) === String(kos.id)
                )
                .map(item => String(item.facility_id));

            const kosFacilities = facilitiesData
                .filter(facility =>
                    relatedFacilityIds.includes(
                        String(facility.id)
                    )
                )
                .map(facility => facility.nama_fasilitas);

            return {
                ...kos,
                images: kosImages,
                photoUrl: kosImages.length
                    ? getPublicImageUrl(
                        kosImages[0].storage_path
                    )
                    : "",
                facilities: kosFacilities,
                distanceMeters: null
            };
        });

        if (resultsDescription) {
            resultsDescription.textContent =
                `${allKos.length} kos tersedia di KosFinder`;
        }

        renderCurrentPage();

    } catch (error) {
        console.error("Gagal mengambil data kos:", error);

        resultsList.innerHTML = `
            <div class="search-error">
                <h3>Data Kos Gagal Dimuat</h3>
                <p>${escapeHTML(error.message)}</p>
                <button
                    type="button"
                    class="detail-button"
                    id="retrySearch"
                >
                    Coba Lagi
                </button>
            </div>
        `;

        $("retrySearch")?.addEventListener(
            "click",
            loadKosData
        );
    }
}

/* GEOCODING OPENSTREETMAP */

async function geocodeLocation(query) {
    const cleanQuery = query.trim();

    if (!cleanQuery) {
        throw new Error(
            "Masukkan lokasi tujuan terlebih dahulu."
        );
    }

    const elapsed = Date.now() - lastGeocodeTime;

    if (elapsed < 1100) {
        await new Promise(resolve =>
            setTimeout(resolve, 1100 - elapsed)
        );
    }

    const url =
        "https://nominatim.openstreetmap.org/search" +
        "?format=jsonv2" +
        "&limit=1" +
        "&countrycodes=id" +
        "&q=" + encodeURIComponent(cleanQuery);

    const response = await fetch(url, {
        headers: {
            "Accept": "application/json",
            "Accept-Language": "id"
        }
    });

    lastGeocodeTime = Date.now();

    if (!response.ok) {
        throw new Error(
            "Layanan pencarian lokasi sedang tidak tersedia."
        );
    }

    const results = await response.json();

    if (!results.length) {
        throw new Error(
            "Lokasi tidak ditemukan. Coba gunakan nama lokasi yang lebih lengkap."
        );
    }

    const result = results[0];

    return {
        latitude: Number(result.lat),
        longitude: Number(result.lon),
        displayName: result.display_name
    };
}

/* HITUNG JARAK HAVERSINE */

function calculateDistance(lat1, lon1, lat2, lon2) {
    const earthRadius = 6371000;
    const toRadians = degrees => degrees * Math.PI / 180;

    const dLat = toRadians(lat2 - lat1);
    const dLon = toRadians(lon2 - lon1);

    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRadians(lat1)) *
        Math.cos(toRadians(lat2)) *
        Math.sin(dLon / 2) ** 2;

    const c = 2 * Math.atan2(
        Math.sqrt(a),
        Math.sqrt(1 - a)
    );

    return earthRadius * c;
}

function calculateAllDistances() {
    if (!destinationCoordinates) return;

    allKos = allKos.map(kos => {
        const coordinates = getKosCoordinates(kos);

        if (!coordinates) {
            return {
                ...kos,
                distanceMeters: null
            };
        }

        const distance = calculateDistance(
            destinationCoordinates.latitude,
            destinationCoordinates.longitude,
            coordinates.latitude,
            coordinates.longitude
        );

        return {
            ...kos,
            distanceMeters: distance
        };
    });
}

/* PENCARIAN LOKASI */

async function applyDestinationSearch() {
    if (!locationInput) return;

    const query = locationInput.value.trim();
    const requestId = ++currentLocationRequest;

    if (!query) {
        destinationCoordinates = null;
        destinationName = "";

        if (locationHelp) {
            locationHelp.textContent =
                "Masukkan kampus, kantor, atau lokasi tujuan.";
        }

        allKos = allKos.map(kos => ({
            ...kos,
            distanceMeters: null
        }));

        applyFilters();
        return;
    }

    // Prioritaskan lokasi kampus yang sudah ditentukan di dalam kode.
    const normalizedQuery = normalizeText(query);
    const selectedCampus = CAMPUS_LOCATIONS.find(campus => {
        const normalizedName = normalizeText(campus.name);
        return (
            normalizedName === normalizedQuery ||
            campus.searchTerms.some(term =>
                normalizeText(term) === normalizedQuery
            )
        );
    });

    if (
        selectedCampus &&
        Number.isFinite(selectedCampus.latitude) &&
        Number.isFinite(selectedCampus.longitude)
    ) {
        destinationCoordinates = {
            latitude: selectedCampus.latitude,
            longitude: selectedCampus.longitude
        };
        destinationName = selectedCampus.name;

        calculateAllDistances();

        if (locationHelp) {
            locationHelp.textContent =
                `${selectedCampus.name} berhasil ditemukan.`;
        }

        showStatus(
            `Jarak kos dihitung dari ${selectedCampus.name}.`
        );

        applyFilters();
        return;
    }

    if (locationHelp) {
        locationHelp.textContent =
            "Sedang mencari koordinat lokasi...";
    }

    try {
        const result = await geocodeLocation(query);

        if (requestId !== currentLocationRequest) return;

        destinationCoordinates = {
            latitude: result.latitude,
            longitude: result.longitude
        };

        destinationName = query;

        calculateAllDistances();

        if (locationHelp) {
            locationHelp.textContent =
                "Lokasi ditemukan: " + result.displayName;
        }

        showStatus(
            `Jarak kos dihitung dari lokasi tujuan: ${result.displayName}`
        );

        applyFilters();

    } catch (error) {
        if (requestId !== currentLocationRequest) return;

        destinationCoordinates = null;
        destinationName = "";

        allKos = allKos.map(kos => ({
            ...kos,
            distanceMeters: null
        }));

        if (locationHelp) {
            locationHelp.textContent = error.message;
        }

        showStatus(
            error.message +
            " Hasil pencarian nama kos dan alamat tetap dapat digunakan tanpa filter jarak."
        );

        applyFilters();
    }
}

/* SARAN LOKASI: KAMPUS UNG + OPENSTREETMAP */

let suggestionTimer = null;
let suggestionRequestId = 0;

function campusMatchesQuery(campus, query) {
    const normalizedQuery = normalizeText(query);

    if (!normalizedQuery) return false;

    const fullName = normalizeText(campus.name);
    const address = normalizeText(campus.address);

    return (
        fullName.includes(normalizedQuery) ||
        campus.searchTerms.some(term =>
            normalizeText(term).includes(normalizedQuery) ||
            normalizedQuery.includes(normalizeText(term))
        ) ||
        (
            normalizedQuery.includes("universitas negeri gorontalo") &&
            fullName.includes("universitas negeri gorontalo")
        ) ||
        (
            normalizedQuery === "ung" ||
            normalizedQuery.startsWith("ung ")
        )
    );
}

async function selectCampusLocation(campus) {
    const requestId = ++currentLocationRequest;
    suggestionRequestId++;

    if (locationInput) {
        locationInput.value = campus.name;
    }

    locationSuggestions?.classList.remove("show");

    // Kampus 4 memiliki koordinat tetap, sehingga tidak perlu geocoding.
    if (
        Number.isFinite(campus.latitude) &&
        Number.isFinite(campus.longitude)
    ) {
        destinationCoordinates = {
            latitude: campus.latitude,
            longitude: campus.longitude
        };

        destinationName = campus.name;
        calculateAllDistances();

        if (locationHelp) {
            locationHelp.textContent =
                `${campus.name} berhasil ditemukan.`;
        }

        showStatus(
            `Jarak kos dihitung dari ${campus.name}.`
        );

        applyFilters();
        return;
    }

    // Kampus lain tetap menggunakan OpenStreetMap.
    if (locationHelp) {
        locationHelp.textContent =
            `Mencari koordinat ${campus.name}...`;
    }

    try {
        const result = await geocodeLocation(campus.address);

        if (requestId !== currentLocationRequest) return;

        destinationCoordinates = {
            latitude: result.latitude,
            longitude: result.longitude
        };

        destinationName = campus.name;
        calculateAllDistances();

        if (locationHelp) {
            locationHelp.textContent =
                `${campus.name} dipilih. ${result.displayName}`;
        }

        showStatus(
            `Jarak kos dihitung dari ${campus.name}.`
        );

        applyFilters();

    } catch (error) {
        if (requestId !== currentLocationRequest) return;

        destinationCoordinates = null;
        destinationName = "";

        allKos = allKos.map(kos => ({
            ...kos,
            distanceMeters: null
        }));

        if (locationHelp) {
            locationHelp.textContent =
                `Koordinat ${campus.name} belum berhasil ditemukan.`;
        }

        showStatus(
            `Alamat ${campus.name} belum berhasil diubah menjadi koordinat. ` +
            `Coba pilih lokasi dari hasil OpenStreetMap atau masukkan alamat yang lebih lengkap.`
        );

        applyFilters();
        console.warn("Geocoding kampus UNG gagal:", error);
    }
}

function selectOSMLocation(result) {
    const requestId = ++currentLocationRequest;
    suggestionRequestId++;

    if (locationInput) {
        locationInput.value = result.display_name;
    }

    locationSuggestions?.classList.remove("show");

    destinationCoordinates = {
        latitude: Number(result.lat),
        longitude: Number(result.lon)
    };

    destinationName = result.display_name;
    calculateAllDistances();

    if (locationHelp) {
        locationHelp.textContent =
            "Lokasi dipilih: " + result.display_name;
    }

    showStatus(
        `Jarak kos dihitung dari lokasi tujuan: ${result.display_name}`
    );

    applyFilters();
}

locationInput?.addEventListener("input", () => {
    clearTimeout(suggestionTimer);

    const requestId = ++suggestionRequestId;
    const query = locationInput.value.trim();

    // Ketika pengguna mengubah teks, jangan gunakan koordinat pilihan sebelumnya.
    destinationCoordinates = null;
    destinationName = "";

    locationSuggestions?.classList.remove("show");

    if (query.length < 2) return;

    suggestionTimer = setTimeout(async () => {
        // Tampilkan empat kampus UNG sebagai pilihan khusus.
        const matchingCampuses = CAMPUS_LOCATIONS.filter(campus =>
            campusMatchesQuery(campus, query)
        );

        if (!locationSuggestions) return;

        locationSuggestions.innerHTML = "";

        matchingCampuses.forEach(campus => {
            const button = document.createElement("button");

            button.type = "button";
            button.className = "location-suggestion campus-suggestion";
            button.textContent = campus.name + " — " + campus.address;

            button.addEventListener("click", () => {
                selectCampusLocation(campus);
            });

            locationSuggestions.appendChild(button);
        });

        // Hasil OpenStreetMap tetap tersedia untuk lokasi selain kampus UNG.
        try {
            const url =
                "https://nominatim.openstreetmap.org/search" +
                "?format=jsonv2" +
                "&limit=4" +
                "&countrycodes=id" +
                "&q=" + encodeURIComponent(query);

            const response = await fetch(url, {
                headers: {
                    "Accept": "application/json",
                    "Accept-Language": "id"
                }
            });

            if (requestId !== suggestionRequestId) return;
            if (!response.ok) throw new Error("Pencarian lokasi gagal.");

            const results = await response.json();

            results.forEach(result => {
                const button = document.createElement("button");

                button.type = "button";
                button.className = "location-suggestion";
                button.textContent = result.display_name;

                button.addEventListener("click", () => {
                    selectOSMLocation(result);
                });

                locationSuggestions.appendChild(button);
            });

            if (locationSuggestions.children.length) {
                locationSuggestions.classList.add("show");
            } else {
                locationSuggestions.classList.remove("show");
            }

        } catch (error) {
            console.warn("Saran lokasi OpenStreetMap gagal:", error);

            if (
                requestId === suggestionRequestId &&
                locationSuggestions.children.length
            ) {
                locationSuggestions.classList.add("show");
            }
        }
    }, 450);
});

document.addEventListener("click", event => {
    if (!event.target.closest(".location-input-wrap")) {
        locationSuggestions?.classList.remove("show");
    }
});

/* FILTER HARGA */

function updatePriceLabels() {
    if (!minPriceInput || !maxPriceInput) return;

    let min = Number(minPriceInput.value);
    let max = Number(maxPriceInput.value);

    if (min > max) {
        [min, max] = [max, min];
    }

    if (minPriceLabel) {
        minPriceLabel.textContent = formatRupiah(min);
    }

    if (maxPriceLabel) {
        maxPriceLabel.textContent = formatRupiah(max);
    }
}

minPriceInput?.addEventListener("input", () => {
    if (
        Number(minPriceInput.value) >
        Number(maxPriceInput.value)
    ) {
        maxPriceInput.value = minPriceInput.value;
    }

    updatePriceLabels();
});

maxPriceInput?.addEventListener("input", () => {
    if (
        Number(maxPriceInput.value) <
        Number(minPriceInput.value)
    ) {
        minPriceInput.value = maxPriceInput.value;
    }

    updatePriceLabels();
});

updatePriceLabels();

/* FASILITAS TERPILIH */

function getSelectedFacilities() {
    if (!facilityList) return [];

    return [
        ...facilityList.querySelectorAll(
            "input[type='checkbox']:checked"
        )
    ].map(input => normalizeText(input.value));
}

/* PROSES FILTER */

function applyFilters() {
    const keyword = normalizeText(locationInput?.value || "");

    const minPrice = Number(minPriceInput?.value ?? 0);
    const maxPrice = Number(
        maxPriceInput?.value ?? Number.MAX_SAFE_INTEGER
    );

    const maxDistance = maxDistanceSelect?.value || "all";
    const selectedFacilities = getSelectedFacilities();

    filteredKos = allKos.filter(kos => {
        const name = normalizeText(kos.nama_kos);
        const address = normalizeText(kos.alamat);

        const matchesKeyword =
            !keyword ||
            name.includes(keyword) ||
            address.includes(keyword) ||
            destinationCoordinates !== null;

        const price = getKosPrice(kos);

        const matchesPrice =
            price >= minPrice &&
            price <= maxPrice;

        const matchesFacilities = selectedFacilities.every(
            selected =>
                (kos.facilities || []).some(facility =>
                    normalizeText(facility).includes(selected)
                )
        );

        // PERBAIKAN UTAMA:
        // Filter jarak hanya berlaku jika lokasi tujuan sudah diisi.
        // Tanpa lokasi tujuan, kos tidak boleh otomatis disembunyikan.
        let matchesDistance = true;

        if (maxDistance !== "all" && destinationCoordinates) {
            matchesDistance =
                Number.isFinite(kos.distanceMeters) &&
                kos.distanceMeters <= Number(maxDistance) * 1000;
        }

        const matchesFavorite =
            !showingFavoritesOnly ||
            favoriteIds.includes(String(kos.id));

        return (
            matchesKeyword &&
            matchesPrice &&
            matchesFacilities &&
            matchesDistance &&
            matchesFavorite
        );
    });

    const sort = sortResults?.value || "default";

    if (sort === "price-asc") {
        filteredKos.sort(
            (a, b) => getKosPrice(a) - getKosPrice(b)
        );
    }

    if (sort === "price-desc") {
        filteredKos.sort(
            (a, b) => getKosPrice(b) - getKosPrice(a)
        );
    }

    if (sort === "distance") {
        filteredKos.sort((a, b) => {
            const distanceA = Number.isFinite(a.distanceMeters)
                ? a.distanceMeters
                : Infinity;

            const distanceB = Number.isFinite(b.distanceMeters)
                ? b.distanceMeters
                : Infinity;

            return distanceA - distanceB;
        });
    }

    currentPage = 1;
    renderCurrentPage();
}

/* SUBMIT FILTER */

form?.addEventListener("submit", async event => {
    event.preventDefault();

    const query = locationInput?.value.trim() || "";

    if (query) {
        await applyDestinationSearch();
    } else {
        destinationCoordinates = null;
        destinationName = "";
        applyFilters();
    }

    if (window.innerWidth <= 760) {
        filterSidebar?.classList.remove("mobile-open");
    }
});

/* RESET FILTER */

resetFilterButton?.addEventListener("click", () => {
    if (locationInput) locationInput.value = "";

    if (minPriceInput) minPriceInput.value = 500000;
    if (maxPriceInput) maxPriceInput.value = 1000000;

    if (maxDistanceSelect) {
        maxDistanceSelect.value = "all";
    }

    facilityList?.querySelectorAll("input[type='checkbox']")
        .forEach(input => {
            input.checked = false;
        });

    if (sortResults) sortResults.value = "default";

    showingFavoritesOnly = false;

    navFavoriteButton?.classList.remove(
        "favorite-filter-active"
    );

    navFavoriteButton?.setAttribute(
        "aria-pressed",
        "false"
    );

    destinationCoordinates = null;
    destinationName = "";

    if (locationHelp) {
        locationHelp.textContent =
            "Masukkan kampus, kantor, atau lokasi tujuan.";
    }

    locationSuggestions?.classList.remove("show");

    hideStatus();
    updatePriceLabels();
    applyFilters();

    showToast("Filter berhasil direset.");
});

/* SORTING */

sortResults?.addEventListener("change", applyFilters);

/* PAGINATION */

function getCurrentPageData() {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;

    return filteredKos.slice(
        start,
        start + ITEMS_PER_PAGE
    );
}

function renderPagination() {
    const totalPages = Math.ceil(
        filteredKos.length / ITEMS_PER_PAGE
    );

    if (totalPages <= 1) {
        if (pagination) pagination.hidden = true;
        return;
    }

    if (!pagination || !paginationNumbers) return;

    pagination.hidden = false;

    if (previousPageButton) {
        previousPageButton.disabled = currentPage === 1;
    }

    if (nextPageButton) {
        nextPageButton.disabled = currentPage === totalPages;
    }

    paginationNumbers.innerHTML = "";

    for (let page = 1; page <= totalPages; page++) {
        const button = document.createElement("button");

        button.type = "button";
        button.textContent = page;

        if (page === currentPage) {
            button.classList.add("active");
        }

        button.addEventListener("click", () => {
            currentPage = page;
            renderCurrentPage();

            document.querySelector(".results-header")
                ?.scrollIntoView({
                    behavior: "smooth",
                    block: "start"
                });
        });

        paginationNumbers.appendChild(button);
    }
}

previousPageButton?.addEventListener("click", () => {
    if (currentPage > 1) {
        currentPage--;
        renderCurrentPage();
    }
});

nextPageButton?.addEventListener("click", () => {
    const totalPages = Math.ceil(
        filteredKos.length / ITEMS_PER_PAGE
    );

    if (currentPage < totalPages) {
        currentPage++;
        renderCurrentPage();
    }
});


/* =====================================================
   SISTEM ULASAN
===================================================== */

async function loadReviewData() {
    const {
        data: { user },
        error: authError
    } = await supabase.auth.getUser();

    if (authError) {
        console.warn("Gagal memeriksa pengguna:", authError.message);
    }

    currentUserId = user?.id || null;

    const { data, error } = await supabase
        .from("kos_reviews")
        .select("id, kos_id, user_id, rating, komentar, created_at, updated_at")
        .order("created_at", { ascending: false });

    if (error) {
        console.error("Gagal mengambil ulasan:", error.message);
        reviewSummary = {};
        return;
    }

    reviewSummary = {};

    (data || []).forEach(review => {
        const kosId = String(review.kos_id);

        if (!reviewSummary[kosId]) {
            reviewSummary[kosId] = {
                total: 0,
                sum: 0,
                average: 0,
                reviews: []
            };
        }

        const summary = reviewSummary[kosId];

        summary.total++;
        summary.sum += Number(review.rating);
        summary.reviews.push(review);
    });

    Object.values(reviewSummary).forEach(summary => {
        summary.average = summary.sum / summary.total;
    });
}

function getReviewSummary(kosId) {
    return reviewSummary[String(kosId)] || {
        total: 0,
        sum: 0,
        average: 0,
        reviews: []
    };
}

function renderRating(kosId) {
    const summary = getReviewSummary(kosId);

    if (!summary.total) {
        return `
            <div class="kos-rating no-rating">
                Belum ada ulasan
            </div>
        `;
    }

    return `
        <div class="kos-rating">
            <span class="star">★</span>
            ${summary.average.toFixed(1)}
            <span class="review-count">
                (${summary.total} ulasan)
            </span>
        </div>
    `;
}

function formatReviewDate(date) {
    return new Date(date).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric"
    });
}


/* RENDER HASIL PENCARIAN */

function renderCurrentPage() {
    if (!resultsList) return;

    const pageData = getCurrentPageData();
    const total = filteredKos.length;

    if (resultsDescription) {
        resultsDescription.textContent =
            `${total} kos ditemukan`;
    }

    if (destinationName && resultsDescription) {
        resultsDescription.textContent +=
            ` berdasarkan lokasi ${destinationName}`;
    }

    if (showingFavoritesOnly && resultsDescription) {
        resultsDescription.textContent =
            `${total} kos dalam daftar favorit`;
    }

    if (!total) {
        resultsList.innerHTML = `
            <div class="search-empty">
                <div class="search-empty-icon">
                    <svg viewBox="0 0 24 24">
                        <circle cx="10.8" cy="10.8" r="6.8"/>
                        <path d="m16 16 5 5"/>
                    </svg>
                </div>

                <h3>Belum Menemukan Kos yang Cocok</h3>

                <p>
                    Coba ubah lokasi, rentang harga, jarak,
                    atau fasilitas yang kamu pilih.
                </p>
            </div>
        `;

        if (pagination) pagination.hidden = true;
        return;
    }

    resultsList.innerHTML = pageData.map(kos => {
        const imageHTML = kos.photoUrl
            ? `
                <div class="kos-card-image">
                    <img
                        src="${escapeHTML(kos.photoUrl)}"
                        alt="${escapeHTML(kos.nama_kos)}"
                        loading="lazy"
                    >
                </div>
            `
            : `
                <div class="kos-card-image no-image">
                    <span>⌂</span>
                </div>
            `;

        const distanceHTML =
            Number.isFinite(kos.distanceMeters)
                ? `
                    <div class="kos-distance">
                        <svg viewBox="0 0 24 24">
                            <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/>
                            <circle cx="12" cy="10" r="2.5"/>
                        </svg>

                        ${formatDistance(kos.distanceMeters)}
                        dari ${escapeHTML(destinationName)}
                    </div>
                `
                : `
                    <div class="kos-distance not-calculated">
                        ${kos.alamat
                            ? escapeHTML(kos.alamat)
                            : "Lokasi belum tersedia"}
                    </div>
                `;

        const facilitiesHTML = kos.facilities.length
            ? kos.facilities.slice(0, 6).map(facility => `
                <span class="facility-chip">
                    ${escapeHTML(facility)}
                </span>
            `).join("")
            : `
                <span class="facility-chip">
                    Informasi fasilitas belum tersedia
                </span>
            `;

        const isFavorite = favoriteIds.includes(
            String(kos.id)
        );

        return `
            <article class="kos-card">

                ${imageHTML}

                <div class="kos-card-info">
                    <h3>
                        ${escapeHTML(kos.nama_kos || "Tanpa Nama")}
                    </h3>

                    ${distanceHTML}

                    <div class="kos-facilities">
                        ${facilitiesHTML}
                    </div>
                </div>

                <div class="kos-card-side">

                    <div class="kos-price">
                        ${formatRupiah(getKosPrice(kos))}
                        <small>/bulan</small>
                    </div>

                    ${renderRating(kos.id)}

                    <div class="kos-card-actions">

                        <button
                            type="button"
                            class="favorite-card-btn ${isFavorite ? "active" : ""}"
                            data-favorite-id="${escapeHTML(kos.id)}"
                            aria-label="${isFavorite ? "Hapus dari favorit" : "Tambah ke favorit"}"
                            aria-pressed="${isFavorite}"
                            title="Favorit"
                        >
                            <svg viewBox="0 0 24 24">
                                <path d="M20.8 8.7c0 4.2-8.8 10-8.8 10s-8.8-5.8-8.8-10A4.7 4.7 0 0 1 12 6.4a4.7 4.7 0 0 1 8.8 2.3Z"/>
                            </svg>
                        </button>

                        <button
                            type="button"
                            class="detail-button"
                            data-detail-id="${escapeHTML(kos.id)}"
                        >
                            Lihat Detail
                        </button>

                    </div>
                </div>

            </article>
        `;
    }).join("");

    renderPagination();
}

/* EVENT FAVORIT DAN DETAIL */

resultsList?.addEventListener("click", event => {
    const favoriteButton = event.target.closest(
        "[data-favorite-id]"
    );

    if (favoriteButton) {
        toggleFavorite(
            favoriteButton.dataset.favoriteId
        );

        return;
    }

    const detailButton = event.target.closest(
        "[data-detail-id]"
    );

    if (detailButton) {
        const kos = allKos.find(
            item =>
                String(item.id) ===
                String(detailButton.dataset.detailId)
        );

        if (kos) {
            openKosDetail(kos);
        }
    }
});

/* DETAIL KOS */

function openKosDetail(kos) {
    if (!detailOverlay || !detailContent) return;

    currentReviewKosId = kos.id;

    const summary = getReviewSummary(kos.id);
    const userReview = summary.reviews.find(
        review => review.user_id === currentUserId
    );

    const imageHTML = kos.photoUrl
        ? `
            <img
                class="detail-main-image"
                src="${escapeHTML(kos.photoUrl)}"
                alt="${escapeHTML(kos.nama_kos)}"
            >
        `
        : `
            <div class="detail-main-image detail-no-image">⌂</div>
        `;

    const coordinates = getKosCoordinates(kos);
    const mapURL = coordinates
        ? `https://www.google.com/maps/search/?api=1&query=${coordinates.latitude},${coordinates.longitude}`
        : "";

    const distanceText = Number.isFinite(kos.distanceMeters)
        ? formatDistance(kos.distanceMeters)
        : "Belum dihitung";

    const facilityHTML = kos.facilities.length
        ? kos.facilities.map(facility => `
            <span class="facility-chip">${escapeHTML(facility)}</span>
        `).join("")
        : `<span class="facility-chip">Belum ada informasi fasilitas</span>`;

    const reviewsHTML = summary.reviews.length
        ? summary.reviews.map(review => `
            <article class="review-item">
                <div class="review-item-header">
                    <strong>${review.user_id === currentUserId ? "Ulasan Anda" : "Pengguna KosFinder"}</strong>
                    <span class="review-date">${formatReviewDate(review.created_at)}</span>
                </div>
                <div class="review-stars">
                    ${"★".repeat(Number(review.rating))}${"☆".repeat(5 - Number(review.rating))}
                </div>
                <p class="review-comment">${escapeHTML(review.komentar)}</p>
            </article>
        `).join("")
        : `<p class="no-reviews">Belum ada ulasan untuk kos ini.</p>`;

    const reviewFormHTML = currentUserId
        ? `
            <form id="kosReviewForm" class="kos-review-form">
                <h4>${userReview ? "Ubah Ulasan Anda" : "Tulis Ulasan"}</h4>
                <label for="reviewRating">Penilaian</label>
                <select id="reviewRating" name="rating" required>
                    <option value="">Pilih rating</option>
                    ${[5,4,3,2,1].map(value => `
                        <option value="${value}" ${Number(userReview?.rating) === value ? "selected" : ""}>
                            ${value} - ${value === 5 ? "Sangat baik" : value === 4 ? "Baik" : value === 3 ? "Cukup" : value === 2 ? "Kurang" : "Buruk"}
                        </option>
                    `).join("")}
                </select>
                <label for="reviewComment">Komentar</label>
                <textarea id="reviewComment" name="komentar" minlength="3" maxlength="1000" required placeholder="Bagikan pengalaman atau penilaian Anda...">${escapeHTML(userReview?.komentar || "")}</textarea>
                <div class="review-form-footer">
                    <small>Maksimal 1.000 karakter</small>
                    <button type="submit" class="submit-review-btn">
                        ${userReview ? "Perbarui Ulasan" : "Kirim Ulasan"}
                    </button>
                </div>
                <p id="reviewFormMessage" class="review-form-message" aria-live="polite"></p>
            </form>
        `
        : `
            <p class="review-login-notice">
                Silakan masuk ke akun Anda untuk memberikan ulasan.
            </p>
        `;

    detailContent.innerHTML = `
        ${imageHTML}
        <h2 class="detail-title" id="detailKosName">${escapeHTML(kos.nama_kos || "Tanpa Nama")}</h2>
        <p class="detail-price">${formatRupiah(getKosPrice(kos))} / bulan</p>

        <div class="detail-meta">
            <div class="detail-meta-item">
                <small>Jarak dari tujuan</small>
                <strong>${escapeHTML(distanceText)}</strong>
            </div>
            <div class="detail-meta-item">
                <small>Luas kamar</small>
                <strong>${kos.luas_kamar ? escapeHTML(kos.luas_kamar) + " m²" : "Belum tersedia"}</strong>
            </div>
            <div class="detail-meta-item">
                <small>Alamat</small>
                <strong>${escapeHTML(kos.alamat || "-")}</strong>
            </div>
            <div class="detail-meta-item">
                <small>Status</small>
                <strong>Dipublikasikan</strong>
            </div>
        </div>

        <div class="detail-description">
            <h4>Deskripsi Kos</h4>
            <p>${escapeHTML(kos.deskripsi || "Belum ada deskripsi kos.")}</p>
        </div>

        <div class="detail-facilities">
            <h4>Fasilitas Kos</h4>
            <div class="detail-facility-list">${facilityHTML}</div>
        </div>

        ${mapURL ? `
            <a href="${mapURL}" target="_blank" rel="noopener noreferrer" class="detail-map-link">
                Lihat Lokasi di Google Maps
            </a>
        ` : ""}

        <section class="kos-reviews-section">
            <h3>Ulasan Pengguna</h3>
            <div class="review-summary">
                <strong class="review-average">${summary.total ? summary.average.toFixed(1) : "—"}</strong>
                <div>
                    <div class="review-stars">${summary.total ? "★".repeat(Math.round(summary.average)) + "☆".repeat(5 - Math.round(summary.average)) : "☆☆☆☆☆"}</div>
                    <span>${summary.total} ulasan</span>
                </div>
            </div>
            ${reviewFormHTML}
            <div class="review-list">${reviewsHTML}</div>
        </section>
    `;

    detailOverlay.hidden = false;
    document.body.style.overflow = "hidden";
}


detailContent?.addEventListener("submit", async event => {
    if (event.target.id !== "kosReviewForm") return;

    event.preventDefault();

    const message = $("reviewFormMessage");
    const submitButton = event.target.querySelector(
        'button[type="submit"]'
    );

    const rating = Number($("reviewRating")?.value);
    const komentar = $("reviewComment")?.value.trim();

    if (!currentUserId) {
        if (message) message.textContent = "Silakan masuk terlebih dahulu.";
        return;
    }

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        if (message) message.textContent = "Pilih rating 1 sampai 5.";
        return;
    }

    if (!komentar || komentar.length < 3 || komentar.length > 1000) {
        if (message) message.textContent = "Komentar harus terdiri dari 3–1.000 karakter.";
        return;
    }

    if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = "Mengirim...";
    }

    const { error } = await supabase
        .from("kos_reviews")
        .upsert({
            kos_id: currentReviewKosId,
            user_id: currentUserId,
            rating,
            komentar,
            updated_at: new Date().toISOString()
        }, {
            onConflict: "kos_id,user_id"
        });

    if (error) {
        console.error("Gagal menyimpan ulasan:", error);
        if (message) message.textContent = "Ulasan gagal disimpan: " + error.message;
        if (submitButton) {
            submitButton.disabled = false;
            submitButton.textContent = "Coba Lagi";
        }
        return;
    }

    await loadReviewData();

    const selectedKos = allKos.find(
        item => String(item.id) === String(currentReviewKosId)
    );

    if (selectedKos) openKosDetail(selectedKos);
    renderCurrentPage();
    showToast("Ulasan berhasil disimpan.");
});

function closeKosDetail() {
    if (!detailOverlay) return;

    detailOverlay.hidden = true;
    document.body.style.overflow = "";
}

closeDetailButton?.addEventListener(
    "click",
    closeKosDetail
);

detailOverlay?.addEventListener("click", event => {
    if (event.target === detailOverlay) {
        closeKosDetail();
    }
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        closeKosDetail();
    }
});

/* MENU NAVIGASI DAN FILTER MOBILE */

// Navbar utama dikelola oleh global.js.
// search.js hanya mengatur panel filter pencarian.

mobileFilterButton?.addEventListener("click", () => {
    if (!filterSidebar) return;

    filterSidebar.classList.toggle("mobile-open");

    mobileFilterButton.textContent =
        filterSidebar.classList.contains("mobile-open")
            ? "Tutup Filter"
            : "Filter";

    mobileFilterButton.setAttribute(
        "aria-expanded",
        String(
            filterSidebar.classList.contains("mobile-open")
        )
    );
});


supabase.auth.onAuthStateChange(() => {
    setTimeout(async () => {
        await loadReviewData();
        renderCurrentPage();

        const activeKos = allKos.find(
            item => String(item.id) === String(currentReviewKosId)
        );

        if (activeKos && detailOverlay && !detailOverlay.hidden) {
            openKosDetail(activeKos);
        }
    }, 0);
});

/* INISIALISASI */

async function initializeSearchPage() {
    await loadKosData();
    await loadReviewData();

    const params = new URLSearchParams(
        window.location.search
    );

    const query = params.get("q");

    if (query) {
        if (locationInput) {
            locationInput.value = query;
        }

        await applyDestinationSearch();
    } else {
        applyFilters();
    }
}

initializeSearchPage();