<script setup>
import { onMounted, ref } from "vue";
import { RouterLink } from "vue-router";
import { apiFetch, resolveAssetUrl } from "../services/api.js";
import { useAuthStore } from "../stores/auth.js";
import BaseButton from "../components/BaseButton.vue";
import EmptyState from "../components/EmptyState.vue";

const authStore = useAuthStore();
const activeTab = ref("overview");

const adminData = ref(null);
const submissions = ref([]);
const claims = ref([]);
const promotions = ref([]);
const reports = ref([]);
const reviews = ref([]);
const categories = ref([]);
const facilities = ref([]);
const users = ref([]);
const places = ref([]);

const reviewNotes = ref({});
const hideReviewFlags = ref({});
const newCategory = ref({ name: "", description: "" });
const newFacility = ref({ name: "", icon: "check" });

const loading = ref(true);
const actionMessage = ref("");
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

async function loadAll() {
  loading.value = true;
  errorMessage.value = "";
  try {
    const [dashRes, subRes, claimRes, promoRes, repRes, revRes, catRes, facRes, userRes, placeRes] =
      await Promise.all([
        apiFetch("/dashboard/admin"),
        apiFetch("/place-submissions"),
        apiFetch("/place-claims"),
        apiFetch("/promotions"),
        apiFetch("/reports"),
        apiFetch("/reviews"),
        apiFetch("/categories"),
        apiFetch("/facilities"),
        apiFetch("/users"),
        apiFetch("/places?limit=50")
      ]);

    adminData.value = dashRes.data;
    submissions.value = subRes.data || [];
    claims.value = claimRes.data || [];
    promotions.value = promoRes.data || [];
    reports.value = repRes.data || [];
    reviews.value = revRes.data || [];
    categories.value = catRes.data || [];
    facilities.value = facRes.data || [];
    users.value = userRes.data || [];
    places.value = placeRes.data || [];
  } catch (err) {
    errorMessage.value = err.message;
  } finally {
    loading.value = false;
  }
}

async function runAction(fn, msg) {
  actionMessage.value = "";
  errorMessage.value = "";
  try {
    await fn();
    actionMessage.value = msg;
    await loadAll();
  } catch (err) {
    errorMessage.value = err.message;
  }
}

const reviewSubmission = (id, status) =>
  runAction(
    () =>
      apiFetch(`/place-submissions/${id}/review`, {
        method: "PATCH",
        body: JSON.stringify({ status, reviewNote: reviewNotes.value[`sub-${id}`] || "" })
      }),
    `Pengajuan #${id} telah di-${status}.`
  );

const reviewClaim = (id, status) =>
  runAction(
    () =>
      apiFetch(`/place-claims/${id}/review`, {
        method: "PATCH",
        body: JSON.stringify({ status, reviewNote: reviewNotes.value[`claim-${id}`] || "" })
      }),
    `Klaim #${id} telah di-${status}.`
  );

const reviewPromotion = (id, status) =>
  runAction(
    () =>
      apiFetch(`/promotions/${id}/review`, {
        method: "PATCH",
        body: JSON.stringify({ status, reviewNote: reviewNotes.value[`promo-${id}`] || "" })
      }),
    `Promosi #${id} telah di-${status}.`
  );

const stopPromotion = (id) =>
  runAction(
    () =>
      apiFetch(`/promotions/${id}/stop`, {
        method: "PATCH",
        body: JSON.stringify({
          reviewNote: reviewNotes.value[`promo-stop-${id}`] || "Dihentikan lebih awal oleh admin."
        })
      }),
    `Promosi aktif #${id} telah dihentikan.`
  );

const resolveReport = (id, status) =>
  runAction(
    () =>
      apiFetch(`/reports/${id}/resolve`, {
        method: "PATCH",
        body: JSON.stringify({
          status,
          resolutionNote: reviewNotes.value[`rep-${id}`] || "",
          hideReview: Boolean(hideReviewFlags.value[id])
        })
      }),
    `Laporan #${id} telah diproses (${status}).`
  );

