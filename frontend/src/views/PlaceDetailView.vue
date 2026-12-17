<script setup>
import { computed, onMounted, ref } from "vue";
import { RouterLink, useRoute } from "vue-router";
import { apiFetch, resolveAssetUrl } from "../services/api.js";
import { useAuthStore } from "../stores/auth.js";
import BaseButton from "../components/BaseButton.vue";
import NoiseBadge from "../components/NoiseBadge.vue";
import PlaceMap from "../components/PlaceMap.vue";
import PhotoUploader from "../components/PhotoUploader.vue";
import EmptyState from "../components/EmptyState.vue";

const route = useRoute();
const authStore = useAuthStore();

const place = ref(null);
const allFacilities = ref([]);
const loading = ref(true);
const errorMessage = ref("");

// Favorite toggle
const favLoading = ref(false);

// Noise rating form
const todayStr = new Date().toISOString().slice(0, 10);
const noiseForm = ref({
  rating: 2,
  visitDate: todayStr,
  visitTime: "10:00",
  activity: "belajar",
  comment: ""
});
const noiseSubmitting = ref(false);
const noiseSuccess = ref("");
const noiseError = ref("");

// Review form & owner reply
const reviewComment = ref("");
const reviewSubmitting = ref(false);
const reviewSuccess = ref("");
const reviewError = ref("");
const replyInputs = ref({});
const activeReplyId = ref(null);

// Report form (place or review)
const reportTarget = ref(null); // { targetType: 'place' | 'review', targetId, label }
const reportForm = ref({ reason: "", description: "" });
const reportSubmitting = ref(false);
const reportSuccess = ref("");
const reportError = ref("");

// Claim form state
const showClaimForm = ref(false);
const claimForm = ref({ businessRole: "", proofNote: "", proofUrl: "" });
const claimLoading = ref(false);
const claimSuccess = ref("");
const claimError = ref("");

// Owner edit state
const showOwnerEdit = ref(false);
const editForm = ref({ description: "", operatingHours: "", facilityIds: [], photoUrls: [] });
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

const ACTIVITIES = [
  { value: "belajar", label: "Belajar" },
  { value: "bekerja", label: "Bekerja" },
  { value: "membaca", label: "Membaca" },
  { value: "diskusi", label: "Berdiskusi" },
  { value: "bersantai", label: "Bersantai" },
  { value: "lainnya", label: "Lainnya" }
];

const isVerifiedOwnerOfThisPlace = computed(() => {
  if (!authStore.user || !place.value) return false;
  return authStore.user.role === "place_owner" && place.value.owner?.id === authStore.user.id;
});

const canManagePlace = computed(() => {
  if (!authStore.user || !place.value) return false;
  return authStore.user.role === "admin" || isVerifiedOwnerOfThisPlace.value;
});

