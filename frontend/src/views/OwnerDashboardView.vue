<script setup>
import { computed, onMounted, ref } from "vue";
import { RouterLink } from "vue-router";
import { apiFetch, resolveAssetUrl } from "../services/api.js";
import BaseButton from "../components/BaseButton.vue";
import NoiseBadge from "../components/NoiseBadge.vue";
import PhotoUploader from "../components/PhotoUploader.vue";
import EmptyState from "../components/EmptyState.vue";

const ownedPlaces = ref([]);
const reviews = ref([]);
const promotions = ref([]);
const packages = ref([]);
const paymentInstruction = ref("");
const replyInputs = ref({});

const promoForm = ref({
  placeId: "",
  packageCode: "starter_7d",
  promoText: "",
  paymentNote: ""
});
const promoProofPhotos = ref([]);
const promoSubmitting = ref(false);

const loading = ref(true);
const successMessage = ref("");
const errorMessage = ref("");

const rupiahFmt = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0
});

function formatRupiah(amount) {
  return rupiahFmt.format(Number(amount || 0));
}

function formatDate(dateVal) {
  if (!dateVal) return "—";
  return new Date(dateVal).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

function promoStatusLabel(promo) {
  if (promo.isActive) return "Aktif Tayang";
  if (promo.status === "pending") return "Menunggu Verifikasi";
  if (promo.status === "approved") return "Masa Aktif Berakhir";
  if (promo.status === "stopped") return "Dihentikan Admin";
  if (promo.status === "rejected") return "Ditolak";
  return promo.status;
}

function getPlacePromoBadge(placeId) {
  const active = promotions.value.find((pr) => pr.placeId === placeId && pr.isActive);
  if (active) return { type: "active", text: "★ Sedang Dipromosikan" };
  const pending = promotions.value.find((pr) => pr.placeId === placeId && pr.status === "pending");
  if (pending) return { type: "pending", text: "Menunggu Verifikasi Promosi" };
  return null;
}

const selectedPackage = computed(
  () => packages.value.find((pkg) => pkg.code === promoForm.value.packageCode) || packages.value[0] || null
);

async function loadOwnerDashboard() {
  loading.value = true;
  errorMessage.value = "";
  try {
    const [dashRes, pkgRes] = await Promise.all([
      apiFetch("/dashboard/owner"),
      apiFetch("/promotions/packages")
    ]);
    ownedPlaces.value = dashRes.data.ownedPlaces || [];
    reviews.value = dashRes.data.reviews || [];
    promotions.value = dashRes.data.promotions || [];
    packages.value = pkgRes.data.packages || [];
    paymentInstruction.value = pkgRes.data.paymentInstruction || "";

    if (!promoForm.value.placeId && ownedPlaces.value.length > 0) {
      promoForm.value.placeId = ownedPlaces.value[0].id;
    }
    if (packages.value.length > 0 && !packages.value.some((p) => p.code === promoForm.value.packageCode)) {
      promoForm.value.packageCode = packages.value[0].code;
    }
  } catch (err) {
    errorMessage.value = err.message;
  } finally {
    loading.value = false;
  }
}

function selectPlaceForPromo(placeId) {
  promoForm.value.placeId = placeId;
  const el = document.getElementById("promo-section");
  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function submitPromotion() {
  successMessage.value = "";
  errorMessage.value = "";

  if (!promoForm.value.placeId) {
    errorMessage.value = "Pilih tempat yang ingin dipromosikan.";
    return;
  }
  if (promoProofPhotos.value.length === 0) {
    errorMessage.value = "Unggah foto bukti pembayaran terlebih dahulu.";
    return;
  }

  promoSubmitting.value = true;
  try {
    await apiFetch("/promotions", {
      method: "POST",
      body: JSON.stringify({
        placeId: Number(promoForm.value.placeId),
        packageCode: promoForm.value.packageCode,
        promoText: promoForm.value.promoText,
        paymentProofUrl: promoProofPhotos.value[0],
        paymentNote: promoForm.value.paymentNote
      })
    });
    successMessage.value =
      "Pengajuan promosi berhasil dikirim! Tempat Anda akan tampil paling atas segera setelah pembayaran diverifikasi Admin.";
    promoForm.value.promoText = "";
    promoForm.value.paymentNote = "";
    promoProofPhotos.value = [];
    await loadOwnerDashboard();
  } catch (err) {
    errorMessage.value = err.message;
  } finally {
    promoSubmitting.value = false;
  }
}

async function sendReply(reviewId) {
  successMessage.value = "";
  errorMessage.value = "";
  try {
    await apiFetch(`/reviews/${reviewId}/reply`, {
      method: "PATCH",
      body: JSON.stringify({ reply: replyInputs.value[reviewId] || "" })
    });
    replyInputs.value[reviewId] = "";
    successMessage.value = "Tanggapan resmi berhasil dikirim.";
    await loadOwnerDashboard();
  } catch (err) {
    errorMessage.value = err.message;
  }
}

onMounted(loadOwnerDashboard);
</script>

<template>
  <section class="owner-page container">
    <header class="page-head">
      <span class="kicker">Place Owner Dashboard</span>
      <h1>Kelola &amp; Promosikan Tempat Saya</h1>
      <p>
        Pantau penilaian kebisingan komunitas, tanggapi ulasan pengunjung, dan tingkatkan visibilitas tempat terverifikasi Anda di posisi teratas.
      </p>
    </header>

    <div v-if="successMessage" class="alert alert-success">{{ successMessage }}</div>
    <div v-if="errorMessage" class="alert alert-error">{{ errorMessage }}</div>
    <p v-if="loading" class="status-text">Memuat tempat terverifikasi Anda...</p>

    <template v-else>
      <!-- 1. Owned Places -->
      <section class="section">
        <h2>Tempat Terverifikasi ({{ ownedPlaces.length }})</h2>
        <EmptyState
          v-if="ownedPlaces.length === 0"
          title="Belum ada tempat terverifikasi milik Anda"
          description="Buka halaman tempat Anda lalu ajukan klaim kepemilikan agar dapat mengelola dan mempromosikannya di sini."
        >
          <template #action>
            <RouterLink to="/explore">
              <BaseButton variant="secondary">Cari Tempat Anda</BaseButton>
            </RouterLink>
          </template>
        </EmptyState>

        <div v-else class="places-grid">
          <article v-for="p in ownedPlaces" :key="p.id" class="place-box">
            <div class="box-top">
              <div>
                <div class="chip-line">
                  <span class="cat-chip">{{ p.categoryName }}</span>
                  <span
                    v-if="getPlacePromoBadge(p.id)"
                    class="promo-chip"
                    :class="`promo-${getPlacePromoBadge(p.id).type}`"
                  >
                    {{ getPlacePromoBadge(p.id).text }}
                  </span>
                </div>
                <h3>{{ p.name }}</h3>
                <p class="meta">{{ p.district ? `${p.district}, ` : "" }}{{ p.city }} · {{ p.operatingHours }}</p>
              </div>
              <NoiseBadge :rating="p.avgNoiseRating" :count="p.ratingCount" />
            </div>

            <div class="box-stats tabular">
              <span>{{ p.ratingCount }} Rating Kebisingan</span>
              <span>{{ p.reviewCount }} Ulasan</span>
              <span>{{ p.favoriteCount }} Favorit</span>
            </div>

            <div class="box-actions">
              <RouterLink :to="`/places/${p.id}`">
                <BaseButton variant="primary">Buka &amp; Edit Info</BaseButton>
              </RouterLink>
              <BaseButton
                v-if="!getPlacePromoBadge(p.id)"
                variant="accent"
                @click="selectPlaceForPromo(p.id)"
              >
                ★ Promosikan Tempat
              </BaseButton>
            </div>
          </article>
        </div>
      </section>

      <!-- 2. Business Value: Place Promotion -->
      <section v-if="ownedPlaces.length > 0" id="promo-section" class="section promo-section">
        <div class="promo-header">
          <div>
            <span class="kicker">SuaraRuang Featured Listing</span>
            <h2>Promosikan Tempat Anda (Tampil Paling Atas)</h2>
            <p class="promo-lead">
              Tampilkan ruang Anda di posisi teratas Beranda dan pencarian Jelajahi Ruang lengkap dengan lencana
              <strong>★ Dipromosikan</strong> serta pita penawaran khusus. Indeks kebisingan 1–5 tetap murni dari komunitas.
            </p>
          </div>
        </div>

        <div class="promo-layout">
          <!-- Submit Promotion Form -->
          <form class="promo-form-card" @submit.prevent="submitPromotion">
            <h3>Ajukan Paket Promosi</h3>

            <div class="form-group">
              <label for="promo-place" class="form-label">Pilih Tempat Terverifikasi *</label>
              <select id="promo-place" v-model="promoForm.placeId" class="form-input" required>
                <option v-for="p in ownedPlaces" :key="p.id" :value="p.id">
                  {{ p.name }} ({{ p.city }})
                </option>
              </select>
            </div>

            <div class="form-group">
              <span class="form-label">Pilih Paket Durasi *</span>
              <div class="package-grid">
                <label
                  v-for="pkg in packages"
                  :key="pkg.code"
                  class="package-card"
                  :class="{ selected: promoForm.packageCode === pkg.code }"
                >
                  <input
                    v-model="promoForm.packageCode"
                    type="radio"
                    name="packageCode"
                    :value="pkg.code"
                    class="sr-only"
                  />
                  <div class="pkg-top">
                    <strong>{{ pkg.name }}</strong>
                    <span class="pkg-price tabular">{{ formatRupiah(pkg.priceIdr) }}</span>
                  </div>
                  <p>{{ pkg.description }}</p>
                </label>
              </div>
            </div>

            <div class="form-group">
              <label for="promo-text" class="form-label">
                Pita Penawaran Khusus Pengunjung (opsional, maks. 160 karakter)
              </label>
              <input
                id="promo-text"
                v-model="promoForm.promoText"
                type="text"
                maxlength="160"
                class="form-input"
                placeholder="Contoh: Diskon 15% kopi pagi untuk mahasiswa & pekerja remote (08.00–12.00)"
              />
            </div>

            <div v-if="paymentInstruction" class="payment-info-box">
              <span class="payment-kicker">Instruksi Pembayaran</span>
              <p>{{ paymentInstruction }}</p>
              <strong v-if="selectedPackage" class="tabular">
                Total Transfer: {{ formatRupiah(selectedPackage.priceIdr) }} ({{ selectedPackage.name }})
              </strong>
            </div>

            <div class="form-group">
              <PhotoUploader
                v-model="promoProofPhotos"
                :max-files="1"
                label="Unggah Foto Bukti Pembayaran *"
              />
            </div>

            <div class="form-group">
              <label for="promo-note" class="form-label">Catatan Pembayaran (opsional)</label>
              <input
                id="promo-note"
                v-model="promoForm.paymentNote"
                type="text"
                maxlength="255"
                class="form-input"
                placeholder="Contoh: Transfer via BCA a.n. Budi Santoso"
              />
            </div>

            <BaseButton type="submit" variant="accent" block :disabled="promoSubmitting">
              {{ promoSubmitting ? "Mengirim Pengajuan..." : "Kirim Pengajuan Promosi" }}
            </BaseButton>
          </form>

          <!-- Promotion History & Active Status -->
          <div class="promo-history-card">
            <h3>Status &amp; Riwayat Promosi ({{ promotions.length }})</h3>
            <EmptyState
              v-if="promotions.length === 0"
              title="Belum ada riwayat promosi"
              description="Ajukan paket promosi di samping untuk menempatkan ruang Anda di urutan teratas."
            />

            <div v-else class="promo-list">
              <article v-for="pr in promotions" :key="pr.id" class="promo-item">
                <div class="promo-item-top">
                  <div>
                    <span
                      class="promo-status"
                      :class="{
                        'st-active': pr.isActive,
                        'st-pending': pr.status === 'pending',
                        'st-ended': pr.status === 'approved' && !pr.isActive,
                        'st-rejected': pr.status === 'rejected' || pr.status === 'stopped'
                      }"
                    >
                      {{ promoStatusLabel(pr) }}
                    </span>
                    <h4>{{ pr.placeName }}</h4>
                  </div>
                  <strong class="promo-price tabular">{{ formatRupiah(pr.priceIdr) }}</strong>
                </div>

                <p class="meta">{{ pr.packageName }} ({{ pr.durationDays }} hari)</p>
                <p v-if="pr.promoText" class="promo-quote">“{{ pr.promoText }}”</p>

                <p v-if="pr.startsAt && pr.endsAt" class="promo-dates tabular">
                  Periode Tayang: {{ formatDate(pr.startsAt) }} – {{ formatDate(pr.endsAt) }}
                </p>
                <p v-else class="promo-dates tabular">
                  Diajukan: {{ formatDate(pr.createdAt) }}
                </p>

                <p v-if="pr.reviewNote" class="promo-review-note">
                  <strong>Catatan Admin:</strong> {{ pr.reviewNote }}
                </p>

                <a
                  v-if="pr.paymentProofUrl"
                  :href="resolveAssetUrl(pr.paymentProofUrl)"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="proof-link"
                >
                  Lihat Bukti Pembayaran ↗
                </a>
              </article>
            </div>
          </div>
        </div>
      </section>

      <!-- 3. Visitor Reviews -->
      <section class="section">
        <h2>Ulasan Pengunjung pada Tempat Anda</h2>
        <EmptyState v-if="reviews.length === 0" title="Belum ada ulasan pengunjung" />

        <div v-else class="reviews-stack">
          <article v-for="rv in reviews" :key="rv.id" class="review-box">
            <div class="rev-top">
              <strong>{{ rv.userName }}</strong>
              <RouterLink :to="`/places/${rv.placeId}`" class="place-link">{{ rv.placeName }}</RouterLink>
            </div>
            <p class="rev-comment">{{ rv.comment }}</p>

            <div v-if="rv.ownerReply" class="replied-box">
              <span>Tanggapan Anda:</span>
              <p>{{ rv.ownerReply }}</p>
            </div>

            <form v-else class="reply-form" @submit.prevent="sendReply(rv.id)">
              <input
                v-model="replyInputs[rv.id]"
                type="text"
                class="form-input"
                placeholder="Tulis tanggapan resmi pemilik..."
                minlength="3"
                required
              />
              <BaseButton type="submit" variant="primary">Balas Ulasan</BaseButton>
            </form>
          </article>
        </div>
      </section>
    </template>
  </section>
</template>

<style scoped>
.owner-page {
  padding: 48px 24px 64px;
}

.page-head {
  margin-bottom: 32px;
}

h1 {
  margin: 10px 0 8px;
  font-size: 32px;
}

.page-head p {
  margin: 0;
  color: var(--color-text-muted);
  max-width: 68ch;
}

.section {
  margin-bottom: 40px;
}

.section h2 {
  margin: 0 0 16px;
  font-size: 22px;
}

.places-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.place-box,
.review-box,
.promo-form-card,
.promo-history-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: 22px;
}

