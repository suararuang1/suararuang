<script setup>
import { ref, watchEffect } from "vue";
import BaseButton from "../components/BaseButton.vue";
import { useAuthStore } from "../stores/auth.js";

const authStore = useAuthStore();

const name = ref("");
const avatarUrl = ref("");
const successMessage = ref("");
const errorMessage = ref("");

watchEffect(() => {
  if (authStore.user) {
    name.value = authStore.user.name;
    avatarUrl.value = authStore.user.avatarUrl || "";
  }
});

async function handleSave() {
  successMessage.value = "";
  errorMessage.value = "";
  try {
    await authStore.updateProfile({
      name: name.value,
      avatarUrl: avatarUrl.value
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
      <h1>Profil Saya</h1>
      <p class="profile-meta">
        {{ authStore.user.email }} · Peran: <strong>{{ authStore.user.role }}</strong>
      </p>

      <div v-if="successMessage" class="alert alert-success">{{ successMessage }}</div>
      <div v-if="errorMessage" class="alert alert-error">{{ errorMessage }}</div>

      <form @submit.prevent="handleSave">
        <div class="form-group">
          <label for="prof-name" class="form-label">Nama Lengkap</label>
          <input id="prof-name" v-model="name" type="text" class="form-input" minlength="2" required />
        </div>

        <div class="form-group">
          <label for="prof-avatar" class="form-label">Tautan Foto Avatar (opsional)</label>
          <input
            id="prof-avatar"
            v-model="avatarUrl"
            type="url"
            class="form-input"
            placeholder="https://..."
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

h1 {
  margin: 10px 0 6px;
  font-size: 28px;
}

.profile-meta {
  margin: 0 0 26px;
  padding-bottom: 18px;
  border-bottom: 1px solid var(--color-border);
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
