<script setup>
import { computed, onMounted, ref } from "vue";
import { RouterLink, useRouter } from "vue-router";
import { apiFetch } from "../services/api.js";
import { useAmbientMusic } from "../composables/useAmbientMusic.js";
import BaseButton from "../components/BaseButton.vue";
import PlaceCard from "../components/PlaceCard.vue";
import EmptyState from "../components/EmptyState.vue";

const router = useRouter();
const { isPlaying, toggleMusic, initAutoplay } = useAmbientMusic();
const searchQuery = ref("");
const activeLevel = ref(2);
const places = ref([]);
const loadingPlaces = ref(true);
const loadError = ref("");

const QUICK_ACTIVITIES = ["Belajar", "Kerja", "Membaca", "Diskusi"];

const SPECTRUM = [
  {
    level: 1,
    label: "Very Quiet",
    tagline: "Keheningan Ruang Baca",
    desc: "Hampir tidak ada suara percakapan atau musik latar yang mengganggu.",
    activities: ["Skripsi & Riset", "Membaca Mendalam", "Fokus Penuh"]
  },
  {
    level: 2,
    label: "Quiet",
    tagline: "Dengung Lembut & Tenang",
    desc: "Suara lingkungan sangat minim—nyaman untuk bekerja berjam-jam tanpa distraksi.",
    activities: ["Coding & Desain", "Belajar Mandiri", "Menulis"]
  },
  {
    level: 3,
    label: "Moderate",
    tagline: "Ambience Kafe Seimbang",
    desc: "Terdapat percakapan ringan atau musik akustik pelan yang memberi energi.",
    activities: ["Remote Work", "Meeting 1-on-1", "Baca Santai"]
  },
  {
    level: 4,
    label: "Lively",
    tagline: "Hidup & Kolaboratif",
    desc: "Ruang cukup ramai dengan percakapan aktif, cocok untuk bertukar ide tanpa sungkan.",
    activities: ["Diskusi Kelompok", "Brainstorming", "Kumpul Komunitas"]
  },
  {
    level: 5,
    label: "Noisy",
    tagline: "Riuh & Penuh Energi",
    desc: "Lingkungan sangat ramai dan kurang disarankan bila Anda membutuhkan konsentrasi.",
    activities: ["Nongkrong Santai", "Acara Sosial"]
  }
];

const PILLARS = [
  {
    num: "01",
    title: "Penilaian Komunitas Nyata",
    desc: "Skor kebisingan 1–5 dikumpulkan dari pengunjung asli berdasarkan tanggal dan jam kunjungan, bukan klaim promosi."
  },
  {
    num: "02",
    title: "Selaras dengan Aktivitas",
    desc: "Setiap ruang dipetakan bersama fasilitas penting—Wi-Fi, stopkontak, AC, hingga kisaran harga yang transparan."
  },
  {
    num: "03",
    title: "Terbuka & Terverifikasi",
    desc: "Siapa pun dapat mengajukan ruang baru; kurator memverifikasi keaslian data dan mencegah duplikasi."
  }
];

const currentSpectrum = computed(
  () => SPECTRUM.find((item) => item.level === activeLevel.value) || SPECTRUM[1]
);

function handleSearch(customQuery) {
  const q = (typeof customQuery === "string" ? customQuery : searchQuery.value).trim();
  router.push(q ? { name: "explore", query: { q } } : { name: "explore" });
}

function exploreByNoise(level) {
  router.push({ name: "explore", query: { noise: String(level) } });
}

onMounted(async () => {
  initAutoplay();
  try {
    const res = await apiFetch("/places?limit=4");
    places.value = res.data || [];
  } catch (err) {
    loadError.value = err.message;
  } finally {
    loadingPlaces.value = false;
  }
});
</script>

