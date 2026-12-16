<script setup>
import { onMounted, ref } from "vue";
import { RouterLink } from "vue-router";
import { apiFetch } from "../services/api.js";
import BaseButton from "../components/BaseButton.vue";
import PlaceMap from "../components/PlaceMap.vue";

const categories = ref([]);
const facilities = ref([]);
const mySubmissions = ref([]);

const form = ref({
  name: "",
  categoryId: "",
  description: "",
  address: "",
  city: "Padang",
  district: "",
  latitude: null,
  longitude: null,
  operatingHours: "",
  priceRange: "moderate",
  facilityIds: [],
  photoUrlsText: "",
  additionalInfo: ""
});

const duplicates = ref([]);
const confirmNotDuplicate = ref(false);
const submitting = ref(false);
const successMessage = ref("");
const errorMessage = ref("");

async function loadInitialData() {
  try {
    const [catRes, facRes, mineRes] = await Promise.all([
      apiFetch("/categories"),
      apiFetch("/facilities"),
      apiFetch("/place-submissions/mine")
    ]);
    categories.value = catRes.data || [];
    facilities.value = facRes.data || [];
    mySubmissions.value = mineRes.data || [];
  } catch (err) {
    errorMessage.value = err.message;
  }
}

function onNameOrAddressChange() {
  duplicates.value = [];
  confirmNotDuplicate.value = false;
}

async function handleSubmit() {
  errorMessage.value = "";
  successMessage.value = "";
  submitting.value = true;

  try {
    const photoUrls = form.value.photoUrlsText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    await apiFetch("/place-submissions", {
      method: "POST",
      body: JSON.stringify({
        name: form.value.name,
        categoryId: Number(form.value.categoryId),
        description: form.value.description,
        address: form.value.address,
        city: form.value.city,
        district: form.value.district,
        latitude: form.value.latitude,
        longitude: form.value.longitude,
        operatingHours: form.value.operatingHours,
        priceRange: form.value.priceRange,
        facilityIds: form.value.facilityIds,
        photoUrls,
        additionalInfo: form.value.additionalInfo,
        confirmNotDuplicate: confirmNotDuplicate.value
      })
    });

    successMessage.value = "Pengajuan tempat berhasil dikirim! Admin akan memverifikasi sebelum tampil di katalog publik.";
    duplicates.value = [];
    confirmNotDuplicate.value = false;
    form.value = {
      name: "",
      categoryId: "",
      description: "",
      address: "",
      city: "Padang",
      district: "",
      latitude: null,
      longitude: null,
      operatingHours: "",
      priceRange: "moderate",
      facilityIds: [],
      photoUrlsText: "",
      additionalInfo: ""
    };

    const mineRes = await apiFetch("/place-submissions/mine");
    mySubmissions.value = mineRes.data || [];
  } catch (err) {
    if (err.code === "DUPLICATE_DETECTED" && Array.isArray(err.data?.duplicates)) {
      duplicates.value = err.data.duplicates;
    } else {
      errorMessage.value = err.message;
    }
  } finally {
    submitting.value = false;
  }
}

onMounted(loadInitialData);
</script>

