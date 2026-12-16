<script setup>
import { computed, onMounted, ref, watch } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { apiFetch } from "../services/api.js";
import BaseButton from "../components/BaseButton.vue";
import PlaceCard from "../components/PlaceCard.vue";
import PlacesOverviewMap from "../components/PlacesOverviewMap.vue";
import EmptyState from "../components/EmptyState.vue";

const route = useRoute();
const router = useRouter();

const categories = ref([]);
const facilities = ref([]);
const locationsByCity = ref([]);

const places = ref([]);
const totalPlaces = ref(0);
const loading = ref(true);
const errorMessage = ref("");

const showMobileFilters = ref(false);
const viewMode = ref("grid"); // grid | map

// Filter state synced with URL query
const filters = ref({
  q: "",
  category: "",
  city: "",
  district: "",
  noise: "",
  priceRanges: [],
  facilities: [],
  sort: "relevance"
});

const NOISE_OPTIONS = [
  { value: "1", label: "Level 1 · Very Quiet" },
  { value: "2", label: "Maks. Level 2 · Quiet" },
  { value: "3", label: "Maks. Level 3 · Moderate" },
  { value: "4", label: "Maks. Level 4 · Lively" },
  { value: "5", label: "Semua hingga Level 5" }
];

const PRICE_OPTIONS = [
  { value: "free", label: "Gratis" },
  { value: "budget", label: "Terjangkau" },
  { value: "moderate", label: "Menengah" },
  { value: "expensive", label: "Premium" }
];

const availableDistricts = computed(() => {
  if (!filters.value.city) return [];
  const found = locationsByCity.value.find(
    (c) => c.city.toLowerCase() === filters.value.city.toLowerCase()
  );
  return found ? found.districts : [];
});

const activeFilterCount = computed(() => {
  let count = 0;
  if (filters.value.q) count++;
  if (filters.value.category) count++;
  if (filters.value.city) count++;
  if (filters.value.district) count++;
  if (filters.value.noise) count++;
  count += filters.value.priceRanges.length;
  count += filters.value.facilities.length;
  return count;
});

function syncFromRouteQuery() {
  const q = route.query;
  filters.value = {
    q: typeof q.q === "string" ? q.q : "",
    category: typeof q.category === "string" ? q.category : "",
    city: typeof q.city === "string" ? q.city : "",
    district: typeof q.district === "string" ? q.district : "",
    noise: typeof q.noise === "string" ? q.noise : "",
    priceRanges: typeof q.priceRange === "string" && q.priceRange ? q.priceRange.split(",") : [],
    facilities: typeof q.facilities === "string" && q.facilities ? q.facilities.split(",") : [],
    sort: typeof q.sort === "string" && q.sort ? q.sort : "relevance"
  };
}

function buildQueryObject() {
  const q = {};
  if (filters.value.q.trim()) q.q = filters.value.q.trim();
  if (filters.value.category) q.category = filters.value.category;
  if (filters.value.city) q.city = filters.value.city;
  if (filters.value.district) q.district = filters.value.district;
  if (filters.value.noise) q.noise = filters.value.noise;
  if (filters.value.priceRanges.length > 0) q.priceRange = filters.value.priceRanges.join(",");
  if (filters.value.facilities.length > 0) q.facilities = filters.value.facilities.join(",");
  if (filters.value.sort && filters.value.sort !== "relevance") q.sort = filters.value.sort;
  return q;
}

async function fetchPlaces() {
  loading.value = true;
  errorMessage.value = "";
  try {
    const params = new URLSearchParams({ limit: "50", ...buildQueryObject() });
    const res = await apiFetch(`/places?${params.toString()}`);
    places.value = res.data || [];
    totalPlaces.value = res.meta?.total ?? places.value.length;
  } catch (err) {
    errorMessage.value = err.message;
  } finally {
    loading.value = false;
  }
}

function applyFilters() {
  router.replace({ name: "explore", query: buildQueryObject() });
}

function resetFilters() {
  filters.value = {
    q: "",
    category: "",
    city: "",
    district: "",
    noise: "",
    priceRanges: [],
    facilities: [],
    sort: "relevance"
  };
  applyFilters();
}

function onCityChange() {
  filters.value.district = "";
  applyFilters();
}

async function loadMetadata() {
  try {
    const [catRes, facRes, locRes] = await Promise.all([
      apiFetch("/categories"),
      apiFetch("/facilities"),
      apiFetch("/locations")
    ]);
    categories.value = catRes.data || [];
    facilities.value = facRes.data || [];
    locationsByCity.value = locRes.data?.byCity || [];
  } catch {
    // Non-blocking metadata fallback
  }
}

watch(
  () => route.query,
  () => {
    syncFromRouteQuery();
    fetchPlaces();
  },
  { immediate: true }
);

onMounted(loadMetadata);
</script>

