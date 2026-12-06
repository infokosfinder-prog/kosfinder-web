
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const SUPABASE_URL = "https://qfxsiuaagrrwniulnylk.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_6NWCSvT06U96RozngaIdQQ_cLt4qDBI";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const STORAGE_BUCKET = "kos-images";

const formTambahKos = document.getElementById("formTambahKos");

const inputNama = document.getElementById("namaKos");
const inputHarga = document.getElementById("hargaKos");
const inputLuas = document.getElementById("luasKamar");
const inputAlamat = document.getElementById("alamatKos");
const inputDeskripsi = document.getElementById("deskripsiKos");

const inputLatitude = document.getElementById("latitudeKos");
const inputLongitude = document.getElementById("longitudeKos");
const locationMapElement = document.getElementById("locationMap");

const inputFoto = document.getElementById("fotoKos");
const previewFoto = document.getElementById("previewFoto");
const uploadArea = document.getElementById("uploadArea");

const inputStatus = document.getElementById("statusKos");
const tombolSimpan = document.getElementById("btnSimpanKos");

const editKosId = new URLSearchParams(window.location.search).get("edit");

let selectedPhotos = [];
let existingPhotos = [];
let removedPhotos = [];

let locationMap = null;
let locationMarker = null;
let mapUpdateTimer = null;
let isSaving = false;


// NOTIFIKASI

function showMessage(message, type = "info") {
    const oldMessage = document.querySelector(".kos-alert");
    if (oldMessage) oldMessage.remove();

    const alertBox = document.createElement("div");
    alertBox.className = `kos-alert ${type}`;
    alertBox.textContent = message;

    document.body.appendChild(alertBox);

    setTimeout(() => alertBox.classList.add("show"), 10);

    setTimeout(() => {
        alertBox.classList.remove("show");
        setTimeout(() => alertBox.remove(), 300);
    }, 4000);
}

const alertStyle = document.createElement("style");

alertStyle.textContent = `
    .kos-alert {
        position: fixed;
        top: 25px;
        right: 25px;
        z-index: 9999;
        max-width: 380px;
        padding: 15px 22px;
        border-radius: 12px;
        background: #fff;
        color: #291344;
        font-family: Poppins, sans-serif;
        font-size: 13px;
        font-weight: 600;
        box-shadow: 0 8px 25px rgba(40,15,65,.15);
        opacity: 0;
        transform: translateY(-10px);
        transition: all .3s ease;
    }

    .kos-alert.show {
        opacity: 1;
        transform: translateY(0);
    }

    .kos-alert.success { border-left: 5px solid #159b69; }
    .kos-alert.error { border-left: 5px solid #e05252; }
    .kos-alert.info { border-left: 5px solid #7136b5; }

    .button-submit:disabled {
        opacity: .65;
        cursor: not-allowed;
    }
`;

document.head.appendChild(alertStyle);


// CEK ADMIN

async function checkAdminAccess() {
    const {
        data: { user },
        error: authError
    } = await supabase.auth.getUser();

    if (authError || !user) {
        showMessage("Silakan login sebagai Admin.", "error");

        setTimeout(() => {
            window.location.href = "login.html";
        }, 1500);

        return null;
    }

    const { data: profile, error } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

    if (error || !profile || profile.role !== "admin") {
        showMessage("Akses ditolak. Halaman ini hanya untuk Admin.", "error");

        setTimeout(() => {
            window.location.href = "index.html";
        }, 1800);

        return null;
    }

    // Tampilkan identitas akun Admin yang sedang login.
    const metadata = user.user_metadata || {};
    const email = user.email || "Email tidak tersedia";
    const name = metadata.full_name || metadata.name || email.split("@")[0];
    const initial = name.charAt(0).toUpperCase() || "A";

    document.getElementById("adminName").textContent = name;
    document.getElementById("adminAvatar").textContent = initial;
    document.getElementById("profileName").textContent = name;
    document.getElementById("profileEmail").textContent = email;
    document.getElementById("profileAvatar").textContent = initial;

    return user;
}


