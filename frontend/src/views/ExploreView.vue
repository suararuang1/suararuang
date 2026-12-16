<script setup>
import { onMounted, ref } from "vue";
import { RouterLink, useRoute } from "vue-router";
import { apiFetch } from "../services/api.js";
import BaseButton from "../components/BaseButton.vue";
import PlaceCard from "../components/PlaceCard.vue";
import EmptyState from "../components/EmptyState.vue";

const route = useRoute();
const places = ref([]);
const loading = ref(true);
const errorMessage = ref("");

onMounted(async () => {
  try {
    const res = await apiFetch("/places?limit=50");
    places.value = res.data || [];
  } catch (err) {
    errorMessage.value = err.message;
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <section class="page container">
    <div class="page-head">
      <div>
        <span class="kicker">Direktori Ruang</span>
        <h1>Jelajahi Ruang</h1>
        <p v-if="route.query.q">
          Menampilkan direktori terdaftar (pencarian &amp; filter lanjutan untuk <strong>“{{ route.query.q }}”</strong> akan diaktifkan di Phase 5).
        </p>
        <p v-else-if="route.query.noise">
          Menampilkan direktori terdaftar (filter akustik <strong>Level {{ route.query.noise }} / 5</strong> akan diaktifkan di Phase 5).
        </p>
        <p v-else>
          Klik salah satu kartu untuk melihat detail lokasi pada peta, fasilitas, statistik kebisingan, dan pengajuan klaim pemilik.
        </p>
      </div>
      <RouterLink to="/submit">
        <BaseButton variant="accent">Ajukan Tempat Baru</BaseButton>
      </RouterLink>
    </div>

    <p v-if="loading" class="status-text">Memuat direktori tempat...</p>
    <div v-else-if="errorMessage" class="alert alert-error">{{ errorMessage }}</div>
    <EmptyState
      v-else-if="places.length === 0"
      title="Belum ada tempat yang disetujui"
      description="Ajukan tempat baru agar dapat ditinjau oleh admin dan tampil di katalog publik."
    >
      <template #action>
        <RouterLink to="/submit">
          <BaseButton variant="primary">Ajukan Tempat</BaseButton>
        </RouterLink>
      </template>
    </EmptyState>
    <div v-else class="places-grid">
      <PlaceCard
        v-for="(place, idx) in places"
        :key="place.id"
        :place="place"
        :index="idx"
      />
    </div>
  </section>
</template>

<style scoped>
.page {
  padding: 48px 24px;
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

p {
  margin: 0;
  color: var(--color-text-muted);
  max-width: 640px;
}

.places-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 24px;
}

.status-text {
  font-size: 14px;
}

@media (max-width: 720px) {
  .page {
    padding: 32px 16px;
  }

  .places-grid {
    grid-template-columns: 1fr;
  }
}
</style>
