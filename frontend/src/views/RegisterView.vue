<script setup>
import { ref } from "vue";
import { RouterLink, useRouter } from "vue-router";
import BaseButton from "../components/BaseButton.vue";
import { useAuthStore } from "../stores/auth.js";

const authStore = useAuthStore();
const router = useRouter();

const name = ref("");
const email = ref("");
const password = ref("");
const errorMessage = ref("");

async function handleSubmit() {
  errorMessage.value = "";
  try {
    await authStore.register({
      name: name.value,
      email: email.value,
      password: password.value
    });
    router.push("/");
  } catch (err) {
    errorMessage.value = err.message;
  }
}
</script>

<template>
  <section class="auth-page container">
    <div class="auth-card">
      <span class="kicker">Keanggotaan Komunitas</span>
      <h1>Daftar Kontributor</h1>
      <p class="auth-sub">Ikut menjaga akurasi indeks akustik ruang publik, kafe, dan coworking.</p>

      <div v-if="errorMessage" class="alert alert-error">{{ errorMessage }}</div>

      <form @submit.prevent="handleSubmit">
        <div class="form-group">
          <label for="reg-name" class="form-label">Nama Lengkap</label>
          <input
            id="reg-name"
            v-model="name"
            type="text"
            class="form-input"
            placeholder="Contoh: Nadia Putri"
            minlength="2"
            required
          />
        </div>

        <div class="form-group">
          <label for="reg-email" class="form-label">Alamat Email</label>
          <input
            id="reg-email"
            v-model="email"
            type="email"
            class="form-input"
            placeholder="nama@email.com"
            required
          />
        </div>

        <div class="form-group">
          <label for="reg-password" class="form-label">Password</label>
          <input
            id="reg-password"
            v-model="password"
            type="password"
            class="form-input"
            placeholder="Minimal 8 karakter"
            minlength="8"
            required
          />
        </div>

        <BaseButton type="submit" variant="accent" block :disabled="authStore.loading">
          {{ authStore.loading ? "Mendaftarkan..." : "Buat Akun Kontributor" }}
        </BaseButton>
      </form>

      <p class="auth-footer">
        Sudah memiliki akun? <RouterLink to="/login">Masuk di sini</RouterLink>
      </p>
    </div>
  </section>
</template>

<style scoped>
.auth-page {
  padding: 64px 24px;
  display: grid;
  place-items: center;
}

.auth-card {
  width: 100%;
  max-width: 448px;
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

.auth-sub {
  margin: 0 0 26px;
  font-size: 14px;
  color: var(--color-text-muted);
}

.auth-footer {
  margin: 22px 0 0;
  padding-top: 16px;
  border-top: 1px solid var(--color-border);
  text-align: center;
  font-size: 13.5px;
  color: var(--color-text-muted);
}

.auth-footer a {
  color: var(--color-accent);
  font-weight: 700;
}

@media (max-width: 640px) {
  .auth-page {
    padding: 36px 16px;
  }

  .auth-card {
    padding: 24px 20px;
  }
}
</style>