<template>
  <section class="submit-page container">
    <div class="page-head">
      <span class="kicker">Kontribusi Direktori</span>
      <h1>Ajukan Tempat Baru</h1>
      <p>
        Tambahkan tempat yang nyaman untuk belajar, bekerja, atau membaca. Pengajuan akan diperiksa dari kemungkinan duplikasi sebelum ditinjau oleh admin.
      </p>
    </div>

    <div class="submit-layout">
      <form class="form-card" @submit.prevent="handleSubmit">
        <div v-if="successMessage" class="alert alert-success">{{ successMessage }}</div>
        <div v-if="errorMessage" class="alert alert-error">{{ errorMessage }}</div>

        <!-- Duplicate Place Detection Warning -->
        <div v-if="duplicates.length > 0" class="duplicate-box">
          <h3>Kemungkinan Tempat Sudah Terdaftar</h3>
          <p>Kami menemukan tempat berikut yang mirip dengan pengajuan Anda. Mohon periksa terlebih dahulu:</p>

          <ul>
            <li v-for="dup in duplicates" :key="`${dup.source}-${dup.id}`">
              <div>
                <strong>{{ dup.name }}</strong> — {{ dup.address }}, {{ dup.city }}
                <span class="dup-reasons">({{ dup.reasons.join(" · ") }})</span>
              </div>
              <RouterLink v-if="dup.source === 'place'" :to="`/places/${dup.id}`" class="dup-link">
                Periksa tempat →
              </RouterLink>
              <span v-else class="dup-pending">Sedang menunggu review admin</span>
            </li>
          </ul>

          <label class="confirm-dup">
            <input v-model="confirmNotDuplicate" type="checkbox" />
            <span>Saya sudah memeriksa daftar di atas dan memastikan ini tempat yang berbeda.</span>
          </label>
        </div>

        <h2>1. Informasi Dasar</h2>
        <div class="grid-2">
          <div class="form-group">
            <label for="sub-name" class="form-label">Nama Tempat *</label>
            <input
              id="sub-name"
              v-model="form.name"
              type="text"
              class="form-input"
              placeholder="Contoh: Kedai Hening"
              required
              @input="onNameOrAddressChange"
            />
          </div>

          <div class="form-group">
            <label for="sub-cat" class="form-label">Kategori *</label>
            <select id="sub-cat" v-model="form.categoryId" class="form-input" required>
              <option value="" disabled>Pilih kategori</option>
              <option v-for="cat in categories" :key="cat.id" :value="cat.id">
                {{ cat.name }}
              </option>
            </select>
          </div>
        </div>

        <div class="form-group">
          <label for="sub-desc" class="form-label">Deskripsi Suasana</label>
          <textarea
            id="sub-desc"
            v-model="form.description"
            rows="3"
            class="form-input"
            placeholder="Jelaskan karakter tempat, area duduk, dan kenyamanannya..."
          ></textarea>
        </div>

        <div class="form-group">
          <label for="sub-photos" class="form-label">URL Foto Tempat (opsional, 1 URL per baris)</label>
          <textarea
            id="sub-photos"
            v-model="form.photoUrlsText"
            rows="2"
            class="form-input"
            placeholder="https://example.com/foto-tempat.jpg"
          ></textarea>
        </div>

        <h2>2. Lokasi &amp; Titik Peta</h2>
        <div class="form-group">
          <label for="sub-address" class="form-label">Alamat Lengkap *</label>
          <input
            id="sub-address"
            v-model="form.address"
            type="text"
            class="form-input"
            placeholder="Jl. Sudirman No. 12"
            required
            @input="onNameOrAddressChange"
          />
        </div>

        <div class="grid-2">
          <div class="form-group">
            <label for="sub-city" class="form-label">Kota *</label>
            <input id="sub-city" v-model="form.city" type="text" class="form-input" required />
          </div>

          <div class="form-group">
            <label for="sub-district" class="form-label">Wilayah / Kecamatan</label>
            <input id="sub-district" v-model="form.district" type="text" class="form-input" placeholder="Contoh: Padang Barat" />
          </div>
        </div>

        <div class="form-group">
          <PlaceMap
            :latitude="form.latitude"
            :longitude="form.longitude"
            interactive
            height="240px"
            @update:latitude="form.latitude = $event; onNameOrAddressChange()"
            @update:longitude="form.longitude = $event; onNameOrAddressChange()"
          />
        </div>

        <div class="grid-2">
          <div class="form-group">
            <label for="sub-lat" class="form-label">Latitude (opsional)</label>
            <input id="sub-lat" v-model.number="form.latitude" type="number" step="0.000001" class="form-input" placeholder="-0.947083" />
          </div>
          <div class="form-group">
            <label for="sub-lng" class="form-label">Longitude (opsional)</label>
            <input id="sub-lng" v-model.number="form.longitude" type="number" step="0.000001" class="form-input" placeholder="100.354278" />
          </div>
        </div>

        <h2>3. Fasilitas &amp; Informasi Tambahan</h2>
        <div class="form-group">
          <span class="form-label">Fasilitas Tersedia</span>
          <div class="facility-checks">
            <label v-for="fac in facilities" :key="fac.id" class="check-box">
              <input v-model="form.facilityIds" type="checkbox" :value="fac.id" />
              <span>{{ fac.name }}</span>
            </label>
          </div>
        </div>

        <div class="grid-2">
          <div class="form-group">
            <label for="sub-hours" class="form-label">Jam Operasional</label>
            <input id="sub-hours" v-model="form.operatingHours" type="text" class="form-input" placeholder="08:00 - 22:00" />
          </div>

          <div class="form-group">
            <label for="sub-price" class="form-label">Kisaran Harga</label>
            <select id="sub-price" v-model="form.priceRange" class="form-input">
              <option value="free">Gratis</option>
              <option value="budget">Terjangkau</option>
              <option value="moderate">Menengah</option>
              <option value="expensive">Premium</option>
            </select>
          </div>
        </div>

        <div class="form-group">
          <label for="sub-extra" class="form-label">Catatan Tambahan</label>
          <input id="sub-extra" v-model="form.additionalInfo" type="text" class="form-input" placeholder="Informasi parkir, area smoking/non-smoking, dll." />
        </div>

        <BaseButton type="submit" variant="accent" :disabled="submitting || (duplicates.length > 0 && !confirmNotDuplicate)">
          {{ submitting ? "Mengirim Pengajuan..." : "Kirim Pengajuan Tempat" }}
        </BaseButton>
      </form>

      <!-- My Submissions History -->
      <aside class="history-card">
        <h2>Riwayat Pengajuan Saya</h2>
        <p v-if="mySubmissions.length === 0" class="muted-text">
          Anda belum pernah mengajukan tempat baru.
        </p>
        <div v-else class="history-list">
          <div v-for="sub in mySubmissions" :key="sub.id" class="history-item">
            <div class="history-top">
              <strong>{{ sub.name }}</strong>
              <span class="status-badge" :class="`st-${sub.status}`">{{ sub.status }}</span>
            </div>
            <p class="history-meta">{{ sub.categoryName }} · {{ sub.city }}</p>
            <p v-if="sub.reviewNote" class="review-note">Catatan admin: {{ sub.reviewNote }}</p>
            <RouterLink v-if="sub.approvedPlaceId" :to="`/places/${sub.approvedPlaceId}`" class="dup-link">
              Lihat halaman tempat →
            </RouterLink>
          </div>
        </div>
      </aside>
    </div>
  </section>
