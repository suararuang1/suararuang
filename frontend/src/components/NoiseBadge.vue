<script setup>
import { computed } from "vue";

const props = defineProps({
  rating: {
    type: Number,
    default: null
  },
  count: {
    type: Number,
    default: 0
  }
});

const LEVELS = [
  { max: 1.5, level: 1, label: "Very Quiet" },
  { max: 2.5, level: 2, label: "Quiet" },
  { max: 3.5, level: 3, label: "Moderate" },
  { max: 4.5, level: 4, label: "Lively" },
  { max: 5.1, level: 5, label: "Noisy" }
];

const info = computed(() => {
  if (props.rating === null || props.rating === undefined || props.count === 0) {
    return { level: 0, label: "Belum dinilai", score: null };
  }
  const matched = LEVELS.find((item) => props.rating < item.max) || LEVELS[4];
  return {
    level: matched.level,
    label: matched.label,
    score: Number(props.rating).toFixed(1)
  };
});
</script>

<template>
  <span class="noise-eq" :class="`level-${info.level}`">
    <span class="bars" aria-hidden="true">
      <span
        v-for="bar in 5"
        :key="bar"
        class="bar"
        :class="{ active: bar <= info.level }"
      ></span>
    </span>
    <span class="eq-text tabular">
      <template v-if="info.score">
        <strong>{{ info.score }}</strong>
        <span class="sep">·</span>
        <span>{{ info.label }}</span>
        <span class="count">({{ count }})</span>
      </template>
      <template v-else>
        {{ info.label }}
      </template>
    </span>
  </span>
</template>

<style scoped>
.noise-eq {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 5px 11px;
  border-radius: var(--radius-pill);
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
}

.bars {
  display: inline-flex;
  align-items: flex-end;
  gap: 2px;
  height: 13px;
}

.bar {
  width: 2.5px;
  border-radius: 1.5px;
  background: rgba(23, 33, 30, 0.16);
  transition: background-color 0.2s ease;
}

.bar:nth-child(1) { height: 5px; }
.bar:nth-child(2) { height: 7px; }
.bar:nth-child(3) { height: 9px; }
.bar:nth-child(4) { height: 11px; }
.bar:nth-child(5) { height: 13px; }

.eq-text {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.sep,
.count {
  opacity: 0.72;
  font-weight: 500;
}

.level-0 {
  background: var(--color-surface-muted);
  color: var(--color-text-muted);
}

.level-1 {
  background: var(--noise-1-bg);
  color: var(--noise-1-ink);
}
.level-1 .bar.active { background: var(--noise-1-bar); }

.level-2 {
  background: var(--noise-2-bg);
  color: var(--noise-2-ink);
}
.level-2 .bar.active { background: var(--noise-2-bar); }

.level-3 {
  background: var(--noise-3-bg);
  color: var(--noise-3-ink);
}
.level-3 .bar.active { background: var(--noise-3-bar); }

.level-4 {
  background: var(--noise-4-bg);
  color: var(--noise-4-ink);
}
.level-4 .bar.active { background: var(--noise-4-bar); }

.level-5 {
  background: var(--noise-5-bg);
  color: var(--noise-5-ink);
}
.level-5 .bar.active { background: var(--noise-5-bar); }
</style>