// PROFIL ADMIN DAN LOGOUT

const profileToggle = document.getElementById("profileToggle");
const profileModal = document.getElementById("profileModal");
const profileOverlay = document.getElementById("profileOverlay");
const profileClose = document.getElementById("profileClose");
const logoutButton = document.getElementById("logoutButton");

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
    logoutButton.textContent = "Memproses...";

    const { error } = await supabase.auth.signOut();

    if (error) {
        alert("Gagal logout: " + error.message);
        logoutButton.disabled = false;
        logoutButton.innerHTML = "<span>↪</span> Logout";
        return;
    }

    window.location.href = "login.html";
});


// PETA KOORDINAT MANUAL

function getValidCoordinates() {
    const latText = inputLatitude.value.trim();
    const lngText = inputLongitude.value.trim();

    if (!latText || !lngText) return null;

    const lat = Number(latText);
    const lng = Number(lngText);

    if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        lat < -90 || lat > 90 ||
        lng < -180 || lng > 180
    ) {
        return null;
    }

    return [lat, lng];
}

function updateMapFromCoordinates() {
    if (!locationMap) return;

    const coordinates = getValidCoordinates();

    if (!coordinates) {
        if (locationMarker) {
            locationMap.removeLayer(locationMarker);
            locationMarker = null;
        }
        return;
    }

    const [lat, lng] = coordinates;

    if (locationMarker) {
        locationMarker.setLatLng(coordinates);
    } else {
        locationMarker = L.marker(coordinates, {
            draggable: false,
            autoPan: false
        }).addTo(locationMap);
    }

    locationMarker.bindPopup(`
        <strong>Lokasi Kos</strong><br>
        Latitude: ${lat}<br>
        Longitude: ${lng}
    `);

    locationMap.setView(coordinates, 17, { animate: true });
}

function scheduleMapUpdate() {
    clearTimeout(mapUpdateTimer);

    mapUpdateTimer = setTimeout(
        updateMapFromCoordinates,
        350
    );
}

function initializeLocationMap() {
    if (!locationMapElement) return;

    if (typeof L === "undefined") {
        showMessage("Peta gagal dimuat. Periksa koneksi internet.", "error");
        return;
    }

    locationMap = L.map("locationMap", {
        scrollWheelZoom: false,
        dragging: false,
        doubleClickZoom: false,
        touchZoom: false,
        boxZoom: false,
        keyboard: false,
        zoomControl: true
    }).setView([0.55, 123.06], 12);

    L.tileLayer(
        "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
            maxZoom: 19,
            attribution: '&copy; OpenStreetMap'
        }
    ).addTo(locationMap);

    inputLatitude.addEventListener("input", scheduleMapUpdate);
    inputLongitude.addEventListener("input", scheduleMapUpdate);

    inputLatitude.addEventListener("change", updateMapFromCoordinates);
    inputLongitude.addEventListener("change", updateMapFromCoordinates);

    updateMapFromCoordinates();

    setTimeout(() => locationMap.invalidateSize(), 300);
}


// FOTO

function validatePhotos(files) {
    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
    const maxFileSize = 5 * 1024 * 1024;

    const remaining = existingPhotos.length -
        removedPhotos.length +
        selectedPhotos.length;

    if (remaining + files.length > 10) {
        showMessage("Maksimal 10 foto untuk satu kos.", "error");
        return false;
    }

    for (const file of files) {
        if (!allowedTypes.includes(file.type)) {
            showMessage("Format foto harus JPG, PNG, atau WEBP.", "error");
            return false;
        }

        if (file.size > maxFileSize) {
            showMessage(`Ukuran foto ${file.name} melebihi 5 MB.`, "error");
            return false;
        }
    }

    return true;
}

function updateFileInput() {
    const dataTransfer = new DataTransfer();

    selectedPhotos.forEach(file => dataTransfer.items.add(file));
    inputFoto.files = dataTransfer.files;
}