<template>
  <div>
    <!-- Asymmetric 2-Column Editorial Hero -->
    <section class="hero-section">
      <div class="container hero-grid">
        <!-- Left Column: Manifesto & Capsule Search -->
        <div class="hero-copy">
          <h1>
            Ruang tenang bukan kebetulan, ia ditemukan bersama.
          </h1>
          <p class="hero-lead">
            Telusuri kafe, coworking space, dan perpustakaan melalui indeks kebisingan 1–5 dari pengalaman nyata komunitas sebelum Anda berangkat.
          </p>

          <form class="capsule-search" @submit.prevent="handleSearch()">
            <label for="home-search" class="sr-only">Cari nama ruang, area, atau kota</label>
            <svg class="search-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="1.8" />
              <path d="M20 20L16.5 16.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
            </svg>
            <input
              id="home-search"
              v-model="searchQuery"
              type="search"
              class="capsule-input"
              placeholder="Cari 'Kopi Sudut', area, atau kota..."
            />
            <BaseButton type="submit" variant="accent">Telusuri</BaseButton>
          </form>

          <div class="hero-meta-row">
            <div class="quick-tags">
              <span class="quick-label">Kebutuhan populer:</span>
              <button
                v-for="act in QUICK_ACTIVITIES"
                :key="act"
                type="button"
                class="tag-chip"
                @click="handleSearch(act)"
              >
                {{ act }}
              </button>
            </div>

            <button
              type="button"
              class="music-toggle"
              :class="{ active: isPlaying }"
              :aria-pressed="isPlaying"
              @click="toggleMusic"
            >
              <span class="music-bars" aria-hidden="true">
                <span></span><span></span><span></span>
              </span>
              <span>{{ isPlaying ? "Musik Latar: Aktif (Matikan)" : "Musik Latar: Mati (Putar)" }}</span>
            </button>
          </div>
        </div>

        <!-- Right Column: Interactive Acoustic Spectrum 1-5 -->
        <aside class="spectrum-panel" :class="`tone-${currentSpectrum.level}`" aria-label="Simulasi Spektrum Akustik">
          <div class="spectrum-top">
            <span class="spectrum-kicker">Indeks SuaraRuang · Skala 1–5</span>
            <span class="spectrum-readout tabular">Level 0{{ currentSpectrum.level }} / 05</span>
          </div>

          <!-- Interactive 5-Level Selector & Equalizer Bars -->
          <div class="spectrum-selector" role="tablist" aria-label="Pilih tingkat kebisingan">
            <button
              v-for="item in SPECTRUM"
              :key="item.level"
              type="button"
              role="tab"
              :aria-selected="activeLevel === item.level"
              class="level-btn"
              :class="{
                selected: activeLevel === item.level,
                lit: item.level <= activeLevel
              }"
              @click="activeLevel = item.level"
            >
              <span class="eq-pillar" :style="{ height: `${[10, 18, 28, 39, 52][item.level - 1]}px` }"></span>
              <span class="level-num tabular">0{{ item.level }}</span>
            </button>
          </div>

          <div class="spectrum-body">
            <div class="spectrum-title-row">
              <h2 class="spectrum-name">{{ currentSpectrum.label }}</h2>
              <span class="spectrum-sub">{{ currentSpectrum.tagline }}</span>
            </div>
            <p class="spectrum-desc">{{ currentSpectrum.desc }}</p>

            <div class="fit-list">
              <span v-for="fit in currentSpectrum.activities" :key="fit" class="fit-pill">
                {{ fit }}
              </span>
            </div>
          </div>

          <div class="spectrum-footer">
            <button type="button" class="spectrum-link" @click="exploreByNoise(currentSpectrum.level)">
              Cari ruang dengan suasana {{ currentSpectrum.label }} →
            </button>
          </div>
        </aside>
      </div>
    </section>

    <!-- Editorial 01 · 02 · 03 Methodology Hairline Strip -->
    <section class="pillars-wrap">
      <div class="container pillars-grid">
        <div v-for="pillar in PILLARS" :key="pillar.num" class="pillar-item">
          <span class="pillar-num serif">{{ pillar.num }}</span>
          <div>
            <h3>{{ pillar.title }}</h3>
            <p>{{ pillar.desc }}</p>
          </div>
        </div>
      </div>
    </section>

    <!-- Curated Places Directory -->
    <section class="directory-section container">
      <div class="section-header">
        <div>
          <span class="kicker">Pilihan Komunitas</span>
          <h2>Ruang Pilihan untuk Aktivitasmu</h2>
          <p>
            Jelajahi kafe, ruang baca, dan coworking space dengan informasi suasana serta tingkat kebisingan dari pengalaman pengunjung nyata.
          </p>
        </div>
        <RouterLink to="/explore">
          <BaseButton variant="secondary">Buka Katalog Lengkap</BaseButton>
        </RouterLink>
      </div>

      <p v-if="loadingPlaces" class="loading-note">Menyiapkan direktori ruang...</p>
      <div v-else-if="loadError" class="alert alert-error">{{ loadError }}</div>
      <EmptyState
        v-else-if="places.length === 0"
        title="Belum ada ruang yang dipublikasikan"
        description="Jadilah kontributor pertama yang mendaftarkan ruang belajar atau kafe favorit Anda."
      />
      <div v-else class="places-grid">
        <PlaceCard
          v-for="(place, idx) in places"
          :key="place.id"
          :place="place"
          :index="idx"
        />
      </div>
    </section>

    <!-- Deep Forest Editorial Callout -->
    <section class="container callout-section">
      <div class="editorial-callout">
        <div class="callout-copy">
          <span class="callout-kicker">Kontribusi Komunitas</span>
          <h2>Kenal sudut tenang yang belum tercatat di peta?</h2>
          <p>
            Daftarkan ruang favorit Anda atau bagikan catatan kebisingan berdasarkan jam kunjungan agar komunitas dapat memilih tempat dengan lebih bijak.
          </p>
        </div>
        <div class="callout-actions">
          <RouterLink to="/submit">
            <BaseButton variant="accent">Ajukan Tempat Baru</BaseButton>
          </RouterLink>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.hero-section {
  position: relative;
  padding: 68px 0 72px;
  border-bottom: 1px solid var(--color-border);
  background-image:
    linear-gradient(
      105deg,
      rgba(16, 36, 32, 0.84) 0%,
      rgba(22, 48, 43, 0.68) 55%,
      rgba(22, 48, 43, 0.46) 100%
    ),
    url("/images/hero-sanctuary.jpg");
  background-size: cover;
  background-position: center;
}

