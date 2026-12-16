<script setup>
import { ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import BaseButton from "../components/BaseButton.vue";
import { useAuthStore } from "../stores/auth.js";

const authStore = useAuthStore();
const router = useRouter();
const route = useRoute();

const email = ref("");
const password = ref("");
const errorMessage = ref("");

async function handleSubmit() {
  errorMessage.value = "";
  try {
    await authStore.login({ email: email.value, password: password.value });
    const target = typeof route.query.redirect === "string" ? route.query.redirect : "/";
    router.push(target);
  } catch (err) {
    errorMessage.value = err.message;
  }
}
</script>

<template>
  <section class="auth-page container">
    <div class="auth-card">
      <span class="kicker">Akses Komunitas</span>
      <h1>Masuk ke SuaraRuang</h1>
      <p class="auth-sub">Bagikan catatan tingkat kebisingan dan simpan ruang favorit Anda.</p>

      <div v-if="errorMessage" class="alert alert-error">{{ errorMessage }}</div>

      <form @submit.prevent="handleSubmit">
        <div class="form-group">
          <label for="login-email" class="form-label">Alamat Email</label>
          <input
            id="login-email"
            v-model="email"
            type="email"
            class="form-input"
            placeholder="nama@email.com"
            required
          />
        </div>

        <div class="form-group">
          <label for="login-password" class="form-label">Password</label>
          <input
            id="login-password"
            v-model="password"
            type="password"
            class="form-input"
            placeholder="Masukkan password"
            required
          />
        </div>

        <BaseButton type="submit" block :disabled="authStore.loading">
          {{ authStore.loading ? "Memproses..." : "Masuk" }}
        </BaseButton>
      </form>

      <p class="auth-footer">
        Belum terdaftar sebagai kontributor? <RouterLink to="/register">Buat akun</RouterLink>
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
