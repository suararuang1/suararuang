<script setup>
import { computed } from "vue";
import { RouterLink } from "vue-router";
import { resolveAssetUrl } from "../services/api.js";
import NoiseBadge from "./NoiseBadge.vue";

const props = defineProps({
  place: {
    type: Object,
    required: true
  },
  index: {
    type: Number,
    default: null
  }
});

const PRICE_LABELS = {
  free: "Gratis",
  budget: "Terjangkau",
  moderate: "Menengah",
  expensive: "Premium"
};

const categorySlug = computed(() => props.place.category?.slug || "umum");
const indexLabel = computed(() => {
  const num = props.index !== null ? props.index + 1 : props.place.id;
  return `No. ${String(num).padStart(2, "0")}`;
});
const priceLabel = computed(() => PRICE_LABELS[props.place.priceRange] || props.place.priceRange);
const visibleFacilities = computed(() => (props.place.facilities || []).slice(0, 3));
const remainingFacilities = computed(() => Math.max(0, (props.place.facilities || []).length - 3));
</script>

<template>
  <RouterLink :to="`/places/${place.id}`" class="place-card" :class="{ 'is-promoted': place.isPromoted }">
    <div class="card-cover" :class="`cover-${categorySlug}`">
      <img v-if="place.primaryPhoto" :src="resolveAssetUrl(place.primaryPhoto)" :alt="place.name" />

      <!-- Bespoke Architectural & Acoustic SVG Cover Artwork -->
      <svg
        v-else
        class="cover-art"
        viewBox="0 0 400 220"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <!-- Subtle architectural grid lines -->
        <line x1="0" y1="176" x2="400" y2="176" stroke="currentColor" stroke-opacity="0.14" />
        <line x1="68" y1="0" x2="68" y2="220" stroke="currentColor" stroke-opacity="0.08" />
        <line x1="332" y1="0" x2="332" y2="220" stroke="currentColor" stroke-opacity="0.08" />

        <!-- Kafe: Ceramic vessel & concentric acoustic ripples -->
        <g v-if="categorySlug === 'kafe'">
          <circle cx="200" cy="112" r="76" stroke="currentColor" stroke-opacity="0.14" stroke-dasharray="3 4" />
          <circle cx="200" cy="112" r="52" stroke="currentColor" stroke-opacity="0.22" />
          <path d="M172 104H224V124C224 138.359 212.359 150 198 150C183.641 150 172 138.359 172 124V104Z" stroke="currentColor" stroke-width="1.6" />
          <path d="M224 110H232C237.523 110 242 114.477 242 120C242 125.523 237.523 130 232 130H224" stroke="currentColor" stroke-width="1.6" />
          <path d="M190 88C190 82 195 80 195 74" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
          <path d="M206 88C206 82 211 80 211 74" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
        </g>

        <!-- Coworking Space: Acoustic baffles & modular studio desk -->
        <g v-else-if="categorySlug === 'coworking-space'">
          <rect x="126" y="56" width="148" height="92" rx="6" stroke="currentColor" stroke-opacity="0.22" />
          <line x1="150" y1="42" x2="150" y2="86" stroke="currentColor" stroke-width="1.6" />
          <line x1="175" y1="42" x2="175" y2="96" stroke="currentColor" stroke-width="1.6" />
          <line x1="200" y1="42" x2="200" y2="78" stroke="currentColor" stroke-width="1.6" />
          <line x1="225" y1="42" x2="225" y2="96" stroke="currentColor" stroke-width="1.6" />
          <line x1="250" y1="42" x2="250" y2="86" stroke="currentColor" stroke-width="1.6" />
          <path d="M148 148H252M164 148V176M236 148V176" stroke="currentColor" stroke-width="1.6" />
        </g>

        <!-- Perpustakaan: Reading sanctuary arch & quiet book spines -->
        <g v-else-if="categorySlug === 'perpustakaan'">
          <path d="M144 176V98C144 67.0721 169.072 42 200 42C230.928 42 256 67.0721 256 98V176" stroke="currentColor" stroke-width="1.6" />
          <rect x="168" y="114" width="14" height="62" stroke="currentColor" stroke-width="1.4" />
          <rect x="186" y="102" width="16" height="74" stroke="currentColor" stroke-width="1.4" />
          <rect x="206" y="120" width="18" height="56" stroke="currentColor" stroke-width="1.4" />
          <circle cx="200" cy="76" r="10" stroke="currentColor" stroke-opacity="0.35" />
        </g>

        <!-- Ruang Publik / Default: Open pavilion & soft breeze wave -->
        <g v-else>
          <path d="M116 142C144 126 172 126 200 142C228 158 256 158 284 142" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
          <path d="M132 116C156 102 180 102 204 116C228 130 252 130 276 116" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.4" stroke-linecap="round" />
          <circle cx="200" cy="78" r="22" stroke="currentColor" stroke-width="1.5" />
        </g>
      </svg>

      <div class="cover-top">
        <div class="cover-tags">
          <span class="category-tag">{{ place.category?.name || "Ruang" }}</span>
          <span v-if="place.isPromoted" class="promoted-tag">★ Dipromosikan</span>
        </div>
        <span class="editorial-index serif">{{ indexLabel }}</span>
      </div>
    </div>

    <div class="card-body">
      <div class="card-meta-top">
        <NoiseBadge :rating="place.avgNoiseRating" :count="place.ratingCount" />
        <span class="price-tier">{{ priceLabel }}</span>
      </div>

      <h3 class="place-title">{{ place.name }}</h3>

      <p class="place-location">
        <span>{{ place.district ? `${place.district}, ` : "" }}{{ place.city }}</span>
      </p>

      <p class="place-desc">{{ place.description }}</p>

      <div v-if="place.isPromoted && place.promoText" class="promo-ribbon">
        <span class="promo-ribbon-kicker">Promo Pemilik</span>
        <p>{{ place.promoText }}</p>
      </div>

      <div class="card-divider"></div>

      <div class="card-footer">
        <div class="facilities">
          <span v-for="fac in visibleFacilities" :key="fac.slug" class="facility-tag">
            {{ fac.name }}
          </span>
          <span v-if="remainingFacilities > 0" class="facility-more tabular">
            +{{ remainingFacilities }}
          </span>
        </div>
        <span class="hours tabular">{{ place.operatingHours }}</span>
      </div>
    </div>
  </RouterLink>