.hero-grid {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 40px;
  align-items: center;
}

.hero-copy {
  grid-column: span 7;
  min-width: 0;
}

h1 {
  margin: 0 0 18px;
  font-size: clamp(28px, 4.4vw, 54px);
  line-height: 1.12;
  font-weight: 600;
  color: #f6f4ef;
  overflow-wrap: break-word;
  text-shadow: 0 2px 16px rgba(10, 22, 19, 0.25);
}

.hero-lead {
  margin: 0 0 28px;
  max-width: 540px;
  font-size: 16.5px;
  color: rgba(246, 244, 239, 0.88);
}

.capsule-search {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 7px 7px 18px;
  background: var(--color-surface);
  border: 1px solid rgba(255, 255, 255, 0.7);
  border-radius: var(--radius-pill);
  box-shadow: 0 12px 30px rgba(10, 22, 19, 0.22);
  max-width: 540px;
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
}

.capsule-search:focus-within {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 4px rgba(22, 48, 43, 0.08);
}

.search-icon {
  color: var(--color-text-subtle);
  flex-shrink: 0;
}

.capsule-input {
  flex: 1 1 0%;
  width: 0;
  min-width: 0;
  border: none;
  background: transparent;
  padding: 8px 4px;
  font-size: 15px;
  color: var(--color-text);
}

.capsule-input:focus {
  outline: none;
}

.hero-meta-row {
  margin-top: 18px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 14px;
}