.box-top,
.rev-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  flex-wrap: wrap;
}

.chip-line {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.cat-chip,
.promo-chip {
  display: inline-block;
  padding: 3px 10px;
  border-radius: var(--radius-pill);
  font-size: 11px;
  font-weight: 700;
}

.cat-chip {
  background: var(--color-primary-soft);
  color: var(--color-primary);
}

.promo-active {
  background: var(--color-accent);
  color: #fbfaf7;
}

.promo-pending {
  background: #fef7e0;
  color: #8a5a10;
}

.place-box h3 {
  margin: 8px 0 4px;
  font-size: 20px;
}

.meta {
  margin: 0;
  font-size: 13px;
  color: var(--color-text-muted);
}

.box-stats {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
  margin: 16px 0;
  padding: 10px 12px;
  border-radius: var(--radius-sm);
  background: var(--color-surface-paper);
  font-size: 13px;
  font-weight: 600;
}

.box-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

/* Promotion Section */
.promo-header {
  margin-bottom: 20px;
}

.promo-header h2 {
  margin: 8px 0 6px;
  font-size: 26px;
}

.promo-lead {
  margin: 0;
  font-size: 14.5px;
  color: var(--color-text-muted);
  max-width: 72ch;
}

.promo-layout {
  display: grid;
  grid-template-columns: 1.25fr 1fr;
  gap: 22px;
  align-items: start;
}

.promo-form-card h3,
.promo-history-card h3 {
  margin: 0 0 16px;
  font-size: 19px;
}

.package-grid {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.package-card {
  display: block;
  padding: 14px 16px;
  border-radius: var(--radius-sm);
  border: 1.5px solid var(--color-border);
  background: var(--color-surface-paper);
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.package-card:hover {
  border-color: var(--color-border-strong);
}

.package-card.selected {
  border-color: var(--color-accent);
  background: #fdf3ee;
}

.pkg-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 4px;
}

.pkg-price {
  font-size: 15px;
  font-weight: 800;
  color: var(--color-accent);
}

.package-card p {
  margin: 0;
  font-size: 12.5px;
  color: var(--color-text-muted);
}

.payment-info-box {
  margin-bottom: 16px;
  padding: 14px 16px;
  border-radius: var(--radius-sm);
  background: var(--color-surface-paper);
  border-left: 3px solid var(--color-accent);
  font-size: 13px;
}

.payment-kicker {
  display: block;
  font-size: 10.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--color-accent);
  margin-bottom: 4px;
}

.payment-info-box p {
  margin: 0 0 6px;
  color: var(--color-text-muted);
}

.promo-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.promo-item {
  padding: 14px 16px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border);
  background: var(--color-surface-paper);
}

