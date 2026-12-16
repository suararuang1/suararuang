<script setup>
import { onMounted, ref } from "vue";
import { RouterLink } from "vue-router";
import { apiFetch } from "../services/api.js";
import BaseButton from "../components/BaseButton.vue";
import NoiseBadge from "../components/NoiseBadge.vue";
import EmptyState from "../components/EmptyState.vue";

const ownedPlaces = ref([]);
const reviews = ref([]);
const replyInputs = ref({});
const loading = ref(true);
const successMessage = ref("");
const errorMessage = ref("");

async function loadOwnerDashboard() {
  loading.value = true;
  errorMessage.value = "";
  try {
    const res = await apiFetch("/dashboard/owner");
    ownedPlaces.value = res.data.ownedPlaces || [];
    reviews.value = res.data.reviews || [];
  } catch (err) {
    errorMessage.value = err.message;
  } finally {
    loading.value = false;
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
      <h1>Kelola Tempat Saya</h1>
      <p>Pantau penilaian kebisingan komunitas dan tanggapi ulasan pengunjung untuk tempat yang telah diverifikasi.</p>
    </header>

    <div v-if="successMessage" class="alert alert-success">{{ successMessage }}</div>
    <div v-if="errorMessage" class="alert alert-error">{{ errorMessage }}</div>
    <p v-if="loading" class="status-text">Memuat tempat terverifikasi Anda...</p>

    <template v-else>
      <section class="section">
        <h2>Tempat Terverifikasi ({{ ownedPlaces.length }})</h2>
        <EmptyState
          v-if="ownedPlaces.length === 0"
          title="Belum ada tempat terverifikasi milik Anda"
          description="Buka halaman tempat Anda lalu ajukan klaim kepemilikan agar dapat mengelolanya di sini."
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
                <span class="cat-chip">{{ p.categoryName }}</span>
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

            <RouterLink :to="`/places/${p.id}`">
              <BaseButton variant="primary">Buka &amp; Edit Info Tempat</BaseButton>
            </RouterLink>
          </article>
        </div>
      </section>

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
}

.section {
  margin-bottom: 36px;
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
.review-box {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: 20px;
}

.box-top,
.rev-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  flex-wrap: wrap;
}

.cat-chip {
  display: inline-block;
  padding: 2px 9px;
  border-radius: var(--radius-pill);
  background: var(--color-primary-soft);
  color: var(--color-primary);
  font-size: 11px;
  font-weight: 700;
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

@media (max-width: 720px) {
  .owner-page {
    padding: 28px 16px 44px;
  }

  .places-grid {
    grid-template-columns: 1fr;
  }
}
</style>