const toggleReviewHidden = (rv) =>
  runAction(
    () =>
      apiFetch(`/reviews/${rv.id}/moderate`, {
        method: "PATCH",
        body: JSON.stringify({ isHidden: !rv.isHidden })
      }),
    `Status moderasi ulasan #${rv.id} diperbarui.`
  );

const addCategory = () =>
  runAction(async () => {
    await apiFetch("/categories", { method: "POST", body: JSON.stringify(newCategory.value) });
    newCategory.value = { name: "", description: "" };
  }, "Kategori baru ditambahkan.");

const deleteCategory = (id) =>
  runAction(() => apiFetch(`/categories/${id}`, { method: "DELETE" }), "Kategori dihapus.");

const addFacility = () =>
  runAction(async () => {
    await apiFetch("/facilities", { method: "POST", body: JSON.stringify(newFacility.value) });
    newFacility.value = { name: "", icon: "check" };
  }, "Fasilitas baru ditambahkan.");

const deleteFacility = (id) =>
  runAction(() => apiFetch(`/facilities/${id}`, { method: "DELETE" }), "Fasilitas dihapus.");

const changeUserRole = (userId, role) =>
  runAction(
    () => apiFetch(`/users/${userId}/role`, { method: "PATCH", body: JSON.stringify({ role }) }),
    `Role pengguna #${userId} diperbarui menjadi ${role}.`
  );

const deletePlace = (placeId) =>
  runAction(() => apiFetch(`/places/${placeId}`, { method: "DELETE" }), `Tempat #${placeId} dihapus.`);

onMounted(loadAll);
</script>

