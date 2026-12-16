<script setup>
import { RouterLink, useRoute } from "vue-router";
import BaseButton from "../components/BaseButton.vue";
import EmptyState from "../components/EmptyState.vue";

const route = useRoute();
</script>

<template>
  <section class="page container">
    <div class="page-head">
      <span class="kicker">Katalog Ruang</span>
      <h1>Jelajahi Ruang</h1>
      <p v-if="route.query.q">
        Menyiapkan pencarian untuk kata kunci: <strong>“{{ route.query.q }}”</strong>
      </p>
      <p v-else-if="route.query.noise">
        Menyiapkan filter tingkat kebisingan: <strong>Level {{ route.query.noise }} / 5</strong>
      </p>
      <p v-else>
        Filter multi-dimensi (kategori, lokasi, fasilitas, harga, dan level akustik 1–5) akan diaktifkan di Phase 4 &amp; 5.
      </p>
    </div>

    <EmptyState
      title="Direktori Interaktif Penuh Hadir di Phase 4 & 5"
      description="Halaman ini akan memuat pencarian instan, filter akustik 1–5, pengurutan popularitas, serta halaman detail setiap ruang."
    >
      <template #action>
        <RouterLink to="/">
          <BaseButton variant="secondary">Kembali ke Beranda</BaseButton>
        </RouterLink>
      </template>
    </EmptyState>
  </section>
</template>

<style scoped>
.page {
  padding: 56px 24px;
}

.page-head {
  margin-bottom: 28px;
}

h1 {
  margin: 10px 0 8px;
  font-size: 34px;
}

p {
  margin: 0;
  color: var(--color-text-muted);
}
</style>
