<script setup>
import { computed, ref, watchEffect } from "vue";
import { resolveAssetUrl } from "../services/api.js";
import BaseButton from "../components/BaseButton.vue";
import PhotoUploader from "../components/PhotoUploader.vue";
import { useAuthStore } from "../stores/auth.js";

const authStore = useAuthStore();

const name = ref("");
const avatarList = ref([]);
const successMessage = ref("");
const errorMessage = ref("");

const currentAvatar = computed(() => avatarList.value[0] || "");

watchEffect(() => {
  if (authStore.user) {
    name.value = authStore.user.name;
    avatarList.value = authStore.user.avatarUrl ? [authStore.user.avatarUrl] : [];
  }
});

async function handleSave() {
  successMessage.value = "";
  errorMessage.value = "";
  try {
    await authStore.updateProfile({
      name: name.value,
      avatarUrl: currentAvatar.value
    });
    successMessage.value = "Profil berhasil diperbarui.";
  } catch (err) {
    errorMessage.value = err.message;
  }
}
</script>

<template>
  <section class="profile-page container">
    <div v-if="authStore.user" class="profile-card">
      <span class="kicker">Identitas Kontributor</span>
      <div class="profile-top">
        <img v-if="currentAvatar" :src="resolveAssetUrl(currentAvatar)" alt="Avatar" class="avatar-preview" />
        <div>
          <h1>Profil Saya</h1>
          <p class="profile-meta">
            {{ authStore.user.email }} · Peran: <strong>{{ authStore.user.role }}</strong>
          </p>
        </div>
      </div>

      <div v-if="successMessage" class="alert alert-success">{{ successMessage }}</div>
      <div v-if="errorMessage" class="alert alert-error">{{ errorMessage }}</div>

      <form @submit.prevent="handleSave">
        <div class="form-group">
          <label for="prof-name" class="form-label">Nama Lengkap</label>
          <input id="prof-name" v-model="name" type="text" class="form-input" minlength="2" required />
        </div>

        <div class="form-group">
          <PhotoUploader
            v-model="avatarList"
            :max-files="1"
            label="Foto Profil (opsional, unggah JPG/PNG/WebP)"
          />
        </div>

        <BaseButton type="submit" :disabled="authStore.loading">
          {{ authStore.loading ? "Menyimpan..." : "Simpan Perubahan" }}
        </BaseButton>
      </form>
    </div>
  </section>
</template>

<style scoped>
.profile-page {
  padding: 56px 24px;
  display: grid;
  place-items: center;
}

.profile-card {
  width: 100%;
  max-width: 560px;
  background: var(--color-surface);
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-md);
  padding: 36px;
  box-shadow: var(--shadow-sm);
}

.profile-top {
  display: flex;
  align-items: center;
  gap: 16px;
  margin: 10px 0 24px;
  padding-bottom: 18px;
  border-bottom: 1px solid var(--color-border);
}

.avatar-preview {
  width: 60px;
  height: 60px;
  border-radius: 50%;
  object-fit: cover;
  border: 1px solid var(--color-border-strong);
}

h1 {
  margin: 0 0 4px;
  font-size: 28px;
}

.profile-meta {
  margin: 0;
  font-size: 14px;
  color: var(--color-text-muted);
}

@media (max-width: 640px) {
  .profile-page {
    padding: 36px 16px;
  }

  .profile-card {
    padding: 24px 20px;
  }
}
</style>
