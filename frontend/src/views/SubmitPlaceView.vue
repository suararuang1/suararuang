<script setup>
import { RouterLink } from "vue-router";
import BaseButton from "../components/BaseButton.vue";
import EmptyState from "../components/EmptyState.vue";
</script>

<template>
  <section class="page container">
    <div class="page-head">
      <span class="kicker">Kontribusi Direktori</span>
      <h1>Ajukan Tempat Baru</h1>
      <p>Formulir pengajuan ruang lengkap dengan koordinat lokasi dan deteksi duplikasi akan dibangun di Phase 4.</p>
    </div>

    <EmptyState
      title="Formulir Pengajuan Ruang Akan Dibuka di Phase 4"
      description="Kontributor dapat mengusulkan tempat baru beserta fasilitas, kisaran harga, dan jam operasional untuk diverifikasi oleh kurator admin."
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
