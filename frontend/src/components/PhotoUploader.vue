<script setup>
import { ref } from "vue";
import { apiFetch, resolveAssetUrl } from "../services/api.js";

const props = defineProps({
  modelValue: {
    type: Array,
    default: () => []
  },
  maxFiles: {
    type: Number,
    default: 6
  },
  label: {
    type: String,
    default: "Unggah Foto (JPG, PNG, WebP · maks. 3 MB/file)"
  }
});

const emit = defineEmits(["update:modelValue"]);

const uploading = ref(false);
const uploadError = ref("");
const fileInputRef = ref(null);

async function handleFileSelect(event) {
  const files = Array.from(event.target.files || []);
  if (files.length === 0) return;

  uploadError.value = "";
  const remaining = props.maxFiles - props.modelValue.length;
  if (remaining <= 0) {
    uploadError.value = `Maksimal ${props.maxFiles} foto.`;
    return;
  }

  const selected = files.slice(0, remaining);

  uploading.value = true;
  try {
    const uploadedUrls = [];
    // Unggah satu per satu agar aman terhadap batas payload 4.5 MB Vercel Serverless
    for (const file of selected) {
      const formData = new FormData();
      formData.append("photos", file);
      const res = await apiFetch("/uploads/photos", {
        method: "POST",
        body: formData
      });
      uploadedUrls.push(...(res.data?.urls || []));
    }
    emit("update:modelValue", [...props.modelValue, ...uploadedUrls]);
  } catch (err) {
    uploadError.value = err.message;
  } finally {
    uploading.value = false;
    if (fileInputRef.value) fileInputRef.value.value = "";
  }
}

function removePhoto(index) {
  const next = props.modelValue.filter((_, i) => i !== index);
  emit("update:modelValue", next);
}
</script>

<template>
  <div class="uploader-wrap">
    <span class="form-label">{{ label }}</span>

    <label class="dropzone" :class="{ disabled: uploading || modelValue.length >= maxFiles }">
      <input
        ref="fileInputRef"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        :multiple="maxFiles > 1"
        :disabled="uploading || modelValue.length >= maxFiles"
        class="sr-only"
        @change="handleFileSelect"
      />
      <span v-if="uploading">Mengunggah foto...</span>
      <span v-else-if="modelValue.length >= maxFiles">Batas {{ maxFiles }} foto tercapai</span>
      <span v-else>
        <strong>Pilih file foto</strong> dari perangkat Anda ({{ modelValue.length }}/{{ maxFiles }})
      </span>
    </label>

    <div v-if="uploadError" class="alert alert-error upload-err">{{ uploadError }}</div>

    <div v-if="modelValue.length > 0" class="preview-grid">
      <div v-for="(url, idx) in modelValue" :key="`${url}-${idx}`" class="preview-item">
        <img :src="resolveAssetUrl(url)" :alt="`Foto ${idx + 1}`" />
        <button
          type="button"
          class="remove-btn"
          aria-label="Hapus foto"
          @click="removePhoto(idx)"
        >
          ✕
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.uploader-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.dropzone {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 18px 16px;
  border: 1.5px dashed var(--color-border-strong);
  border-radius: var(--radius-sm);
  background: var(--color-surface-paper);
  color: var(--color-text-muted);
  font-size: 13.5px;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.dropzone:hover:not(.disabled) {
  border-color: var(--color-primary);
  background: var(--color-surface);
  color: var(--color-text);
}

.dropzone.disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.upload-err {
  margin: 0;
}

.preview-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
  gap: 10px;
}

.preview-item {
  position: relative;
  height: 84px;
  border-radius: var(--radius-sm);
  overflow: hidden;
  border: 1px solid var(--color-border);
}

.preview-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.remove-btn {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: none;
  background: rgba(23, 33, 30, 0.78);
  color: #ffffff;
  font-size: 11px;
  cursor: pointer;
  display: grid;
  place-items: center;
}
</style>