.quick-tags {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.music-toggle {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 7px 14px;
  border-radius: var(--radius-pill);
  border: 1px solid rgba(246, 244, 239, 0.36);
  background: rgba(16, 36, 32, 0.65);
  backdrop-filter: blur(8px);
  color: #f6f4ef;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.music-toggle:hover {
  background: rgba(246, 244, 239, 0.22);
  border-color: #ffffff;
}

.music-bars {
  display: inline-flex;
  align-items: flex-end;
  gap: 2.5px;
  height: 12px;
}

.music-bars span {
  width: 2.5px;
  height: 4px;
  border-radius: 2px;
  background: rgba(246, 244, 239, 0.6);
  transition: height 0.2s ease, background-color 0.2s ease;
}

.music-toggle.active .music-bars span {
  background: #a7f3d0;
  animation: eqPulse 1.1s ease-in-out infinite;
}

.music-toggle.active .music-bars span:nth-child(2) {
  animation-delay: 0.25s;
}

.music-toggle.active .music-bars span:nth-child(3) {
  animation-delay: 0.5s;
}

@keyframes eqPulse {
  0%, 100% { height: 4px; }
  50% { height: 12px; }
}

.quick-label {
  font-size: 12.5px;
  color: rgba(246, 244, 239, 0.78);
  margin-right: 4px;
}

.tag-chip {
  padding: 5px 12px;
  border-radius: var(--radius-pill);
  border: 1px solid rgba(246, 244, 239, 0.34);
  background: rgba(246, 244, 239, 0.14);
  backdrop-filter: blur(6px);
  color: #f6f4ef;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: border-color 0.15s ease, color 0.15s ease, background-color 0.15s ease;
}

.tag-chip:hover {
  border-color: #ffffff;
  color: #16302b;
  background: #f6f4ef;
}

/* Interactive Spectrum Card */
.spectrum-panel {
  grid-column: span 5;
  min-width: 0;
  background: var(--color-surface);
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-lg);
  padding: 26px;
  box-shadow: var(--shadow-md);
}

.spectrum-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--color-border);
  font-size: 11.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--color-text-subtle);
}

.spectrum-readout {
  color: var(--color-primary);
}

.spectrum-selector {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 10px;
  padding: 22px 0 18px;
  align-items: end;
}

.level-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  gap: 9px;
  height: 102px;
  padding: 12px 6px 10px;
  border-radius: 12px;
  border: 1px solid var(--color-border);
  background: var(--color-surface-paper);
  cursor: pointer;
  transition: border-color 0.16s ease, background-color 0.16s ease, transform 0.16s ease;
}

.level-btn:hover {
  border-color: var(--color-border-strong);
  transform: translateY(-2px);
}

.level-btn.selected {
  background: var(--color-surface);
  border-color: var(--color-primary);
  box-shadow: 0 4px 12px rgba(22, 48, 43, 0.08);
}

.eq-pillar {
  width: 8px;
  flex-shrink: 0;
  border-radius: 99px;
  background: var(--color-border-strong);
  transition: background-color 0.2s ease;
}

.tone-1 .level-btn.lit .eq-pillar { background: var(--noise-1-bar); }
.tone-2 .level-btn.lit .eq-pillar { background: var(--noise-2-bar); }
.tone-3 .level-btn.lit .eq-pillar { background: var(--noise-3-bar); }
.tone-4 .level-btn.lit .eq-pillar { background: var(--noise-4-bar); }
.tone-5 .level-btn.lit .eq-pillar { background: var(--noise-5-bar); }

.level-num {
  font-size: 11.5px;
  font-weight: 700;
  color: var(--color-text-muted);
}

.level-btn.selected .level-num {
  color: var(--color-text);
}

.spectrum-body {
  padding-top: 6px;
}

.spectrum-title-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.spectrum-name {
  margin: 0;
  font-size: 26px;
  color: var(--color-text);
}

.spectrum-sub {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--color-accent);
}

.spectrum-desc {
  margin: 8px 0 14px;
  font-size: 14px;
  color: var(--color-text-muted);
}

.fit-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.fit-pill {
  padding: 4px 10px;
  border-radius: var(--radius-pill);
  background: var(--color-surface-muted);
  color: var(--color-text);
  font-size: 12px;
  font-weight: 600;
}