<template>
  <section class="admin-page container">
    <header class="page-head">
      <span class="kicker">Panel Administrasi</span>
      <h1>Admin Console SuaraRuang</h1>
      <p>Kelola pengguna, tempat, kategori, fasilitas, verifikasi, dan moderasi komunitas.</p>
    </header>

    <div class="tabs">
      <button type="button" class="tab-btn" :class="{ active: activeTab === 'overview' }" @click="activeTab = 'overview'">
        Ringkasan
      </button>
      <button type="button" class="tab-btn" :class="{ active: activeTab === 'submissions' }" @click="activeTab = 'submissions'">
        Pengajuan ({{ adminData?.stats.pendingSubmissions ?? 0 }})
      </button>
      <button type="button" class="tab-btn" :class="{ active: activeTab === 'claims' }" @click="activeTab = 'claims'">
        Klaim ({{ adminData?.stats.pendingClaims ?? 0 }})
      </button>
      <button type="button" class="tab-btn" :class="{ active: activeTab === 'promotions' }" @click="activeTab = 'promotions'">
        Promosi ({{ adminData?.stats.pendingPromotions ?? 0 }})
      </button>
      <button type="button" class="tab-btn" :class="{ active: activeTab === 'reports' }" @click="activeTab = 'reports'">
        Laporan ({{ adminData?.stats.pendingReports ?? 0 }})
      </button>
      <button type="button" class="tab-btn" :class="{ active: activeTab === 'reviews' }" @click="activeTab = 'reviews'">
        Ulasan ({{ reviews.length }})
      </button>
      <button type="button" class="tab-btn" :class="{ active: activeTab === 'taxonomy' }" @click="activeTab = 'taxonomy'">
        Kategori &amp; Fasilitas
      </button>
      <button type="button" class="tab-btn" :class="{ active: activeTab === 'users' }" @click="activeTab = 'users'">
        Pengguna &amp; Tempat
      </button>
    </div>

    <div v-if="actionMessage" class="alert alert-success">{{ actionMessage }}</div>
    <div v-if="errorMessage" class="alert alert-error">{{ errorMessage }}</div>
    <p v-if="loading" class="status-text">Memuat panel administrasi...</p>

    <!-- 1. Overview -->
    <template v-else-if="activeTab === 'overview' && adminData">
      <div class="metrics-grid">
        <div class="metric-card"><span>Pengguna</span><strong class="tabular">{{ adminData.stats.totalUsers }}</strong></div>
        <div class="metric-card"><span>Tempat Publik</span><strong class="tabular">{{ adminData.stats.totalPlaces }}</strong></div>
        <div class="metric-card"><span>Noise Ratings</span><strong class="tabular">{{ adminData.stats.totalNoiseRatings }}</strong></div>
        <div class="metric-card"><span>Ulasan</span><strong class="tabular">{{ adminData.stats.totalReviews }}</strong></div>
      </div>

      <div class="business-metrics">
        <div class="metric-card metric-accent">
          <span>Pendapatan Promosi Disetujui</span>
          <strong class="tabular">{{ formatRupiah(adminData.stats.totalPromotionRevenue) }}</strong>
        </div>
        <div class="metric-card">
          <span>Promosi Sedang Aktif</span>
          <strong class="tabular">{{ adminData.stats.activePromotions ?? 0 }}</strong>
        </div>
        <div class="metric-card">
          <span>Promosi Menunggu Verifikasi</span>
          <strong class="tabular">{{ adminData.stats.pendingPromotions ?? 0 }}</strong>
        </div>
      </div>

      <div class="panel">
        <h2>Aktivitas Komunitas Terbaru</h2>
        <EmptyState v-if="adminData.recentActivity.length === 0" title="Belum ada aktivitas komunitas" />
        <div v-else class="activity-list">
          <div v-for="act in adminData.recentActivity" :key="`${act.type}-${act.id}`" class="activity-row">
            <span class="act-type">{{ act.type }}</span>
            <div>
              <strong>{{ act.actor }}</strong> pada <strong>{{ act.target }}</strong>
              <p class="meta">{{ act.detail }}</p>
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- 2. Submissions -->
    <div v-else-if="activeTab === 'submissions'" class="queue-list">
      <EmptyState v-if="submissions.length === 0" title="Belum ada pengajuan tempat" />
      <article v-for="sub in submissions" :key="sub.id" class="queue-card">
        <div class="queue-top">
          <div>
            <span class="status-badge" :class="`st-${sub.status}`">{{ sub.status }}</span>
            <h3>{{ sub.name }}</h3>
            <p class="meta">{{ sub.categoryName }} · {{ sub.address }}, {{ sub.city }} · Oleh {{ sub.submitterName }}</p>
          </div>
          <RouterLink v-if="sub.approvedPlaceId" :to="`/places/${sub.approvedPlaceId}`" class="place-link">Buka Tempat →</RouterLink>
        </div>
        <p v-if="sub.description" class="desc">{{ sub.description }}</p>
        <div v-if="sub.status === 'pending'" class="review-box">
          <input v-model="reviewNotes[`sub-${sub.id}`]" type="text" class="form-input" placeholder="Catatan verifikasi..." />
          <div class="review-actions">
            <BaseButton variant="primary" @click="reviewSubmission(sub.id, 'approved')">Setujui</BaseButton>
            <BaseButton variant="secondary" @click="reviewSubmission(sub.id, 'rejected')">Tolak</BaseButton>
          </div>
        </div>
      </article>
    </div>

    <!-- 3. Claims -->
    <div v-else-if="activeTab === 'claims'" class="queue-list">
      <EmptyState v-if="claims.length === 0" title="Belum ada klaim kepemilikan" />
      <article v-for="claim in claims" :key="claim.id" class="queue-card">
        <div class="queue-top">
          <div>
            <span class="status-badge" :class="`st-${claim.status}`">{{ claim.status }}</span>
            <h3>{{ claim.placeName }}</h3>
            <p class="meta">Pemohon: {{ claim.claimantName }} ({{ claim.claimantEmail }}) · Peran: {{ claim.businessRole }}</p>
          </div>
          <RouterLink :to="`/places/${claim.placeId}`" class="place-link">Lihat Tempat →</RouterLink>
        </div>
        <p class="desc"><strong>Bukti:</strong> {{ claim.proofNote }}</p>
        <div v-if="claim.status === 'pending'" class="review-box">
          <input v-model="reviewNotes[`claim-${claim.id}`]" type="text" class="form-input" placeholder="Catatan klaim..." />
          <div class="review-actions">
            <BaseButton variant="primary" @click="reviewClaim(claim.id, 'approved')">Setujui Klaim</BaseButton>
            <BaseButton variant="secondary" @click="reviewClaim(claim.id, 'rejected')">Tolak</BaseButton>
          </div>
        </div>
      </article>
    </div>

    <!-- 3b. Promotions (Monetization & Featured Listings) -->
    <div v-else-if="activeTab === 'promotions'" class="queue-list">
      <EmptyState v-if="promotions.length === 0" title="Belum ada pengajuan promosi tempat" />
      <article v-for="promo in promotions" :key="promo.id" class="queue-card">
        <div class="queue-top">
          <div>
            <span
              class="status-badge"
              :class="{
                'st-approved': promo.isActive,
                'st-pending': promo.status === 'pending',
                'st-rejected': promo.status === 'rejected' || promo.status === 'stopped'
              }"
            >
              {{ promo.isActive ? "aktif tayang" : promo.status }}
            </span>
            <h3>{{ promo.placeName }} — {{ promo.packageName }}</h3>
            <p class="meta">
              Pemilik: {{ promo.ownerName }} ({{ promo.ownerEmail }}) · Nominal:
              <strong class="tabular">{{ formatRupiah(promo.priceIdr) }}</strong>
            </p>
          </div>
          <RouterLink :to="`/places/${promo.placeId}`" class="place-link">Lihat Tempat →</RouterLink>
        </div>

        <p v-if="promo.promoText" class="desc"><strong>Pita Promo:</strong> “{{ promo.promoText }}”</p>
        <p v-if="promo.paymentNote" class="desc"><strong>Catatan Pembayaran:</strong> {{ promo.paymentNote }}</p>
        <p v-if="promo.startsAt && promo.endsAt" class="meta" style="margin-top: 6px;">
          Periode Tayang: {{ formatDate(promo.startsAt) }} s/d {{ formatDate(promo.endsAt) }}
        </p>

        <div v-if="promo.paymentProofUrl" class="proof-preview-wrap">
          <a :href="resolveAssetUrl(promo.paymentProofUrl)" target="_blank" rel="noopener noreferrer">
            <img :src="resolveAssetUrl(promo.paymentProofUrl)" alt="Bukti pembayaran promosi" class="proof-thumb" />
          </a>
          <a
            :href="resolveAssetUrl(promo.paymentProofUrl)"
            target="_blank"
            rel="noopener noreferrer"
            class="place-link"
          >
            Buka Foto Bukti Pembayaran Penuh ↗
          </a>
        </div>

        <div v-if="promo.status === 'pending'" class="review-box">
          <input
            v-model="reviewNotes[`promo-${promo.id}`]"
            type="text"
            class="form-input"
            placeholder="Catatan verifikasi pembayaran..."
          />
          <div class="review-actions">
            <BaseButton variant="primary" @click="reviewPromotion(promo.id, 'approved')">
              Setujui &amp; Tayangkan
            </BaseButton>
            <BaseButton variant="secondary" @click="reviewPromotion(promo.id, 'rejected')">
              Tolak
            </BaseButton>
          </div>
        </div>

        <div v-else-if="promo.isActive" class="review-box">
          <input
            v-model="reviewNotes[`promo-stop-${promo.id}`]"
            type="text"
            class="form-input"
            placeholder="Alasan penghentian promosi (opsional)..."
          />
          <div class="review-actions">
            <BaseButton variant="secondary" @click="stopPromotion(promo.id)">
              Hentikan Promosi
            </BaseButton>
          </div>
        </div>
      </article>
    </div>

    <!-- 4. Reports -->
    <div v-else-if="activeTab === 'reports'" class="queue-list">
      <EmptyState v-if="reports.length === 0" title="Belum ada laporan komunitas" />
      <article v-for="rep in reports" :key="rep.id" class="queue-card">
        <div class="queue-top">
          <div>
            <span class="status-badge" :class="`st-${rep.status}`">{{ rep.status }}</span>
            <h3>{{ rep.targetType === "place" ? "Laporan Tempat" : "Laporan Ulasan" }}: {{ rep.reason }}</h3>
            <p class="meta">Pelapor: {{ rep.reporterName }} · Target: "{{ rep.targetSummary }}"</p>
          </div>
          <RouterLink v-if="rep.relatedPlaceId" :to="`/places/${rep.relatedPlaceId}`" class="place-link">Lihat Tempat →</RouterLink>
        </div>
        <p v-if="rep.description" class="desc">{{ rep.description }}</p>
        <div v-if="rep.status === 'pending'" class="review-box">
          <input v-model="reviewNotes[`rep-${rep.id}`]" type="text" class="form-input" placeholder="Catatan penyelesaian..." />
          <label v-if="rep.targetType === 'review'" class="hide-check">
            <input v-model="hideReviewFlags[rep.id]" type="checkbox" />
            <span>Sembunyikan ulasan</span>
          </label>
          <div class="review-actions">
            <BaseButton variant="primary" @click="resolveReport(rep.id, 'resolved')">Selesaikan</BaseButton>
            <BaseButton variant="secondary" @click="resolveReport(rep.id, 'dismissed')">Abaikan</BaseButton>
          </div>
        </div>
      </article>
    </div>

    <!-- 5. Reviews Moderation -->
    <div v-else-if="activeTab === 'reviews'" class="queue-list">
      <EmptyState v-if="reviews.length === 0" title="Belum ada ulasan" />
      <article v-for="rv in reviews" :key="rv.id" class="queue-card">
        <div class="queue-top">
          <div>
            <span class="status-badge" :class="rv.isHidden ? 'st-rejected' : 'st-approved'">
              {{ rv.isHidden ? "Disembunyikan" : "Aktif" }}
            </span>
            <h3>{{ rv.placeName }}</h3>
            <p class="meta">Oleh {{ rv.userName }}</p>
          </div>
          <BaseButton variant="secondary" @click="toggleReviewHidden(rv)">
            {{ rv.isHidden ? "Tampilkan Kembali" : "Sembunyikan Ulasan" }}
          </BaseButton>
        </div>
        <p class="desc">{{ rv.comment }}</p>
      </article>
    </div>

    <!-- 6. Categories & Facilities -->
    <div v-else-if="activeTab === 'taxonomy'" class="grid-2">
      <section class="panel">
        <h2>Kategori Tempat</h2>
        <form class="inline-add" @submit.prevent="addCategory">
          <input v-model="newCategory.name" type="text" class="form-input" placeholder="Nama kategori baru..." required />
          <BaseButton type="submit" variant="primary">Tambah</BaseButton>
        </form>
        <ul class="manage-list">
          <li v-for="cat in categories" :key="cat.id">
            <span>{{ cat.name }} <small>({{ cat.slug }})</small></span>
            <button type="button" class="del-btn" @click="deleteCategory(cat.id)">Hapus</button>
          </li>
        </ul>
      </section>

      <section class="panel">
        <h2>Fasilitas Master</h2>
        <form class="inline-add" @submit.prevent="addFacility">
          <input v-model="newFacility.name" type="text" class="form-input" placeholder="Nama fasilitas baru..." required />
          <BaseButton type="submit" variant="primary">Tambah</BaseButton>
        </form>
        <ul class="manage-list">
          <li v-for="fac in facilities" :key="fac.id">
            <span>{{ fac.name }} <small>({{ fac.slug }})</small></span>
            <button type="button" class="del-btn" @click="deleteFacility(fac.id)">Hapus</button>
          </li>
        </ul>
      </section>
    </div>

    <!-- 7. Users & Places -->
    <div v-else class="grid-2">
      <section class="panel">
        <h2>Pengguna ({{ users.length }})</h2>
        <div class="manage-stack">
          <div v-for="u in users" :key="u.id" class="user-row">
            <div>
              <strong>{{ u.name }}</strong>
              <p class="meta">{{ u.email }}</p>
            </div>
            <select
              :value="u.role"
              :disabled="u.id === authStore.user?.id"
              class="form-input role-select"
              @change="changeUserRole(u.id, $event.target.value)"
            >
              <option value="user">user</option>
              <option value="place_owner">place_owner</option>
              <option value="admin">admin</option>
            </select>
          </div>
        </div>
      </section>

      <section class="panel">
        <h2>Tempat Terdaftar ({{ places.length }})</h2>
        <div class="manage-stack">
          <div v-for="p in places" :key="p.id" class="user-row">
            <div>
              <RouterLink :to="`/places/${p.id}`" class="place-link">{{ p.name }}</RouterLink>
              <p class="meta">{{ p.category.name }} · {{ p.city }}</p>
            </div>
            <button type="button" class="del-btn" @click="deletePlace(p.id)">Hapus</button>
          </div>
        </div>
      </section>
    </div>
  </section>