function syncEditForm() {
  if (!place.value) return;
  editForm.value = {
    description: place.value.description || "",
    operatingHours: place.value.operatingHours || "",
    facilityIds: (place.value.facilities || []).map((f) => f.id),
    photoUrls: (place.value.photos || []).map((p) => p.photoUrl)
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

async function toggleFavorite() {
  if (!place.value) return;
  favLoading.value = true;
  try {
    if (place.value.isFavorited) {
      await apiFetch(`/favorites/${place.value.id}`, { method: "DELETE" });
      place.value.isFavorited = false;
    } else {
      await apiFetch(`/favorites/${place.value.id}`, { method: "POST" });
      place.value.isFavorited = true;
    }
  } finally {
    favLoading.value = false;
  }
}

async function submitNoiseRating() {
  noiseSubmitting.value = true;
  noiseSuccess.value = "";
  noiseError.value = "";
  try {
    await apiFetch("/noise-ratings", {
      method: "POST",
      body: JSON.stringify({
        placeId: place.value.id,
        rating: noiseForm.value.rating,
        visitDate: noiseForm.value.visitDate,
        visitTime: noiseForm.value.visitTime,
        activity: noiseForm.value.activity,
        comment: noiseForm.value.comment
      })
    });
    noiseSuccess.value = "Terima kasih! Penilaian kebisingan Anda telah ditambahkan ke statistik komunitas.";
    noiseForm.value.comment = "";
    await loadPlace();
  } catch (err) {
    noiseError.value = err.message;
  } finally {
    noiseSubmitting.value = false;
  }
}

async function submitReview() {
  reviewSubmitting.value = true;
  reviewSuccess.value = "";
  reviewError.value = "";
  try {
    await apiFetch("/reviews", {
      method: "POST",
      body: JSON.stringify({
        placeId: place.value.id,
        comment: reviewComment.value
      })
    });
    reviewSuccess.value = "Ulasan Anda berhasil dipublikasikan.";
    reviewComment.value = "";
    await loadPlace();
  } catch (err) {
    reviewError.value = err.message;
  } finally {
    reviewSubmitting.value = false;
  }
}

async function submitOwnerReply(reviewId) {
  const replyText = replyInputs.value[reviewId] || "";
  reviewError.value = "";
  try {
    await apiFetch(`/reviews/${reviewId}/reply`, {
      method: "PATCH",
      body: JSON.stringify({ reply: replyText })
    });
    activeReplyId.value = null;
    replyInputs.value[reviewId] = "";
    await loadPlace();
  } catch (err) {
    reviewError.value = err.message;
  }
}

function openReport(targetType, targetId, label) {
  reportTarget.value = { targetType, targetId, label };
  reportForm.value = { reason: "", description: "" };
  reportSuccess.value = "";
  reportError.value = "";
}

async function submitReport() {
  if (!reportTarget.value) return;
  reportSubmitting.value = true;
  reportError.value = "";
  try {
    await apiFetch("/reports", {
      method: "POST",
      body: JSON.stringify({
        targetType: reportTarget.value.targetType,
        targetId: reportTarget.value.targetId,
        reason: reportForm.value.reason,
        description: reportForm.value.description
      })
    });
    reportSuccess.value = "Laporan telah dikirim ke tim admin untuk ditinjau.";
    reportTarget.value = null;
  } catch (err) {
    reportError.value = err.message;
  } finally {
    reportSubmitting.value = false;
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
    await apiFetch(`/places/${place.value.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        description: editForm.value.description,
        operatingHours: editForm.value.operatingHours,
        facilityIds: editForm.value.facilityIds,
        photoUrls: editForm.value.photoUrls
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
            <span v-if="place.isPromoted" class="promoted-pill">★ Ruang Dipromosikan</span>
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

          <BaseButton
            v-if="authStore.isAuthenticated"
            :variant="place.isFavorited ? 'accent' : 'secondary'"
            :disabled="favLoading"
            @click="toggleFavorite"
          >
            {{ place.isFavorited ? "★ Tersimpan di Favorit" : "☆ Simpan ke Favorit" }}
          </BaseButton>

          <BaseButton
            v-if="authStore.isAuthenticated"
            variant="ghost"
            @click="openReport('place', place.id, `Informasi tempat: ${place.name}`)"
          >
            Laporkan Info
          </BaseButton>

          <BaseButton v-if="canManagePlace" variant="primary" @click="showOwnerEdit = !showOwnerEdit">
            {{ showOwnerEdit ? "Tutup Editor" : "Kelola Informasi" }}
          </BaseButton>

          <RouterLink v-if="canManagePlace" to="/owner">
            <BaseButton variant="accent">Promosikan Tempat</BaseButton>
          </RouterLink>
        </div>
      </header>

      <section v-if="place.isPromoted" class="promo-banner">
        <div class="promo-banner-badge">★ Penawaran Khusus Pengunjung</div>
        <p class="promo-banner-text">
          {{ place.promoText || "Tempat terverifikasi ini sedang menjadi sorotan utama di SuaraRuang." }}
        </p>
      </section>

      <div v-if="claimSuccess" class="alert alert-success">{{ claimSuccess }}</div>
      <div v-if="editSuccess" class="alert alert-success">{{ editSuccess }}</div>
      <div v-if="reportSuccess" class="alert alert-success">{{ reportSuccess }}</div>

      <!-- Inline Report Modal Box -->
      <section v-if="reportTarget" class="panel report-panel">
        <div class="report-head">
          <h2>Laporkan Konten</h2>
          <button type="button" class="close-btn" @click="reportTarget = null">Tutup ✕</button>
        </div>
        <p class="panel-note">Target: <strong>{{ reportTarget.label }}</strong></p>
        <div v-if="reportError" class="alert alert-error">{{ reportError }}</div>

        <form @submit.prevent="submitReport">
          <div class="form-group">
            <label for="rep-reason" class="form-label">Alasan Laporan *</label>
            <input
              id="rep-reason"
              v-model="reportForm.reason"
              type="text"
              class="form-input"
              placeholder="Contoh: Alamat tidak akurat / Ulasan mengandung spam"
              required
            />
          </div>
          <div class="form-group">
            <label for="rep-desc" class="form-label">Keterangan Tambahan</label>
            <textarea
              id="rep-desc"
              v-model="reportForm.description"
              rows="2"
              class="form-input"
              placeholder="Jelaskan detail masalah yang ditemukan..."
            ></textarea>
          </div>
          <BaseButton type="submit" variant="primary" :disabled="reportSubmitting">
            {{ reportSubmitting ? "Mengirim..." : "Kirim Laporan" }}
          </BaseButton>
        </form>
      </section>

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
            <PhotoUploader
              v-model="editForm.photoUrls"
              :max-files="6"
              label="Foto Tempat (unggah JPG, PNG, WebP)"
            />
          </div>

          <BaseButton type="submit" variant="primary" :disabled="editLoading">
            {{ editLoading ? "Menyimpan..." : "Simpan Perubahan" }}
          </BaseButton>
        </form>
      </section>

      <!-- Photos Gallery -->
      <section v-if="place.photos.length > 0" class="photo-grid">
        <div v-for="ph in place.photos" :key="ph.id" class="photo-item">
          <img :src="resolveAssetUrl(ph.photoUrl)" :alt="ph.caption || place.name" />
        </div>
      </section>

      <!-- Two-Column Detail Content -->
      <div class="detail-grid">
        <div class="main-col">
          <!-- Place Info & Facilities -->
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

          <!-- Noise Statistics & Visit-Time Breakdown -->
          <section class="panel">
            <h2>Statistik Tingkat Kebisingan (1–5)</h2>
            <p class="panel-note">
              Berdasarkan <strong class="tabular">{{ place.ratingCount }}</strong> penilaian komunitas.
              <template v-if="place.avgNoiseRating !== null">
                Rata-rata keseluruhan: <strong class="tabular">{{ place.avgNoiseRating }} / 5</strong>.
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
              description="Jadilah pengunjung pertama yang membagikan tingkat kebisingan tempat ini melalui formulir di bawah."
            />

            <h3>Berdasarkan Waktu Kunjungan</h3>
            <div class="slot-grid">
              <div v-for="slot in place.visitTimeBreakdown" :key="slot.slot" class="slot-card">
                <span class="slot-title">{{ slot.label }}</span>
                <span class="slot-range tabular">{{ slot.range }}</span>
                <div class="slot-result">
                  <NoiseBadge
                    v-if="slot.sufficient"
                    :rating="slot.avgRating"
                    :count="slot.count"
                  />
                  <span v-else class="slot-insufficient">
                    Data belum cukup ({{ slot.count }}/2)
                  </span>
                </div>
              </div>
            </div>
          </section>

          <!-- Submit Noise Rating (1-5) -->
          <section class="panel">
            <h2>Beri Penilaian Kebisingan (1–5)</h2>

            <div v-if="isVerifiedOwnerOfThisPlace" class="alert alert-error">
              Sebagai pemilik terverifikasi tempat ini, Anda tidak diperbolehkan memberikan rating kebisingan pada tempat milik sendiri agar penilaian tetap objektif.
            </div>

            <template v-else-if="authStore.isAuthenticated">
              <p class="panel-note">
                Nilai suasana kebisingan saat Anda berkunjung. Satu pengguna hanya dapat memberi 1 penilaian per tanggal &amp; jam kunjungan yang sama.
              </p>

              <div v-if="noiseSuccess" class="alert alert-success">{{ noiseSuccess }}</div>
              <div v-if="noiseError" class="alert alert-error">{{ noiseError }}</div>

              <form @submit.prevent="submitNoiseRating">
                <div class="form-group">
                  <span class="form-label">Pilih Tingkat Kebisingan *</span>
                  <div class="rating-picker">
                    <button
                      v-for="lvl in [1, 2, 3, 4, 5]"
                      :key="lvl"
                      type="button"
                      class="rating-opt"
                      :class="{ selected: noiseForm.rating === lvl }"
                      @click="noiseForm.rating = lvl"
                    >
                      <strong class="tabular">{{ lvl }}</strong>
                      <span>{{ LEVEL_NAMES[lvl] }}</span>
                    </button>
                  </div>
                </div>

                <div class="grid-3">
                  <div class="form-group">
                    <label for="nr-date" class="form-label">Tanggal Kunjungan *</label>
                    <input id="nr-date" v-model="noiseForm.visitDate" type="date" :max="todayStr" class="form-input" required />
                  </div>
                  <div class="form-group">
                    <label for="nr-time" class="form-label">Jam Kunjungan *</label>
                    <input id="nr-time" v-model="noiseForm.visitTime" type="time" class="form-input" required />
                  </div>
                  <div class="form-group">
                    <label for="nr-act" class="form-label">Aktivitas *</label>
                    <select id="nr-act" v-model="noiseForm.activity" class="form-input" required>
                      <option v-for="act in ACTIVITIES" :key="act.value" :value="act.value">
                        {{ act.label }}
                      </option>
                    </select>
                  </div>
                </div>

                <div class="form-group">
                  <label for="nr-comment" class="form-label">Catatan Singkat (opsional)</label>
                  <input
                    id="nr-comment"
                    v-model="noiseForm.comment"
                    type="text"
                    class="form-input"
                    placeholder="Contoh: Musik pelan, nyaman untuk fokus kerja"
                    maxlength="500"
                  />
                </div>

                <BaseButton type="submit" variant="accent" :disabled="noiseSubmitting">
                  {{ noiseSubmitting ? "Mengirim Penilaian..." : "Kirim Noise Rating" }}
                </BaseButton>
              </form>
            </template>

            <template v-else>
              <p class="panel-note">Masuk terlebih dahulu untuk membagikan pengalaman kebisingan Anda.</p>
              <RouterLink :to="`/login?redirect=${route.fullPath}`">
                <BaseButton variant="primary">Masuk untuk Menilai</BaseButton>
              </RouterLink>
            </template>

            <!-- Recent Noise Logs -->
            <div v-if="place.noiseRatings.length > 0" class="logs-wrap">
              <h3>Catatan Kebisingan Terbaru</h3>
              <div class="log-list">
                <div v-for="nr in place.noiseRatings" :key="nr.id" class="log-item">
                  <div class="log-top">
                    <NoiseBadge :rating="nr.rating" :count="1" />
                    <span class="log-meta tabular">
                      {{ nr.userName }} · {{ nr.visitDate }} {{ nr.visitTime }} · {{ nr.activity }}
                    </span>
                  </div>
                  <p v-if="nr.comment" class="log-comment">{{ nr.comment }}</p>
                </div>
              </div>
            </div>
          </section>

          <!-- Reviews & Owner Replies -->
          <section class="panel">
            <h2>Ulasan &amp; Komentar Komunitas</h2>

            <div v-if="reviewSuccess" class="alert alert-success">{{ reviewSuccess }}</div>
            <div v-if="reviewError" class="alert alert-error">{{ reviewError }}</div>

            <form v-if="authStore.isAuthenticated" class="review-form" @submit.prevent="submitReview">
              <div class="form-group">
                <label for="rev-comment" class="form-label">Tulis Ulasan Anda</label>
                <textarea
                  id="rev-comment"
                  v-model="reviewComment"
                  rows="3"
                  class="form-input"
                  placeholder="Bagikan pengalaman tentang suasana, kenyamanan meja, stopkontak, atau pelayanan..."
                  minlength="5"
                  required
                ></textarea>
              </div>
              <BaseButton type="submit" variant="primary" :disabled="reviewSubmitting">
                {{ reviewSubmitting ? "Mengirim..." : "Kirim Ulasan" }}
              </BaseButton>
            </form>
            <p v-else class="panel-note">
              <RouterLink :to="`/login?redirect=${route.fullPath}`" class="inline-link">Masuk</RouterLink> untuk menulis ulasan tempat ini.
            </p>

            <EmptyState
              v-if="place.reviews.length === 0"
              title="Belum ada ulasan"
              description="Jadilah yang pertama menulis ulasan tentang tempat ini."
            />

            <div v-else class="review-list">
              <article v-for="rv in place.reviews" :key="rv.id" class="review-item">
                <div class="review-head">
                  <strong>{{ rv.userName }}</strong>
                  <div class="review-actions-mini">
                    <button
                      v-if="authStore.isAuthenticated"
                      type="button"
                      class="mini-btn"
                      @click="openReport('review', rv.id, `Ulasan oleh ${rv.userName}`)"
                    >
                      Laporkan
                    </button>
                  </div>
                </div>
                <p class="review-body">{{ rv.comment }}</p>

                <!-- Owner Reply Box -->
                <div v-if="rv.ownerReply" class="owner-reply-box">
                  <span class="reply-label">Tanggapan Pemilik Tempat</span>
                  <p>{{ rv.ownerReply }}</p>
                </div>

                <!-- Reply Form for Verified Owner -->
                <div v-if="isVerifiedOwnerOfThisPlace && !rv.ownerReply" class="reply-trigger">
                  <button
                    v-if="activeReplyId !== rv.id"
                    type="button"
                    class="mini-btn primary"
                    @click="activeReplyId = rv.id"
                  >
                    Balas Ulasan Ini
                  </button>
                  <form v-else class="reply-form" @submit.prevent="submitOwnerReply(rv.id)">
                    <input
                      v-model="replyInputs[rv.id]"
                      type="text"
                      class="form-input"
                      placeholder="Tulis tanggapan resmi pemilik..."
                      minlength="3"
                      required
                    />
                    <BaseButton type="submit" variant="primary">Kirim</BaseButton>
                    <BaseButton variant="ghost" @click="activeReplyId = null">Batal</BaseButton>
                  </form>
                </div>
              </article>
            </div>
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
              Ajukan klaim kepemilikan untuk mengelola informasi tempat dan menanggapi ulasan setelah diverifikasi admin.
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

.breadcrumb a:hover,
.inline-link {
  color: var(--color-accent);
  font-weight: 600;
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
.verified-owner,
.promoted-pill {
  padding: 4px 11px;
  border-radius: var(--radius-pill);
  font-size: 12px;
  font-weight: 700;
}

.promoted-pill {
  background: var(--color-accent);
  color: #fbfaf7;
}

.promo-banner {
  margin: -8px 0 26px;
  padding: 16px 20px;
  border-radius: var(--radius-md);
  background: linear-gradient(135deg, #fdf3ee 0%, #faf6ef 100%);
  border: 1px solid rgba(200, 90, 50, 0.35);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.promo-banner-badge {
  font-size: 11.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--color-accent);
}

.promo-banner-text {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--color-text);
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
  gap: 10px;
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

.owner-panel,
.report-panel {
  margin-bottom: 24px;
  border-color: var(--color-primary);
  background: var(--color-surface-paper);
}

.report-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.close-btn {
  border: none;
  background: none;
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text-muted);
  cursor: pointer;
}

.panel h2 {
  margin: 0 0 12px;
  font-size: 22px;
}

.panel h3 {
  margin: 22px 0 12px;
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

.slot-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.slot-card {
  padding: 12px;
  border-radius: var(--radius-sm);
  background: var(--color-surface-paper);
  border: 1px solid var(--color-border);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.slot-title {
  font-size: 13.5px;
  font-weight: 700;
}

.slot-range {
  font-size: 12px;
  color: var(--color-text-subtle);
}

.slot-result {
  margin-top: 6px;
}

.slot-insufficient {
  font-size: 12px;
  color: var(--color-text-muted);
}

.rating-picker {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 8px;
}

.rating-opt {
  padding: 10px 6px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border-strong);
  background: var(--color-surface-paper);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  font-size: 11.5px;
  color: var(--color-text-muted);
}

.rating-opt strong {
  font-size: 16px;
  color: var(--color-text);
}

.rating-opt.selected {
  border-color: var(--color-accent);
  background: var(--color-accent-soft);
  color: var(--color-accent);
}

.grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.logs-wrap {
  margin-top: 24px;
  padding-top: 18px;
  border-top: 1px solid var(--color-border);
}

.log-list,
.review-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.log-item,
.review-item {
  padding: 14px 16px;
  border-radius: var(--radius-sm);
  background: var(--color-surface-paper);
  border: 1px solid var(--color-border);
}

.log-top,
.review-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.log-meta {
  font-size: 12px;
  color: var(--color-text-subtle);
}

.log-comment,
.review-body {
  margin: 8px 0 0;
  font-size: 14px;
}

.review-form {
  margin-bottom: 20px;
}

.mini-btn {
  border: none;
  background: none;
  padding: 0;
  font-size: 12px;
  font-weight: 600;
  color: var(--color-text-subtle);
  cursor: pointer;
}

.mini-btn:hover,
.mini-btn.primary {
  color: var(--color-primary);
}

.owner-reply-box {
  margin-top: 12px;
  padding: 10px 14px;
  border-left: 3px solid var(--color-primary);
  background: var(--color-surface);
  border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
}

.reply-label {
  display: block;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--color-primary);
}

.owner-reply-box p {
  margin: 4px 0 0;
  font-size: 13.5px;
}

.reply-trigger {
  margin-top: 10px;
}

.reply-form {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.reply-form .form-input {
  flex: 1;
  min-width: 180px;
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
  .checkbox-grid,
  .slot-grid,
  .grid-3 {
    grid-template-columns: 1fr;
  }

  .rating-picker {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