.spectrum-footer {
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1px solid var(--color-border);
}

.spectrum-link {
  padding: 0;
  border: none;
  background: none;
  font-size: 13px;
  font-weight: 700;
  color: var(--color-primary);
  cursor: pointer;
}

.spectrum-link:hover {
  color: var(--color-accent);
}

/* Editorial 01 02 03 Strip */
.pillars-wrap {
  background: var(--color-surface-paper);
  border-bottom: 1px solid var(--color-border);
}

.pillars-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.pillar-item {
  display: flex;
  gap: 16px;
  padding: 32px 24px;
  border-right: 1px solid var(--color-border);
}

.pillar-item:first-child {
  padding-left: 0;
}

.pillar-item:last-child {
  border-right: none;
  padding-right: 0;
}

.pillar-num {
  font-style: italic;
  font-size: 24px;
  color: var(--color-accent);
  line-height: 1.1;
}

.pillar-item h3 {
  margin: 0 0 6px;
  font-size: 17px;
}

.pillar-item p {
  margin: 0;
  font-size: 13.5px;
  color: var(--color-text-muted);
}

/* Directory Section */
.directory-section {
  padding-top: 64px;
}

.section-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  flex-wrap: wrap;
  margin-bottom: 28px;
}

.section-header h2 {
  margin: 8px 0 6px;
  font-size: 32px;
}

.section-header p {
  margin: 0;
  max-width: 560px;
  font-size: 14.5px;
  color: var(--color-text-muted);
}

.places-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 24px;
}

.loading-note {
  font-size: 14px;
  color: var(--color-text-muted);
}

/* Deep Forest Editorial Callout */
.callout-section {
  padding-top: 64px;
}

.editorial-callout {
  background: var(--color-primary);
  color: #f6f4ef;
  border-radius: var(--radius-lg);
  padding: 40px 44px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 32px;
  flex-wrap: wrap;
}

.callout-copy {
  max-width: 600px;
}

.callout-kicker {
  display: inline-block;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.14em;
  color: #e8b49e;
  margin-bottom: 10px;
}

.editorial-callout h2 {
  margin: 0 0 10px;
  font-size: 30px;
  color: #ffffff;
}

.editorial-callout p {
  margin: 0;
  font-size: 15px;
  color: rgba(246, 244, 239, 0.8);
}

@media (max-width: 960px) {
  .hero-grid {
    grid-template-columns: minmax(0, 1fr);
    gap: 28px;
  }

  .hero-copy,
  .spectrum-panel {
    grid-column: auto;
  }

  .pillars-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .pillar-item {
    border-right: none;
    border-bottom: 1px solid var(--color-border);
    padding: 22px 0;
  }

  .pillar-item:last-child {
    border-bottom: none;
  }
}

@media (max-width: 640px) {
  .hero-section {
    padding: 28px 0 36px;
  }

  .hero-lead {
    font-size: 15px;
    margin-bottom: 22px;
  }

  .capsule-search {
    padding: 5px 5px 5px 14px;
    gap: 6px;
    max-width: 100%;
  }

  .capsule-input {
    font-size: 14px;
  }

  .capsule-search :deep(.btn) {
    padding: 9px 15px;
    font-size: 13px;
    flex-shrink: 0;
  }

  .spectrum-panel {
    padding: 18px;
  }

  .spectrum-selector {
    gap: 6px;
    padding: 16px 0 14px;
  }

  .level-btn {
    height: 102px;
    padding: 12px 4px 10px;
  }

  .directory-section,
  .callout-section {
    padding-top: 44px;
  }

  .section-header h2 {
    font-size: 26px;
  }

  .places-grid {
    grid-template-columns: minmax(0, 1fr);
    gap: 18px;
  }

  .editorial-callout {
    padding: 26px 20px;
    gap: 20px;
  }

  .editorial-callout h2 {
    font-size: 24px;
  }
}
</style>