</template>

<style scoped>
.admin-page {
  padding: 48px 24px 64px;
}

.page-head {
  margin-bottom: 24px;
}

h1 {
  margin: 10px 0 8px;
  font-size: 32px;
}

.page-head p {
  margin: 0;
  color: var(--color-text-muted);
}

.tabs {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 22px;
}

.tab-btn {
  padding: 8px 15px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--color-border-strong);
  background: var(--color-surface);
  color: var(--color-text-muted);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.tab-btn.active {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: #f6f4ef;
}

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 16px;
}

.business-metrics {
  display: grid;
  grid-template-columns: 1.4fr 1fr 1fr;
  gap: 16px;
  margin-bottom: 24px;
}

.metric-accent {
  border-color: rgba(200, 90, 50, 0.42);
  background: linear-gradient(135deg, #fdf3ee 0%, #fbfaf7 100%);
}

.metric-accent strong {
  color: var(--color-accent) !important;
}

.proof-preview-wrap {
  margin-top: 12px;
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}

.proof-thumb {
  width: 112px;
  height: 76px;
  object-fit: cover;
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border-strong);
}

.metric-card,
.panel,
.queue-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: 20px;
}

.metric-card span {
  display: block;
  font-size: 11.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--color-text-subtle);
}

.metric-card strong {
  display: block;
  margin-top: 6px;
  font-size: 28px;
  color: var(--color-primary);
}