.promo-item-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
}

.promo-item h4 {
  margin: 6px 0 2px;
  font-size: 16px;
}

.promo-price {
  font-size: 14px;
  color: var(--color-primary);
}

.promo-status {
  display: inline-block;
  padding: 2px 9px;
  border-radius: var(--radius-pill);
  font-size: 10.5px;
  font-weight: 700;
  text-transform: uppercase;
}

.st-active {
  background: #e5f1eb;
  color: #15593c;
}

.st-pending {
  background: #fef7e0;
  color: #8a5a10;
}

.st-ended {
  background: var(--color-surface-muted);
  color: var(--color-text-muted);
}

.st-rejected {
  background: #f9e6e5;
  color: #9e2823;
}

.promo-quote {
  margin: 8px 0;
  font-size: 13px;
  font-style: italic;
  color: var(--color-text);
}

.promo-dates {
  margin: 4px 0;
  font-size: 12px;
  color: var(--color-text-subtle);
}

.promo-review-note {
  margin: 6px 0;
  font-size: 12.5px;
  color: var(--color-text-muted);
}

.proof-link {
  display: inline-block;
  margin-top: 4px;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--color-accent);
}

.reviews-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.place-link {
  font-size: 13px;
  font-weight: 700;
  color: var(--color-primary);
}

.rev-comment {
  margin: 8px 0 12px;
  font-size: 14px;
}

.replied-box {
  padding: 10px 14px;
  border-left: 3px solid var(--color-primary);
  background: var(--color-surface-paper);
}

.replied-box span {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  color: var(--color-primary);
}

.replied-box p {
  margin: 4px 0 0;
  font-size: 13.5px;
}

.reply-form {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.reply-form .form-input {
  flex: 1;
  min-width: 220px;
}

@media (max-width: 900px) {
  .promo-layout {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 720px) {
  .owner-page {
    padding: 28px 16px 44px;
  }

  .places-grid {
    grid-template-columns: 1fr;
  }
}
</style>
