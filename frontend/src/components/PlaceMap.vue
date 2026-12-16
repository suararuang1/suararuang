<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const props = defineProps({
  latitude: {
    type: Number,
    default: null
  },
  longitude: {
    type: Number,
    default: null
  },
  label: {
    type: String,
    default: ""
  },
  interactive: {
    type: Boolean,
    default: false
  },
  height: {
    type: String,
    default: "280px"
  }
});

const emit = defineEmits(["update:latitude", "update:longitude"]);

const mapEl = ref(null);
let map = null;
let marker = null;

// Default center: Padang, Sumatera Barat
const DEFAULT_LAT = -0.947083;
const DEFAULT_LNG = 100.354278;

function createPinIcon() {
  return L.divIcon({
    className: "sr-map-pin",
    html: `<span style="display:block;width:18px;height:18px;border-radius:50%;background:#c85a32;border:3px solid #16302b;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></span>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9]
  });
}

function setMarker(lat, lng) {
  if (!map || !Number.isFinite(lat) || !Number.isFinite(lng)) return;

  if (!marker) {
    marker = L.marker([lat, lng], { icon: createPinIcon() }).addTo(map);
  } else {
    marker.setLatLng([lat, lng]);
  }

  if (props.label && !props.interactive) {
    marker.bindPopup(props.label);
  }
}

onMounted(() => {
  const hasCoords = Number.isFinite(props.latitude) && Number.isFinite(props.longitude);
  const centerLat = hasCoords ? props.latitude : DEFAULT_LAT;
  const centerLng = hasCoords ? props.longitude : DEFAULT_LNG;

  map = L.map(mapEl.value, {
    scrollWheelZoom: false
  }).setView([centerLat, centerLng], hasCoords ? 15 : 13);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(map);

  if (hasCoords) {
    setMarker(props.latitude, props.longitude);
  }

  if (props.interactive) {
    map.on("click", (e) => {
      const lat = Number(e.latlng.lat.toFixed(6));
      const lng = Number(e.latlng.lng.toFixed(6));
      setMarker(lat, lng);
      emit("update:latitude", lat);
      emit("update:longitude", lng);
    });
  }
});

watch(
  () => [props.latitude, props.longitude],
  ([lat, lng]) => {
    if (map && Number.isFinite(lat) && Number.isFinite(lng)) {
      setMarker(lat, lng);
      map.panTo([lat, lng]);
    }
  }
);

onBeforeUnmount(() => {
  if (map) {
    map.remove();
    map = null;
  }
});
</script>

<template>
  <div class="map-wrap">
    <div ref="mapEl" class="leaflet-container-box" :style="{ height }"></div>
    <p v-if="interactive" class="map-hint">
      Klik pada peta untuk menentukan titik koordinat lokasi secara otomatis.
    </p>
  </div>
</template>

<style scoped>
.map-wrap {
  width: 100%;
}

.leaflet-container-box {
  width: 100%;
  border-radius: var(--radius-md);
  border: 1px solid var(--color-border-strong);
  z-index: 1;
}

.map-hint {
  margin: 6px 0 0;
  font-size: 12.5px;
  color: var(--color-text-muted);
}
</style>
