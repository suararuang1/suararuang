<script setup>
import { onMounted, ref } from "vue";
import { RouterLink } from "vue-router";
import { apiFetch } from "../services/api.js";
import { useAuthStore } from "../stores/auth.js";
import BaseButton from "../components/BaseButton.vue";
import NoiseBadge from "../components/NoiseBadge.vue";
import EmptyState from "../components/EmptyState.vue";

const authStore = useAuthStore();
const activeTab = ref("ratings");
const dashboard = ref(null);
const loading = ref(true);
const errorMessage = ref("");

onMounted(async () => {
  try {
    const res = await apiFetch("/dashboard/user");
    dashboard.value = res.data;
  } catch (err) {
    errorMessage.value = err.message;
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <section class="dash-page container">
    <header class="dash-head">
      <div>
        <span class="kicker">Dashboard Kontributor</span>
        <h1>Halo, {{ authStore.user?.name }}</h1>
        <p>Pantau seluruh riwayat kontribusi Anda untuk komunitas SuaraRuang.</p>
      </div>
      <div class="head-actions">
        <RouterLink to="/favorites">
          <BaseButton variant="secondary">My Favorites</BaseButton>
        </RouterLink>
        <RouterLink to="/submit">
          <BaseButton variant="accent">Ajukan Tempat</BaseButton>
        </RouterLink>
      </div>
    </header>

    <p v-if="loading" class="status-text">Memuat data kontribusi...</p>
    <div v-else-if="errorMessage" class="alert alert-error">{{ errorMessage }}</div>

    <template v-else-if="dashboard">
      <!-- Summary Metrics -->
      <div class="metrics-grid">
        <div class="metric-card">
          <span class="metric-label">Noise Rating</span>
          <strong class="metric-val tabular">{{ dashboard.summary.noiseRatingsCount }}</strong>
        </div>
        <div class="metric-card">
          <span class="metric-label">Ulasan Ditulis</span>
          <strong class="metric-val tabular">{{ dashboard.summary.reviewsCount }}</strong>
        </div>
        <div class="metric-card">
          <span class="metric-label">Tempat Diajukan</span>
          <strong class="metric-val tabular">{{ dashboard.summary.submissionsCount }}</strong>
        </div>
        <div class="metric-card">
          <span class="metric-label">Favorit Tersimpan</span>
          <strong class="metric-val tabular">{{ dashboard.summary.favoritesCount }}</strong>
        </div>
      </div>

      <!-- Contribution Tabs -->
      <div class="tabs">
        <button type="button" class="tab-btn" :class="{ active: activeTab === 'ratings' }" @click="activeTab = 'ratings'">
          Riwayat Noise Rating ({{ dashboard.noiseRatings.length }})
        </button>
        <button type="button" class="tab-btn" :class="{ active: activeTab === 'reviews' }" @click="activeTab = 'reviews'">
          Ulasan ({{ dashboard.reviews.length }})
        </button>
        <button type="button" class="tab-btn" :class="{ active: activeTab === 'submissions' }" @click="activeTab = 'submissions'">
          Pengajuan Tempat ({{ dashboard.submissions.length }})
        </button>
        <button type="button" class="tab-btn" :class="{ active: activeTab === 'claims' }" @click="activeTab = 'claims'">
          Klaim Kepemilikan ({{ dashboard.claims.length }})
        </button>
      </div>

      <!-- Noise Ratings Tab -->
      <div v-if="activeTab === 'ratings'" class="list-stack">
        <EmptyState
          v-if="dashboard.noiseRatings.length === 0"
          title="Belum ada kontribusi noise rating"
          description="Kunjungi halaman detail tempat lalu bagikan tingkat kebisingan berdasarkan kunjungan Anda."
        />
        <article v-for="nr in dashboard.noiseRatings" :key="nr.id" class="item-card">
          <div class="item-top">
            <div>
              <RouterLink :to="`/places/${nr.placeId}`" class="place-link">{{ nr.placeName }}</RouterLink>
              <p class="meta tabular">{{ nr.visitDate }} · {{ nr.visitTime }} · {{ nr.activity }}</p>
            </div>
            <NoiseBadge :rating="nr.rating" :count="1" />
          </div>
          <p v-if="nr.comment" class="body-text">{{ nr.comment }}</p>
        </article>
      </div>

      <!-- Reviews Tab -->
      <div v-else-if="activeTab === 'reviews'" class="list-stack">
        <EmptyState v-if="dashboard.reviews.length === 0" title="Belum ada ulasan yang ditulis" />
        <article v-for="rv in dashboard.reviews" :key="rv.id" class="item-card">
          <div class="item-top">
            <RouterLink :to="`/places/${rv.placeId}`" class="place-link">{{ rv.placeName }}</RouterLink>
            <span v-if="rv.isHidden" class="status-badge st-rejected">Disembunyikan Admin</span>
          </div>
          <p class="body-text">{{ rv.comment }}</p>
          <p v-if="rv.ownerReply" class="reply-note">Balasan Pemilik: {{ rv.ownerReply }}</p>
        </article>
      </div>

      <!-- Submissions Tab -->
      <div v-else-if="activeTab === 'submissions'" class="list-stack">
        <EmptyState v-if="dashboard.submissions.length === 0" title="Belum ada pengajuan tempat" />
        <article v-for="sub in dashboard.submissions" :key="sub.id" class="item-card">
          <div class="item-top">
            <div>
              <strong>{{ sub.name }}</strong>
              <p class="meta">{{ sub.categoryName }} · {{ sub.city }}</p>
            </div>
            <span class="status-badge" :class="`st-${sub.status}`">{{ sub.status }}</span>
          </div>
          <p v-if="sub.reviewNote" class="meta">Catatan admin: {{ sub.reviewNote }}</p>
          <RouterLink v-if="sub.approvedPlaceId" :to="`/places/${sub.approvedPlaceId}`" class="place-link small">
            Buka Halaman Tempat →
          </RouterLink>
        </article>
      </div>

      <!-- Claims Tab -->
      <div v-else class="list-stack">
        <EmptyState v-if="dashboard.claims.length === 0" title="Belum ada pengajuan klaim kepemilikan" />
        <article v-for="cl in dashboard.claims" :key="cl.id" class="item-card">
          <div class="item-top">
            <div>
              <RouterLink :to="`/places/${cl.placeId}`" class="place-link">{{ cl.placeName }}</RouterLink>
              <p class="meta">Peran: {{ cl.businessRole }}</p>
            </div>
            <span class="status-badge" :class="`st-${cl.status}`">{{ cl.status }}</span>
          </div>
          <p v-if="cl.reviewNote" class="meta">Catatan admin: {{ cl.reviewNote }}</p>
        </article>
      </div>
    </template>
  </section>
</template>

<style scoped>
.dash-page {
  padding: 48px 24px 64px;
}

.dash-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
  margin-bottom: 28px;
}

h1 {
  margin: 10px 0 6px;
  font-size: 32px;
}

.dash-head p {
  margin: 0;
  color: var(--color-text-muted);
}

.head-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 28px;
}

.metric-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: 20px;
}