<template>
  <div>
    <!-- Editorial Banner Header -->
    <section class="explore-banner">
      <div class="container explore-head">
        <div class="head-copy">
          <span class="banner-kicker">Sistem Pencarian &amp; Filter</span>
          <h1>Jelajahi Ruang</h1>
          <p class="banner-sub">
            Saring tempat berdasarkan kategori, wilayah, fasilitas wajib, kisaran harga, hingga tingkat ketenangan komunitas.
          </p>
        </div>

        <RouterLink to="/submit">
          <BaseButton variant="accent">Ajukan Tempat Baru</BaseButton>
        </RouterLink>
      </div>
    </section>

    <section class="explore-page container">

    <div class="toolbar">
      <form class="search-form" @submit.prevent="applyFilters">
        <label for="exp-search" class="sr-only">Cari nama, alamat, atau kota</label>
        <input
          id="exp-search"
          v-model="filters.q"
          type="search"
          class="form-input"
          placeholder="Cari nama tempat, deskripsi, atau alamat..."
        />
        <BaseButton type="submit" variant="primary">Cari</BaseButton>
      </form>

      <div class="toolbar-controls">
        <button
          type="button"
          class="mobile-filter-btn"
          @click="showMobileFilters = !showMobileFilters"
        >
          Filter ({{ activeFilterCount }})
        </button>

        <select v-model="filters.sort" aria-label="Urutkan hasil" class="form-input sort-select" @change="applyFilters">
          <option value="relevance">Urutkan: Relevansi</option>
          <option value="quietest">Paling Tenang</option>
          <option value="popular">Paling Populer</option>
          <option value="newest">Terbaru</option>
        </select>

        <div class="view-toggle" role="group" aria-label="Mode tampilan">
          <button type="button" :class="{ active: viewMode === 'grid' }" @click="viewMode = 'grid'">
            Kartu
          </button>
          <button type="button" :class="{ active: viewMode === 'map' }" @click="viewMode = 'map'">
            Peta
          </button>
        </div>
      </div>
    </div>

    <!-- Main Two-Column Discovery Layout -->
    <div class="discovery-layout">
      <!-- Filter Sidebar -->
      <aside class="filter-sidebar" :class="{ open: showMobileFilters }">
        <div class="sidebar-head">
          <h2>Filter Ruang</h2>
          <button v-if="activeFilterCount > 0" type="button" class="reset-link" @click="resetFilters">
            Reset Semua
          </button>
        </div>

        <!-- Category -->
        <div class="filter-group">
          <label for="f-cat" class="filter-label">Kategori</label>
          <select id="f-cat" v-model="filters.category" class="form-input" @change="applyFilters">
            <option value="">Semua Kategori</option>
            <option v-for="cat in categories" :key="cat.id" :value="cat.slug">
              {{ cat.name }}
            </option>
          </select>
        </div>

        <!-- Location -->
        <div class="filter-group">
          <label for="f-city" class="filter-label">Kota</label>
          <select id="f-city" v-model="filters.city" class="form-input" @change="onCityChange">
            <option value="">Semua Kota</option>
            <option v-for="loc in locationsByCity" :key="loc.city" :value="loc.city">
              {{ loc.city }}
            </option>
          </select>
        </div>

        <div v-if="availableDistricts.length > 0" class="filter-group">
          <label for="f-district" class="filter-label">Wilayah / Kecamatan</label>
          <select id="f-district" v-model="filters.district" class="form-input" @change="applyFilters">
            <option value="">Semua Wilayah</option>
            <option v-for="dist in availableDistricts" :key="dist" :value="dist">
              {{ dist }}
            </option>
          </select>
        </div>

        <!-- Noise Level -->
        <div class="filter-group">
          <label for="f-noise" class="filter-label">Tingkat Kebisingan</label>
          <select id="f-noise" v-model="filters.noise" class="form-input" @change="applyFilters">
            <option value="">Semua (termasuk belum dinilai)</option>
            <option v-for="opt in NOISE_OPTIONS" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>
          <p v-if="filters.noise" class="filter-hint">
            Menampilkan tempat yang sudah memiliki rating komunitas sesuai level pilihan.
          </p>
        </div>

        <!-- Price Range -->
        <div class="filter-group">
          <span class="filter-label">Kisaran Harga</span>
          <div class="check-stack">
            <label v-for="opt in PRICE_OPTIONS" :key="opt.value" class="check-row">
              <input
                v-model="filters.priceRanges"
                type="checkbox"
                :value="opt.value"
                @change="applyFilters"
              />
              <span>{{ opt.label }}</span>
            </label>
          </div>
        </div>

        <!-- Facilities (AND Logic) -->
        <div class="filter-group">
          <span class="filter-label">Fasilitas (harus tersedia semua)</span>
          <div class="check-stack">
            <label v-for="fac in facilities" :key="fac.id" class="check-row">
              <input
                v-model="filters.facilities"
                type="checkbox"
                :value="fac.slug"
                @change="applyFilters"
              />
              <span>{{ fac.name }}</span>
            </label>
          </div>
        </div>
      </aside>

      <!-- Results Area -->
      <div class="results-col">
        <div class="results-meta">
          <span class="tabular">
            Menampilkan <strong>{{ places.length }}</strong> dari {{ totalPlaces }} ruang
          </span>
        </div>

        <p v-if="loading" class="status-text">Mencari ruang yang sesuai...</p>
        <div v-else-if="errorMessage" class="alert alert-error">{{ errorMessage }}</div>
        <EmptyState
          v-else-if="places.length === 0"
          title="Tidak ada ruang yang cocok dengan filter"
          description="Coba kurangi beberapa filter fasilitas, perluas batas kebisingan, atau reset pencarian Anda."
        >
          <template #action>
            <BaseButton variant="secondary" @click="resetFilters">Reset Filter</BaseButton>
          </template>
        </EmptyState>

        <PlacesOverviewMap v-else-if="viewMode === 'map'" :places="places" />

        <div v-else class="places-grid">
          <PlaceCard
            v-for="(place, idx) in places"
            :key="place.id"
            :place="place"
            :index="idx"
          />
        </div>
      </div>
    </div>
    </section>
  </div>
