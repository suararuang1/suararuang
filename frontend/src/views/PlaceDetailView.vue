<script setup>
import { computed, onMounted, ref } from "vue";
import { RouterLink, useRoute } from "vue-router";
import { apiFetch } from "../services/api.js";
import { useAuthStore } from "../stores/auth.js";
import BaseButton from "../components/BaseButton.vue";
import NoiseBadge from "../components/NoiseBadge.vue";
import PlaceMap from "../components/PlaceMap.vue";
import EmptyState from "../components/EmptyState.vue";

const route = useRoute();
const authStore = useAuthStore();

const place = ref(null);
const allFacilities = ref([]);
const loading = ref(true);
const errorMessage = ref("");

// Claim form state
const showClaimForm = ref(false);
const claimForm = ref({ businessRole: "", proofNote: "", proofUrl: "" });
const claimLoading = ref(false);
const claimSuccess = ref("");
const claimError = ref("");

// Owner edit state
const showOwnerEdit = ref(false);
const editForm = ref({ description: "", operatingHours: "", facilityIds: [], photoUrlsText: "" });
const editLoading = ref(false);
const editSuccess = ref("");
const editError = ref("");

const PRICE_LABELS = {
  free: "Gratis",
  budget: "Terjangkau",
  moderate: "Menengah",
  expensive: "Premium"
};

const LEVEL_NAMES = {
  1: "Very Quiet",
  2: "Quiet",
  3: "Moderate",
  4: "Lively",
  5: "Noisy"
};

const canManagePlace = computed(() => {
  if (!authStore.user || !place.value) return false;
  if (authStore.user.role === "admin") return true;
  return authStore.user.role === "place_owner" && place.value.owner?.id === authStore.user.id;
});

function syncEditForm() {
  if (!place.value) return;
  editForm.value = {
    description: place.value.description || "",
    operatingHours: place.value.operatingHours || "",
    facilityIds: (place.value.facilities || []).map((f) => f.id),
    photoUrlsText: (place.value.photos || []).map((p) => p.photoUrl).join("\n")
  };
}

async function loadPlace() {
  loading.value = true;
  errorMessage.value = "";
  try {
    const [placeRes, facRes] = await Promise.all([
      apiFetch(`/places/${route.params.id}`),
      apiFetch("/facilities")
    ]);
    place.value = placeRes.data;
    allFacilities.value = facRes.data || [];
    syncEditForm();
  } catch (err) {
    errorMessage.value = err.message;
  } finally {
    loading.value = false;
  }
}

async function submitClaim() {
  claimLoading.value = true;
  claimSuccess.value = "";
  claimError.value = "";
  try {
    await apiFetch("/place-claims", {
      method: "POST",
      body: JSON.stringify({
        placeId: place.value.id,
        businessRole: claimForm.value.businessRole,
        proofNote: claimForm.value.proofNote,
        proofUrl: claimForm.value.proofUrl
      })
    });
    claimSuccess.value = "Klaim kepemilikan berhasil dikirim dan sedang menunggu verifikasi admin.";
    claimForm.value = { businessRole: "", proofNote: "", proofUrl: "" };
    showClaimForm.value = false;
  } catch (err) {
    claimError.value = err.message;
  } finally {
    claimLoading.value = false;
  }
}

