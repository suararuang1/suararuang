<script setup>
defineProps({
  title: {
    type: String,
    required: true
  },
  description: {
    type: String,
    default: ""
  }
});
</script>

<template>
  <div class="empty-state">
    <div class="wave-motif" aria-hidden="true">
      <span></span><span></span><span></span><span></span><span></span>
    </div>
    <h3>{{ title }}</h3>
    <p v-if="description">{{ description }}</p>
    <div v-if="$slots.action" class="empty-action">
      <slot name="action" />
    </div>
  </div>
</template>

<style scoped>
.empty-state {
  text-align: center;
  padding: 48px 28px;
  background: var(--color-surface-paper);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
}

.wave-motif {
  display: inline-flex;
  align-items: flex-end;
  gap: 4px;
  height: 22px;
  margin-bottom: 14px;
}

.wave-motif span {
  width: 3px;
  border-radius: 2px;
  background: var(--color-accent);
  opacity: 0.65;
}

.wave-motif span:nth-child(1) { height: 8px; }
.wave-motif span:nth-child(2) { height: 16px; }
.wave-motif span:nth-child(3) { height: 22px; }
.wave-motif span:nth-child(4) { height: 13px; }
.wave-motif span:nth-child(5) { height: 9px; }

h3 {
  margin: 0 0 8px;
  font-size: 22px;
  color: var(--color-text);
}

p {
  margin: 0 auto;
  max-width: 460px;
  font-size: 14.5px;
  color: var(--color-text-muted);
}

.empty-action {
  margin-top: 22px;
}
</style>
