<script setup>
import { onMounted, ref } from "vue";
import { RouterLink } from "vue-router";
import { apiFetch } from "../services/api.js";
import BaseButton from "../components/BaseButton.vue";
import PlaceCard from "../components/PlaceCard.vue";
import EmptyState from "../components/EmptyState.vue";

const favorites = ref([]);
const loading = ref(true);
const errorMessage = ref("");

onMounted(async () => {
  try {
    const res = await apiFetch("/favorites");
    favorites.value = res.data || [];
  } catch (err) {
    errorMessage.value = err.message;
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <section class="favorites-page container">
    <div class="page-head">
      <div>
        <span class="kicker">Koleksi Pribadi</span>
        <h1>My Favorites</h1>
        <p>Daftar tempat yang Anda simpan untuk belajar, bekerja, atau bersantai.</p>
      </div>
      <RouterLink to="/explore">
        <BaseButton variant="secondary">Jelajahi Ruang Lain</BaseButton>
      </RouterLink>
    </div>

    <p v-if="loading" class="status-text">Memuat tempat favorit...</p>
    <div v-else-if="errorMessage" class="alert alert-error">{{ errorMessage }}</div>
    <EmptyState
      v-else-if="favorites.length === 0"
      title="Belum ada tempat favorit"
      description="Buka halaman detail tempat yang Anda sukai lalu tekan tombol Simpan ke Favorit."
    >
      <template #action>
        <RouterLink to="/explore">
          <BaseButton variant="primary">Mulai Menjelajah</BaseButton>
        </RouterLink>
      </template>
    </EmptyState>
    <div v-else class="places-grid">
      <PlaceCard
        v-for="(place, idx) in favorites"
        :key="place.id"
        :place="place"
        :index="idx"
      />
    </div>
  </section>
</template>

<style scoped>
.favorites-page {
  padding: 48px 24px 64px;
}

.page-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
  margin-bottom: 28px;
}

h1 {
  margin: 10px 0 8px;
  font-size: 34px;
}

.page-head p {
  margin: 0;
  color: var(--color-text-muted);
}

.places-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 24px;
}

.status-text {
  font-size: 14px;
  color: var(--color-text-muted);
}

@media (max-width: 720px) {
  .favorites-page {
    padding: 28px 16px 44px;
  }

  .places-grid {
    grid-template-columns: 1fr;
  }
}
</style>
