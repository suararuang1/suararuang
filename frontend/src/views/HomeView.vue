<script setup>
import { onMounted, ref } from "vue";
import { apiFetch } from "../services/api.js";

const status = ref("Memeriksa koneksi ke backend...");
const health = ref(null);
const error = ref("");

onMounted(async () => {
  try {
    const res = await apiFetch("/health");
    health.value = res.data;
    status.value = "Terhubung";
  } catch (err) {
    error.value = err.message;
    status.value = "Gagal terhubung";
  }
});
</script>

<template>
  <main class="container">
    <section class="card">
      <p class="eyebrow">Phase 1 — Project Foundation</p>
      <h1>SuaraRuang</h1>
      <p class="subtitle">Find the right place, with the right atmosphere.</p>

      <div class="status-box" :class="{ ok: health, err: error }">
        <strong>Status Backend &amp; PostgreSQL:</strong> {{ status }}
        <p v-if="health" class="meta">
          API: {{ health.status }} · DB: {{ health.database }} · {{ health.waktu }}
        </p>
        <p v-if="error" class="meta">{{ error }}</p>
      </div>
    </section>
  </main>
</template>