function renderNewPhotoPreview() {
    selectedPhotos.forEach((file, index) => {
        const reader = new FileReader();

        reader.onload = event => {
            const item = document.createElement("div");
            item.className = "photo-preview-item";

            const image = document.createElement("img");
            image.src = event.target.result;
            image.alt = `Foto baru ${index + 1}`;

            item.appendChild(image);

            const removeButton = document.createElement("button");
            removeButton.type = "button";
            removeButton.textContent = "×";
            removeButton.setAttribute("aria-label", "Hapus foto");

            removeButton.addEventListener("click", () => {
                selectedPhotos.splice(index, 1);
                renderAllPhotoPreviews();
                updateFileInput();
            });

            item.appendChild(removeButton);
            previewFoto.appendChild(item);
        };

        reader.readAsDataURL(file);
    });
}

function renderExistingPhotoPreview() {
    existingPhotos.forEach(photo => {
        if (removedPhotos.includes(photo.id)) return;

        const publicUrl = supabase.storage
            .from(STORAGE_BUCKET)
            .getPublicUrl(photo.storage_path).data.publicUrl;

        const item = document.createElement("div");
        item.className = "photo-preview-item";

        const image = document.createElement("img");
        image.src = publicUrl;
        image.alt = "Foto kos tersimpan";

        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.textContent = "×";
        removeButton.setAttribute("aria-label", "Hapus foto");

        removeButton.addEventListener("click", () => {
            removedPhotos.push(photo.id);
            renderAllPhotoPreviews();
        });

        item.append(image, removeButton);
        previewFoto.appendChild(item);
    });
}

function renderAllPhotoPreviews() {
    previewFoto.innerHTML = "";
    renderExistingPhotoPreview();
    renderNewPhotoPreview();
}

function addSelectedFiles(files) {
    const newFiles = Array.from(files || []);

    if (!newFiles.length) return;
    if (!validatePhotos(newFiles)) return;

    selectedPhotos = [...selectedPhotos, ...newFiles];

    updateFileInput();
    renderAllPhotoPreviews();
}

inputFoto.addEventListener("change", function() {
    addSelectedFiles(this.files);
});

uploadArea.addEventListener("dragover", event => {
    event.preventDefault();
    uploadArea.classList.add("dragover");
});

uploadArea.addEventListener("dragleave", () => {
    uploadArea.classList.remove("dragover");
});

uploadArea.addEventListener("drop", event => {
    event.preventDefault();
    uploadArea.classList.remove("dragover");
    addSelectedFiles(event.dataTransfer.files);
});


// FASILITAS

async function saveFacilities(kosId) {
    const selectedNames = Array.from(
        document.querySelectorAll('input[name="fasilitas"]:checked')
    ).map(input => input.value);

    // Ambil relasi lama lalu hapus agar tidak terjadi duplikasi.
    const { error: deleteError } = await supabase
        .from("kos_facilities")
        .delete()
        .eq("kos_id", kosId);

    if (deleteError) throw deleteError;

    if (!selectedNames.length) return;

    const facilityRows = selectedNames.map(name => ({
        nama_fasilitas: name
    }));

    const { error: upsertError } = await supabase
        .from("facilities")
        .upsert(facilityRows, {
            onConflict: "nama_fasilitas"
        });

    if (upsertError) throw upsertError;

    const { data: facilities, error: selectError } = await supabase
        .from("facilities")
        .select("id, nama_fasilitas")
        .in("nama_fasilitas", selectedNames);

    if (selectError) throw selectError;

    const relations = (facilities || []).map(facility => ({
        kos_id: kosId,
        facility_id: facility.id
    }));

    if (relations.length) {
        const { error } = await supabase
            .from("kos_facilities")
            .insert(relations);

        if (error) throw error;
    }
}


// UPLOAD FOTO BARU