async function saveOwnerChanges() {
  editLoading.value = true;
  editSuccess.value = "";
  editError.value = "";
  try {
    const photoUrls = editForm.value.photoUrlsText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    await apiFetch(`/places/${place.value.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        description: editForm.value.description,
        operatingHours: editForm.value.operatingHours,
        facilityIds: editForm.value.facilityIds,
        photoUrls
      })
    });
    editSuccess.value = "Informasi tempat berhasil diperbarui.";
    showOwnerEdit.value = false;
    await loadPlace();
  } catch (err) {
    editError.value = err.message;
  } finally {
    editLoading.value = false;
  }
}

onMounted(loadPlace);
</script>

<template>
  <section class="detail-page container">
    <div class="breadcrumb">
      <RouterLink to="/explore">← Kembali ke Jelajahi Ruang</RouterLink>
    </div>

    <p v-if="loading" class="status-text">Memuat detail tempat...</p>
    <div v-else-if="errorMessage" class="alert alert-error">{{ errorMessage }}</div>

    <template v-else-if="place">
      <!-- Top Header -->
      <header class="detail-header">
        <div>
          <div class="chips-row">
            <span class="category-pill">{{ place.category.name }}</span>
            <span class="price-pill">{{ PRICE_LABELS[place.priceRange] || place.priceRange }}</span>
            <span v-if="place.owner" class="verified-owner">
              Pemilik Terverifikasi: {{ place.owner.name }}
            </span>
          </div>
          <h1>{{ place.name }}</h1>
          <p class="address-line">
            {{ place.address }} · {{ place.district ? `${place.district}, ` : "" }}{{ place.city }}
          </p>
        </div>

        <div class="header-actions">
          <NoiseBadge :rating="place.avgNoiseRating" :count="place.ratingCount" />
          <BaseButton v-if="canManagePlace" variant="primary" @click="showOwnerEdit = !showOwnerEdit">
            {{ showOwnerEdit ? "Tutup Editor" : "Kelola Informasi Tempat" }}
          </BaseButton>
        </div>
      </header>

      <div v-if="claimSuccess" class="alert alert-success">{{ claimSuccess }}</div>
      <div v-if="editSuccess" class="alert alert-success">{{ editSuccess }}</div>

      <!-- Place Owner Management Panel -->
      <section v-if="canManagePlace && showOwnerEdit" class="panel owner-panel">
        <h2>Kelola Informasi Tempat</h2>
        <p class="panel-note">
          Anda dapat memperbarui deskripsi, jam operasional, fasilitas, dan foto. Rating kebisingan komunitas tetap dikelola oleh komunitas dan tidak dapat diubah oleh pemilik.
        </p>

        <div v-if="editError" class="alert alert-error">{{ editError }}</div>

        <form @submit.prevent="saveOwnerChanges">
          <div class="form-group">
            <label for="edit-desc" class="form-label">Deskripsi</label>
            <textarea id="edit-desc" v-model="editForm.description" rows="3" class="form-input"></textarea>
          </div>

          <div class="form-group">
            <label for="edit-hours" class="form-label">Jam Operasional</label>
            <input id="edit-hours" v-model="editForm.operatingHours" type="text" class="form-input" placeholder="08:00 - 22:00" />
          </div>

          <div class="form-group">
            <span class="form-label">Fasilitas</span>
            <div class="checkbox-grid">
              <label v-for="fac in allFacilities" :key="fac.id" class="check-item">
                <input v-model="editForm.facilityIds" type="checkbox" :value="fac.id" />
                <span>{{ fac.name }}</span>
              </label>
            </div>
          </div>

          <div class="form-group">
            <label for="edit-photos" class="form-label">URL Foto (1 URL per baris, maks 6)</label>
            <textarea
              id="edit-photos"
              v-model="editForm.photoUrlsText"
              rows="3"
              class="form-input"
              placeholder="https://example.com/foto1.jpg"
            ></textarea>
          </div>

          <BaseButton type="submit" variant="primary" :disabled="editLoading">
            {{ editLoading ? "Menyimpan..." : "Simpan Perubahan" }}
          </BaseButton>
        </form>
      </section>

      <!-- Photos Gallery (if any) -->
      <section v-if="place.photos.length > 0" class="photo-grid">
        <div v-for="ph in place.photos" :key="ph.id" class="photo-item">
          <img :src="ph.photoUrl" :alt="ph.caption || place.name" />
        </div>
      </section>

      <!-- Two-Column Detail Content -->
      <div class="detail-grid">
        <div class="main-col">
          <section class="panel">
            <h2>Tentang Tempat Ini</h2>
            <p class="desc-text">{{ place.description || "Belum ada deskripsi tambahan." }}</p>

            <div class="info-pairs">
              <div>
                <span class="pair-label">Jam Operasional</span>
                <strong class="tabular">{{ place.operatingHours || "Belum tercatat" }}</strong>
              </div>
              <div>
                <span class="pair-label">Kisaran Harga</span>
                <strong>{{ PRICE_LABELS[place.priceRange] || place.priceRange }}</strong>
              </div>
            </div>

            <h3>Fasilitas Tersedia</h3>
            <div v-if="place.facilities.length > 0" class="facility-list">
              <span v-for="fac in place.facilities" :key="fac.id" class="facility-chip">
                {{ fac.name }}
              </span>
            </div>
            <p v-else class="muted-text">Belum ada fasilitas tercatat.</p>
          </section>

          <!-- Noise Statistics -->
          <section class="panel">
            <h2>Statistik Tingkat Kebisingan (1–5)</h2>
            <p class="panel-note">
              Berdasarkan {{ place.ratingCount }} kontribusi pengunjung.
              <template v-if="place.avgNoiseRating !== null">
                Rata-rata saat ini: <strong class="tabular">{{ place.avgNoiseRating }} / 5</strong>.
              </template>
            </p>

            <div v-if="place.ratingCount > 0" class="dist-list">
              <div v-for="lvl in [1, 2, 3, 4, 5]" :key="lvl" class="dist-row">
                <span class="dist-label">{{ lvl }} · {{ LEVEL_NAMES[lvl] }}</span>
                <div class="dist-bar-bg">
                  <div
                    class="dist-bar-fill"
                    :style="{ width: `${Math.round((place.ratingDistribution[lvl] / place.ratingCount) * 100)}%` }"
                  ></div>
                </div>
                <span class="dist-count tabular">{{ place.ratingDistribution[lvl] }}</span>
              </div>
            </div>
            <EmptyState
              v-else
              title="Belum ada penilaian kebisingan"
              description="Formulir penilaian kebisingan komunitas (skala 1–5) akan diaktifkan pada Phase 6."
            />
          </section>

          <!-- Reviews Section -->
          <section class="panel">
            <h2>Ulasan &amp; Komentar Komunitas</h2>
            <EmptyState
              v-if="place.reviews.length === 0"
              title="Belum ada ulasan"
              description="Ulasan komunitas dan tanggapan pemilik tempat akan hadir di Phase 6."
            />
          </section>
        </div>

        <!-- Sidebar: Map & Claim Ownership -->
        <aside class="side-col">
          <section class="panel">
            <h2>Lokasi pada Peta</h2>
            <PlaceMap
              v-if="place.latitude !== null && place.longitude !== null"
              :latitude="place.latitude"
              :longitude="place.longitude"
              :label="place.name"
              height="260px"
            />
            <p v-else class="muted-text">Koordinat peta belum tersedia untuk tempat ini.</p>

            <p class="coord-text tabular" v-if="place.latitude !== null && place.longitude !== null">
              Koordinat: {{ place.latitude }}, {{ place.longitude }}
            </p>
          </section>

          <!-- Claim This Place -->
          <section v-if="!place.owner" class="panel claim-panel">
            <h2>Pemilik atau Pengelola?</h2>
            <p class="panel-note">
              Ajukan klaim kepemilikan untuk mengelola deskripsi, foto, fasilitas, dan jam operasional tempat ini setelah diverifikasi admin.
            </p>

            <template v-if="authStore.isAuthenticated">
              <BaseButton v-if="!showClaimForm" variant="secondary" block @click="showClaimForm = true">
                Claim This Place
              </BaseButton>

              <form v-else class="claim-form" @submit.prevent="submitClaim">
                <div v-if="claimError" class="alert alert-error">{{ claimError }}</div>

                <div class="form-group">
                  <label for="claim-role" class="form-label">Peran / Jabatan</label>
                  <input
                    id="claim-role"
                    v-model="claimForm.businessRole"
                    type="text"
                    class="form-input"
                    placeholder="Contoh: Pemilik / Manajer Operasional"
                    required
                  />
                </div>

                <div class="form-group">
                  <label for="claim-proof" class="form-label">Keterangan Bukti Kepemilikan</label>
                  <textarea
                    id="claim-proof"
                    v-model="claimForm.proofNote"
                    rows="3"
                    class="form-input"
                    placeholder="Jelaskan bukti kepemilikan (akun Instagram resmi, email bisnis, surat usaha, dll.)"
                    required
                  ></textarea>
                </div>

                <div class="form-group">
                  <label for="claim-url" class="form-label">Tautan Bukti (opsional)</label>
                  <input
                    id="claim-url"
                    v-model="claimForm.proofUrl"
                    type="url"
                    class="form-input"
                    placeholder="https://instagram.com/..."
                  />
                </div>

                <div class="claim-actions">
                  <BaseButton type="submit" variant="primary" :disabled="claimLoading">
                    {{ claimLoading ? "Mengirim..." : "Kirim Klaim" }}
                  </BaseButton>
                  <BaseButton variant="ghost" @click="showClaimForm = false">Batal</BaseButton>
                </div>
              </form>
            </template>

            <template v-else>
              <RouterLink :to="`/login?redirect=${route.fullPath}`">
                <BaseButton variant="secondary" block>Masuk untuk Mengklaim</BaseButton>
              </RouterLink>
            </template>
          </section>
        </aside>
      </div>
    </template>
  </section>
</template>

<style scoped>
.detail-page {
  padding: 32px 24px 56px;
}

.breadcrumb {
  margin-bottom: 18px;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--color-text-muted);
}

.breadcrumb a:hover {
  color: var(--color-accent);
}

.detail-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
  padding-bottom: 24px;
  border-bottom: 1px solid var(--color-border);
  margin-bottom: 28px;
}

.chips-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 10px;
}

.category-pill,
.price-pill,
.verified-owner {
  padding: 4px 11px;
  border-radius: var(--radius-pill);
  font-size: 12px;
  font-weight: 700;
}

.category-pill {
  background: var(--color-primary-soft);
  color: var(--color-primary);
}

.price-pill {
  background: var(--color-surface-muted);
  color: var(--color-text-muted);
}

.verified-owner {
  background: var(--color-success-bg);
  color: var(--color-success);
  border: 1px solid var(--color-success-border);
}

h1 {
  margin: 0 0 6px;
  font-size: clamp(28px, 3.6vw, 40px);
}

.address-line {
  margin: 0;
  font-size: 15px;
  color: var(--color-text-muted);
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.photo-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 14px;
  margin-bottom: 24px;
}

.photo-item {
  height: 180px;
  border-radius: var(--radius-md);
  overflow: hidden;
  border: 1px solid var(--color-border);
}

.photo-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.detail-grid {
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
  gap: 24px;
  align-items: start;
}

.main-col,
.side-col {
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-width: 0;
}

.panel {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: 24px;
}

.owner-panel {
  margin-bottom: 24px;
  border-color: var(--color-primary);
  background: var(--color-surface-paper);
}

.panel h2 {
  margin: 0 0 12px;
  font-size: 22px;
}

.panel h3 {
  margin: 20px 0 10px;
  font-size: 16px;
}

.panel-note {
  margin: 0 0 16px;
  font-size: 14px;
  color: var(--color-text-muted);
}

.desc-text {
  margin: 0 0 18px;
  font-size: 15px;
  color: var(--color-text);
}

.info-pairs {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  padding: 14px 16px;
  background: var(--color-surface-paper);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
}

.pair-label {
  display: block;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--color-text-subtle);
}

.facility-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.facility-chip {
  padding: 6px 12px;
  border-radius: var(--radius-pill);
  background: var(--color-surface-paper);
  border: 1px solid var(--color-border);
  font-size: 13px;
  font-weight: 500;
}

.checkbox-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.check-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
}

.dist-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.dist-row {
  display: grid;
  grid-template-columns: 110px 1fr 32px;
  align-items: center;
  gap: 10px;
  font-size: 13px;
}

.dist-bar-bg {
  height: 8px;
  border-radius: 99px;
  background: var(--color-surface-muted);
  overflow: hidden;
}

.dist-bar-fill {
  height: 100%;
  background: var(--color-primary);
}

.coord-text {
  margin: 10px 0 0;
  font-size: 12.5px;
  color: var(--color-text-subtle);
}

.muted-text {
  margin: 0;
  font-size: 14px;
  color: var(--color-text-muted);
}

.claim-actions {
  display: flex;
  gap: 10px;
}

@media (max-width: 860px) {
  .detail-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 640px) {
  .detail-page {
    padding: 24px 16px 44px;
  }

  .panel {
    padding: 18px;
  }

  .info-pairs,
  .checkbox-grid {
    grid-template-columns: 1fr;
  }
}
</style>
