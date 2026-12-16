<script setup>
import { RouterLink } from "vue-router";
</script>

<template>
  <footer class="colophon-wrap">
    <div class="container colophon">
      <div class="colophon-lead">
        <span class="serif brand-title">SuaraRuang</span>
        <p class="manifesto serif">
          <em>“Find the right place, with the right atmosphere.”</em>
        </p>
        <p class="desc">
          Direktori ruang belajar, kerja, dan membaca berbasis penilaian akustik 1–5 yang dikumpulkan secara jujur dari pengalaman komunitas.
        </p>
      </div>

      <div class="colophon-cols">
        <div class="col">
          <h4>Direktori</h4>
          <RouterLink to="/">Beranda</RouterLink>
          <RouterLink to="/explore">Jelajahi Ruang</RouterLink>
          <RouterLink to="/submit">Ajukan Tempat</RouterLink>
          <RouterLink to="/favorites">Favorit Saya</RouterLink>
        </div>

        <div class="col">
          <h4>Komunitas</h4>
          <RouterLink to="/dashboard">Dashboard Saya</RouterLink>
          <RouterLink to="/login">Masuk</RouterLink>
          <RouterLink to="/register">Daftar Kontributor</RouterLink>
          <RouterLink to="/profile">Profil Saya</RouterLink>
        </div>

        <div class="col">
          <h4>Tim Pengembang</h4>
          <span>Fazila Nur Hasyidah</span>
          <span>Rahmad Safri</span>
          <span>Hayatul Rahmi</span>
          <span>Syaifullah Hidayat</span>
        </div>
      </div>
    </div>

    <div class="container colophon-bottom">
      <span>© {{ new Date().getFullYear() }} SuaraRuang — Community-Driven Place Discovery</span>
      <span class="tabular">Skala Akustik 1 · Very Quiet — 5 · Noisy</span>
    </div>
  </footer>
</template>

<style scoped>
.colophon-wrap {
  margin-top: 80px;
  border-top: 1px solid var(--color-border-strong);
  background: var(--color-surface-paper);
}

.colophon {
  padding: 48px 24px 36px;
  display: flex;
  justify-content: space-between;
  gap: 40px;
  flex-wrap: wrap;
}

.colophon-lead {
  max-width: 430px;
}

.brand-title {
  font-size: 22px;
  font-weight: 700;
  color: var(--color-text);
}

.manifesto {
  margin: 6px 0 10px;
  font-size: 16px;
  color: var(--color-accent);
}

.desc {
  margin: 0;
  font-size: 13.5px;
  color: var(--color-text-muted);
}

.colophon-cols {
  display: flex;
  gap: 56px;
  flex-wrap: wrap;
}

.col {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 14px;
  color: var(--color-text-muted);
}

.col h4 {
  margin: 0 0 4px;
  font-family: var(--font-sans);
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: var(--color-text);
}

.col a:hover {
  color: var(--color-accent);
}

.colophon-bottom {
  padding: 16px 24px 26px;
  border-top: 1px solid var(--color-border);
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 12px;
  color: var(--color-text-subtle);
}

@media (max-width: 640px) {
  .colophon-wrap {
    margin-top: 56px;
  }

  .colophon {
    padding: 36px 16px 28px;
    gap: 28px;
  }

  .colophon-cols {
    gap: 36px;
  }

  .colophon-bottom {
    padding: 14px 16px 22px;
  }
}
</style>