async function uploadKosPhotos(kosId) {
    if (!selectedPhotos.length) return;

    const imageRows = [];

    for (let index = 0; index < selectedPhotos.length; index++) {
        const file = selectedPhotos[index];

        const extension = file.name.split(".").pop().toLowerCase();
        const uniqueName = `${crypto.randomUUID()}.${extension}`;
        const storagePath = `${kosId}/${uniqueName}`;

        const { error: uploadError } = await supabase.storage
            .from(STORAGE_BUCKET)
            .upload(storagePath, file, {
                cacheControl: "3600",
                upsert: false,
                contentType: file.type
            });

        if (uploadError) throw uploadError;

        imageRows.push({
            kos_id: kosId,
            storage_path: storagePath,
            is_primary: existingPhotos.length === 0 &&
                index === 0
        });
    }

    const { error: imageError } = await supabase
        .from("kos_images")
        .insert(imageRows);

    if (imageError) throw imageError;
}


// HAPUS FOTO YANG DIPILIH

async function deleteRemovedPhotos() {
    const photos = existingPhotos.filter(photo =>
        removedPhotos.includes(photo.id)
    );

    if (!photos.length) return;

    const paths = photos.map(photo => photo.storage_path);

    const { error: storageError } = await supabase.storage
        .from(STORAGE_BUCKET)
        .remove(paths);

    if (storageError) throw storageError;

    const { error: dbError } = await supabase
        .from("kos_images")
        .delete()
        .in("id", photos.map(photo => photo.id));

    if (dbError) throw dbError;
}


// DATA FORM

function getKosFormData(userId) {
    const latitudeText = inputLatitude.value.trim();
    const longitudeText = inputLongitude.value.trim();

    const latitude = latitudeText === "" ? null : Number(latitudeText);
    const longitude = longitudeText === "" ? null : Number(longitudeText);

    if ((latitude === null) !== (longitude === null)) {
        throw new Error("Latitude dan longitude harus diisi bersama-sama.");
    }

    if (
        latitude !== null &&
        (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)
    ) {
        throw new Error("Nilai latitude tidak valid.");
    }

    if (
        longitude !== null &&
        (!Number.isFinite(longitude) || longitude < -180 || longitude > 180)
    ) {
        throw new Error("Nilai longitude tidak valid.");
    }

    const harga = Number(inputHarga.value);

    if (!Number.isFinite(harga) || harga < 0) {
        throw new Error("Harga kos tidak valid.");
    }

    const luas = inputLuas.value.trim() === ""
        ? null
        : Number(inputLuas.value);

    if (luas !== null && (!Number.isFinite(luas) || luas < 0)) {
        throw new Error("Luas kamar tidak valid.");
    }

    return {
        nama_kos: inputNama.value.trim(),
        harga,
        alamat: inputAlamat.value.trim(),
        deskripsi: inputDeskripsi.value.trim() || null,
        luas_kamar: luas,
        latitude,
        longitude,
        status: inputStatus.value,
        created_by: userId
    };
}


// LOAD DATA LAMA UNTUK EDIT

async function loadKosForEdit() {
    const { data: kos, error } = await supabase
        .from("kos")
        .select("*")
        .eq("id", editKosId)
        .single();

    if (error) throw error;

    inputNama.value = kos.nama_kos || "";
    inputHarga.value = kos.harga ?? "";
    inputLuas.value = kos.luas_kamar ?? "";
    inputAlamat.value = kos.alamat || "";
    inputDeskripsi.value = kos.deskripsi || "";
    inputLatitude.value = kos.latitude ?? "";
    inputLongitude.value = kos.longitude ?? "";
    inputStatus.value = kos.status || "draft";

    const { data: relations, error: relationError } = await supabase
        .from("kos_facilities")
        .select("facility_id")
        .eq("kos_id", editKosId);

    if (relationError) throw relationError;

    const ids = (relations || []).map(item => item.facility_id);

    if (ids.length) {
        const { data: facilities, error: facilityError } = await supabase
            .from("facilities")
            .select("id, nama_fasilitas")
            .in("id", ids);

        if (facilityError) throw facilityError;

        const names = (facilities || []).map(item => item.nama_fasilitas);

        document.querySelectorAll('input[name="fasilitas"]').forEach(input => {
            input.checked = names.includes(input.value);
        });
    }

    const { data: images, error: imageError } = await supabase
        .from("kos_images")
        .select("id, storage_path, is_primary")
        .eq("kos_id", editKosId)
        .order("is_primary", { ascending: false });

    if (imageError) throw imageError;

    existingPhotos = images || [];
    renderAllPhotoPreviews();

    const title = document.querySelector(".page-content h1");

    if (title) {
        title.innerHTML = 'Edit Data <span>Kos</span>';
    }

    tombolSimpan.textContent = "Simpan Perubahan";

    updateMapFromCoordinates();
}


