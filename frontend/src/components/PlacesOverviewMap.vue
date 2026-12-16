<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const props = defineProps({
  places: {
    type: Array,
    default: () => []
  }
});

const router = useRouter();
const mapEl = ref(null);
let map = null;
let markersLayer = null;

function createPinIcon() {
  return L.divIcon({
    className: "sr-overview-pin",
    html: `<span style="display:block;width:16px;height:16px;border-radius:50%;background:#c85a32;border:2.5px solid #16302b;box-shadow:0 2px 6px rgba(0,0,0,0.3);"></span>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8]
  });
}

function buildPopupElement(place) {
  const wrap = document.createElement("div");
  wrap.style.minWidth = "180px";
  wrap.style.fontFamily = "Plus Jakarta Sans, sans-serif";

  const title = document.createElement("strong");
  title.textContent = place.name;
  title.style.display = "block";
  title.style.fontSize = "14px";
  title.style.marginBottom = "3px";

  const meta = document.createElement("div");
  meta.textContent = `${place.category?.name || "Tempat"} · ${place.district || place.city}`;
  meta.style.fontSize = "12px";
  meta.style.color = "#58635e";
  meta.style.marginBottom = "6px";

  const noise = document.createElement("div");
  noise.textContent =
    place.avgNoiseRating !== null && place.ratingCount > 0
      ? `Kebisingan: ${place.avgNoiseRating}/5 (${place.ratingCount} rating)`
      : "Kebisingan: Belum dinilai";
  noise.style.fontSize = "12px";
  noise.style.fontWeight = "600";
  noise.style.color = "#16302b";
  noise.style.marginBottom = "8px";

  const btn = document.createElement("button");
  btn.type = "button";
  btn.textContent = "Lihat Detail →";
  btn.style.background = "#16302b";
  btn.style.color = "#f6f4ef";
  btn.style.border = "none";
  btn.style.borderRadius = "999px";
  btn.style.padding = "5px 12px";
  btn.style.fontSize = "12px";
  btn.style.fontWeight = "600";
  btn.style.cursor = "pointer";
  btn.addEventListener("click", () => {
    router.push(`/places/${place.id}`);
  });

  wrap.append(title, meta, noise, btn);
  return wrap;
}

function renderMarkers() {
  if (!map || !markersLayer) return;
  markersLayer.clearLayers();

  const bounds = [];
  for (const place of props.places) {
    if (place.latitude === null || place.longitude === null) continue;
    const lat = Number(place.latitude);
    const lng = Number(place.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

    const marker = L.marker([lat, lng], { icon: createPinIcon() });
    marker.bindPopup(() => buildPopupElement(place));
    marker.addTo(markersLayer);
    bounds.push([lat, lng]);
  }

  if (bounds.length === 1) {
    map.setView(bounds[0], 15);
  } else if (bounds.length > 1) {
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
  } else {
    map.setView([-0.947083, 100.354278], 13);
  }
}

onMounted(() => {
  map = L.map(mapEl.value, { scrollWheelZoom: false }).setView([-0.947083, 100.354278], 13);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(map);

  markersLayer = L.layerGroup().addTo(map);
  renderMarkers();
});

watch(
  () => props.places,
  () => {
    renderMarkers();
  },
  { deep: true }
);

onBeforeUnmount(() => {
  if (map) {
    map.remove();
    map = null;
  }
});
</script>

<template>
  <div class="overview-map-wrap">
    <div ref="mapEl" class="overview-map"></div>
  </div>
</template>

<style scoped>
.overview-map-wrap {
  width: 100%;
}

.overview-map {
  width: 100%;
  height: 480px;
  border-radius: var(--radius-md);
  border: 1px solid var(--color-border-strong);
  z-index: 1;
}

@media (max-width: 640px) {
  .overview-map {
    height: 360px;
  }
}
</style>