.metric-label {
  display: block;
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--color-text-subtle);
}

.metric-val {
  display: block;
  margin-top: 6px;
  font-size: 30px;
  color: var(--color-primary);
}

.tabs {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 20px;
}

.tab-btn {
  padding: 9px 16px;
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

.list-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.item-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: 18px 20px;
}

.item-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  flex-wrap: wrap;
}

.place-link {
  font-family: var(--font-serif);
  font-size: 18px;
  font-weight: 700;
  color: var(--color-text);
}

.place-link.small {
  display: inline-block;
  margin-top: 8px;
  font-family: var(--font-sans);
  font-size: 13px;
  color: var(--color-primary);
}

.place-link:hover {
  color: var(--color-accent);
}

.meta {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--color-text-muted);
}

.body-text {
  margin: 10px 0 0;
  font-size: 14px;
}

.reply-note {
  margin: 8px 0 0;
  padding-left: 12px;
  border-left: 3px solid var(--color-primary);
  font-size: 13px;
  color: var(--color-text-muted);
}

.status-badge {
  padding: 2px 9px;
  border-radius: var(--radius-pill);
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
}

.st-pending { background: #fef7e0; color: #8a5a10; }
.st-approved { background: #e5f1eb; color: #15593c; }
.st-rejected { background: #f9e6e5; color: #9e2823; }

@media (max-width: 800px) {
  .metrics-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .dash-page {
    padding: 28px 16px 44px;
  }
}
</style>