// SIMPAN DATA

async function saveKos(user) {
    const kosData = getKosFormData(user.id);

    if (!kosData.nama_kos) {
        throw new Error("Nama kos wajib diisi.");
    }

    if (!kosData.alamat) {
        throw new Error("Alamat kos wajib diisi.");
    }

    if (
        kosData.status === "published" &&
        (kosData.latitude === null || kosData.longitude === null)
    ) {
        throw new Error("Latitude dan longitude wajib diisi untuk publikasi.");
    }

    let kosId = editKosId;

    if (editKosId) {
        // UPDATE data yang sudah ada.
        const { error } = await supabase
            .from("kos")
            .update(kosData)
            .eq("id", editKosId);

        if (error) throw error;

    } else {
        // INSERT hanya untuk data baru.
        const { data: kos, error } = await supabase
            .from("kos")
            .insert([kosData])
            .select("id")
            .single();

        if (error) throw error;

        kosId = kos.id;
    }

    await saveFacilities(kosId);
    await deleteRemovedPhotos();
    await uploadKosPhotos(kosId);

    return kosId;
}


// SUBMIT FORM

formTambahKos.addEventListener("submit", async event => {
    event.preventDefault();

    if (!formTambahKos.reportValidity()) return;
    if (isSaving) return;

    isSaving = true;
    tombolSimpan.disabled = true;
    tombolSimpan.textContent = editKosId
        ? "Menyimpan Perubahan..."
        : "Menyimpan Data...";

    try {
        const user = await checkAdminAccess();
        if (!user) return;

        const kosId = await saveKos(user);

        showMessage(
            editKosId
                ? "Data kos berhasil diperbarui!"
                : `Data kos berhasil disimpan! ID: ${kosId}`,
            "success"
        );

        setTimeout(() => {
            window.location.href = "data-kos.html";
        }, 1500);

    } catch (error) {
        console.error("Kesalahan penyimpanan:", error);

        showMessage(
            error.message || "Terjadi kesalahan saat menyimpan data.",
            "error"
        );

    } finally {
        isSaving = false;
        tombolSimpan.disabled = false;
        tombolSimpan.textContent = editKosId
            ? "Simpan Perubahan"
            : "Simpan Data Kos";
    }
});


// RESET FORM

formTambahKos.addEventListener("reset", () => {
    selectedPhotos = [];
    existingPhotos = [];
    removedPhotos = [];

    previewFoto.innerHTML = "";

    clearTimeout(mapUpdateTimer);

    setTimeout(() => {
        updateFileInput();

        if (locationMarker && locationMap) {
            locationMap.removeLayer(locationMarker);
            locationMarker = null;
        }

        if (locationMap) {
            locationMap.setView([0.55, 123.06], 12);
        }
    }, 0);
});


// INISIALISASI

async function initializePage() {
    const user = await checkAdminAccess();

    if (!user) {
        formTambahKos
            .querySelectorAll("input, textarea, select, button")
            .forEach(element => element.disabled = true);

        return;
    }

    initializeLocationMap();

    if (editKosId) {
        try {
            await loadKosForEdit();
        } catch (error) {
            console.error(error);
            showMessage(
                "Gagal mengambil data kos: " + error.message,
                "error"
            );
        }
    }

    console.log("Halaman Tambah/Edit Kos siap digunakan.");
}

initializePage();