</template>

<style scoped>
.explore-banner {
  padding: 48px 0;
  border-bottom: 1px solid var(--color-border);
  background-image:
    linear-gradient(
      100deg,
      rgba(16, 36, 32, 0.86) 0%,
      rgba(22, 48, 43, 0.68) 60%,
      rgba(22, 48, 43, 0.45) 100%
    ),
    url("/images/explore-banner.jpg");
  background-size: cover;
  background-position: center;
}

.explore-page {
  padding: 28px 24px 64px;
}

.explore-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
}

.head-copy {
  max-width: 600px;
}

.banner-kicker {
  display: inline-block;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.14em;
  color: #e8b49e;
}

h1 {
  margin: 8px 0 8px;
  font-size: clamp(28px, 3.6vw, 40px);
  color: #f6f4ef;
}

.banner-sub {
  margin: 0;
  font-size: 15px;
  color: rgba(246, 244, 239, 0.88);
}

.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  padding: 14px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  margin-bottom: 24px;
}

.search-form {
  flex: 1 1 320px;
  display: flex;
  gap: 8px;
}

.toolbar-controls {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.sort-select {
  width: auto;
  min-width: 190px;
}

.view-toggle {
  display: inline-flex;
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-pill);
  overflow: hidden;
  background: var(--color-surface-paper);
}

.view-toggle button {
  padding: 9px 14px;
  border: none;
  background: transparent;
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text-muted);
  cursor: pointer;
}

.view-toggle button.active {
  background: var(--color-primary);
  color: #f6f4ef;
}

.mobile-filter-btn {
  display: none;
  padding: 10px 14px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border-strong);
  background: var(--color-surface-paper);
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
}

.discovery-layout {
  display: grid;
  grid-template-columns: 280px minmax(0, 1fr);
  gap: 28px;
  align-items: start;
}

.filter-sidebar {
  position: sticky;
  top: 92px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: 20px;
}

.sidebar-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 12px;
  margin-bottom: 16px;
  border-bottom: 1px solid var(--color-border);
}

.sidebar-head h2 {
  margin: 0;
  font-size: 19px;
}

.reset-link {
  border: none;
  background: none;
  padding: 0;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--color-accent);
  cursor: pointer;
}

.filter-group {
  margin-bottom: 18px;
}

.filter-group:last-child {
  margin-bottom: 0;
}

.filter-label {
  display: block;
  margin-bottom: 7px;
  font-size: 11.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--color-text-muted);
}

.filter-hint {
  margin: 6px 0 0;
  font-size: 12px;
  color: var(--color-text-subtle);
  line-height: 1.4;
}

.check-stack {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.check-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13.5px;
  cursor: pointer;
}

.results-col {
  min-width: 0;
}

.results-meta {
  margin-bottom: 14px;
  font-size: 13.5px;
  color: var(--color-text-muted);
}

.places-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.status-text {
  font-size: 14px;
  color: var(--color-text-muted);
}

@media (max-width: 960px) {
  .discovery-layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .mobile-filter-btn {
    display: inline-flex;
  }

  .filter-sidebar {
    display: none;
    position: static;
  }

  .filter-sidebar.open {
    display: block;
  }
}

@media (max-width: 640px) {
  .explore-banner {
    padding: 32px 0;
  }

  .explore-page {
    padding: 20px 16px 44px;
  }

  .places-grid {
    grid-template-columns: 1fr;
  }

  .sort-select {
    flex: 1;
    min-width: 140px;
  }
}
</style>