.panel h2 {
  margin: 0 0 16px;
  font-size: 20px;
}

.activity-list,
.queue-list,
.manage-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.activity-row {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid var(--color-border);
}

.act-type {
  padding: 2px 8px;
  border-radius: var(--radius-pill);
  background: var(--color-surface-muted);
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
}

.queue-top,
.user-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.queue-top h3 {
  margin: 8px 0 4px;
  font-size: 19px;
}

.meta {
  margin: 0;
  font-size: 13px;
  color: var(--color-text-muted);
}

.desc {
  margin: 10px 0 0;
  font-size: 14px;
}

.place-link {
  font-size: 14px;
  font-weight: 700;
  color: var(--color-primary);
}

.review-box {
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px solid var(--color-border);
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.review-box .form-input {
  flex: 1;
  min-width: 220px;
}

.review-actions {
  display: flex;
  gap: 8px;
}

.hide-check {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
}

.grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.inline-add {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
}

.manage-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.manage-list li {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 0;
  border-bottom: 1px solid var(--color-border);
  font-size: 14px;
}

.user-row {
  padding: 10px 0;
  border-bottom: 1px solid var(--color-border);
}

.role-select {
  width: auto;
  padding: 6px 10px;
  font-size: 13px;
}

.del-btn {
  border: none;
  background: none;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--color-danger);
  cursor: pointer;
}

.status-badge {
  display: inline-block;
  padding: 2px 9px;
  border-radius: var(--radius-pill);
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
}

.st-pending { background: #fef7e0; color: #8a5a10; }
.st-approved,
.st-resolved { background: #e5f1eb; color: #15593c; }
.st-rejected,
.st-dismissed { background: #f9e6e5; color: #9e2823; }

@media (max-width: 820px) {
  .metrics-grid,
  .business-metrics,
  .grid-2 {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .admin-page {
    padding: 28px 16px 44px;
  }
}
</style>