</template>

<style scoped>
.place-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  overflow: hidden;
  transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
}

.place-card:hover {
  transform: translateY(-3px);
  border-color: var(--color-border-strong);
  box-shadow: var(--shadow-md);
}

.place-card.is-promoted {
  border-color: rgba(200, 90, 50, 0.45);
  box-shadow: 0 10px 26px rgba(200, 90, 50, 0.08);
}

.place-card.is-promoted:hover {
  border-color: var(--color-accent);
  box-shadow: 0 14px 32px rgba(200, 90, 50, 0.14);
}

.card-cover {
  position: relative;
  height: 176px;
  overflow: hidden;
  border-bottom: 1px solid var(--color-border);
  color: var(--color-primary);
  background: #ece7dc;
}

.cover-kafe {
  background: linear-gradient(145deg, #efe8dc 0%, #e5dac7 100%);
  color: #5c341d;
}

.cover-coworking-space {
  background: linear-gradient(145deg, #e5ece8 0%, #d4e0da 100%);
  color: #16302b;
}

.cover-perpustakaan {
  background: linear-gradient(145deg, #eceae2 0%, #dedad0 100%);
  color: #2f3a36;
}

.card-cover img,
.cover-art {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cover-top {
  position: absolute;
  top: 14px;
  left: 14px;
  right: 14px;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  pointer-events: none;
}

.cover-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.promoted-tag {
  padding: 4px 10px;
  border-radius: var(--radius-pill);
  background: var(--color-accent);
  color: #fbfaf7;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.03em;
  box-shadow: 0 4px 12px rgba(22, 48, 43, 0.18);
}

.category-tag {
  padding: 4px 11px;
  border-radius: var(--radius-pill);
  background: rgba(251, 250, 247, 0.92);
  border: 1px solid rgba(22, 48, 43, 0.1);
  color: var(--color-text);
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.03em;
}

.editorial-index {
  font-style: italic;
  font-size: 13px;
  color: currentColor;
  opacity: 0.75;
  background: rgba(251, 250, 247, 0.75);
  padding: 2px 9px;
  border-radius: var(--radius-pill);
}

.card-body {
  display: flex;
  flex-direction: column;
  flex: 1;
  padding: 20px;
}

.card-meta-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.price-tier {
  font-size: 11.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--color-text-subtle);
}

.place-title {
  margin: 0 0 4px;
  font-size: 21px;
  line-height: 1.25;
  color: var(--color-text);
}

.place-location {
  margin: 0 0 10px;
  font-size: 13px;
  font-weight: 500;
  color: var(--color-accent);
}

.place-desc {
  margin: 0 0 16px;
  font-size: 14px;
  color: var(--color-text-muted);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.promo-ribbon {
  margin: 0 0 14px;
  padding: 9px 12px;
  border-radius: var(--radius-sm);
  background: #fdf3ee;
  border: 1px solid rgba(200, 90, 50, 0.28);
}

.promo-ribbon-kicker {
  display: block;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--color-accent);
  margin-bottom: 2px;
}

.promo-ribbon p {
  margin: 0;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--color-text);
  line-height: 1.4;
}

.card-divider {
  margin-top: auto;
  border-top: 1px solid var(--color-border);
  padding-top: 13px;
}

.card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.facilities {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.facility-tag {
  font-size: 11.5px;
  font-weight: 500;
  padding: 3px 9px;
  border-radius: 6px;
  background: var(--color-surface-paper);
  border: 1px solid var(--color-border);
  color: var(--color-text-muted);
}

.facility-more {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--color-text-subtle);
  align-self: center;
}

.hours {
  font-size: 12px;
  font-weight: 600;
  color: var(--color-primary);
}
</style>