</template>

<style scoped>
.submit-page {
  padding: 48px 24px 64px;
}

.page-head {
  margin-bottom: 28px;
}

h1 {
  margin: 10px 0 8px;
  font-size: 34px;
}

.page-head p {
  margin: 0;
  max-width: 640px;
  color: var(--color-text-muted);
}

.submit-layout {
  display: grid;
  grid-template-columns: minmax(0, 8fr) minmax(0, 4fr);
  gap: 24px;
  align-items: start;
}

.form-card,
.history-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: 28px;
}

.form-card h2,
.history-card h2 {
  margin: 24px 0 14px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--color-border);
  font-size: 20px;
}

.form-card h2:first-of-type,
.history-card h2:first-of-type {
  margin-top: 0;
}

.grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.facility-checks {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.check-box {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-surface-paper);
  font-size: 13.5px;
  cursor: pointer;
}

.duplicate-box {
  padding: 18px;
  border-radius: var(--radius-sm);
  background: #fffbeb;
  border: 1px solid #fcd34d;
  margin-bottom: 22px;
}

.duplicate-box h3 {
  margin: 0 0 6px;
  font-size: 17px;
  color: #92400e;
}

.duplicate-box p {
  margin: 0 0 10px;
  font-size: 13.5px;
  color: #78350f;
}

.duplicate-box ul {
  margin: 0 0 12px;
  padding-left: 18px;
  font-size: 13.5px;
}

.duplicate-box li {
  margin-bottom: 8px;
}

.dup-reasons {
  color: #92400e;
  font-size: 12.5px;
}

.dup-link {
  display: inline-block;
  margin-top: 2px;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--color-primary);
}

.dup-pending {
  font-size: 12px;
  color: #92400e;
}

.confirm-dup {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 13px;
  font-weight: 600;
  color: #78350f;
  cursor: pointer;
}

.history-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.history-item {
  padding: 12px 14px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-surface-paper);
}

.history-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.history-meta,
.review-note {
  margin: 4px 0 0;
  font-size: 12.5px;
  color: var(--color-text-muted);
}

.status-badge {
  padding: 2px 8px;
  border-radius: var(--radius-pill);
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
}

.st-pending { background: #fef7e0; color: #8a5a10; }
.st-approved { background: #e5f1eb; color: #15593c; }
.st-rejected { background: #f9e6e5; color: #9e2823; }

.muted-text {
  font-size: 14px;
  color: var(--color-text-muted);
}

@media (max-width: 900px) {
  .submit-layout {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 640px) {
  .submit-page {
    padding: 28px 16px 44px;
  }

  .form-card,
  .history-card {
    padding: 18px;
  }

  .grid-2,
  .facility-checks {
    grid-template-columns: 1fr;
  }
}
</style>
