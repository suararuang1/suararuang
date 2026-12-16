<script setup>
import { ref } from "vue";
import { RouterLink, useRouter } from "vue-router";
import { useAuthStore } from "../stores/auth.js";
import BaseButton from "./BaseButton.vue";

const authStore = useAuthStore();
const router = useRouter();
const mobileOpen = ref(false);

const ROLE_LABELS = {
  user: "Kontributor",
  place_owner: "Pemilik Ruang",
  admin: "Kurator Admin"
};

async function handleLogout() {
  await authStore.logout();
  mobileOpen.value = false;
  router.push("/");
}

function closeMenu() {
  mobileOpen.value = false;
}
</script>

<template>
  <header class="masthead-wrap">
    <div class="container masthead">
      <RouterLink to="/" class="brand" @click="closeMenu">
        <span class="brand-emblem" aria-hidden="true">
          <svg width="16" height="14" viewBox="0 0 16 14" fill="none">
            <rect x="1" y="5" width="2" height="5" rx="1" fill="currentColor" />
            <rect x="5" y="2" width="2" height="10" rx="1" fill="currentColor" />
            <rect x="9" y="4" width="2" height="7" rx="1" fill="currentColor" />
            <rect x="13" y="6" width="2" height="4" rx="1" fill="currentColor" />
          </svg>
        </span>
        <span class="brand-text">
          <span class="brand-wordmark serif">SuaraRuang</span>
          <span class="brand-sub">Indeks Akustik</span>
        </span>
      </RouterLink>

      <button
        type="button"
        class="menu-toggle"
        :aria-expanded="mobileOpen"
        aria-label="Toggle navigasi"
        @click="mobileOpen = !mobileOpen"
      >
        <span></span>
        <span></span>
        <span></span>
      </button>

      <nav class="nav-collapse" :class="{ open: mobileOpen }">
        <div class="nav-links">
          <RouterLink to="/" class="nav-link" @click="closeMenu">Beranda</RouterLink>
          <RouterLink to="/explore" class="nav-link" @click="closeMenu">Jelajahi Ruang</RouterLink>
          <RouterLink to="/submit" class="nav-link" @click="closeMenu">Ajukan Tempat</RouterLink>
          <RouterLink
            v-if="authStore.isAuthenticated"
            to="/favorites"
            class="nav-link"
            @click="closeMenu"
          >
            Favorit
          </RouterLink>
          <RouterLink
            v-if="authStore.user?.role === 'admin'"
            to="/admin/moderation"
            class="nav-link"
            @click="closeMenu"
          >
            Moderasi
          </RouterLink>
        </div>

        <div class="nav-actions">
          <template v-if="authStore.isAuthenticated">
            <RouterLink to="/profile" class="user-chip" @click="closeMenu">
              <span class="user-name">{{ authStore.user.name }}</span>
              <span class="role-pill">{{ ROLE_LABELS[authStore.user.role] || authStore.user.role }}</span>
            </RouterLink>
            <BaseButton variant="ghost" @click="handleLogout">Keluar</BaseButton>
          </template>
          <template v-else>
            <RouterLink to="/login" @click="closeMenu">
              <BaseButton variant="ghost">Masuk</BaseButton>
            </RouterLink>
            <RouterLink to="/register" @click="closeMenu">
              <BaseButton variant="primary">Daftar</BaseButton>
            </RouterLink>
          </template>
        </div>
      </nav>
    </div>
  </header>
</template>

<style scoped>
.masthead-wrap {
  position: sticky;
  top: 0;
  z-index: 50;
  background: rgba(246, 244, 239, 0.92);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--color-border);
}

.masthead {
  min-height: 74px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 28px;
  flex-wrap: wrap;
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 11px;
  color: var(--color-text);
}

.brand-emblem {
  width: 34px;
  height: 34px;
  border-radius: 9px;
  background: var(--color-primary);
  color: #f6f4ef;
  display: grid;
  place-items: center;
}

.brand-text {
  display: flex;
  flex-direction: column;
  line-height: 1.05;
}

.brand-wordmark {
  font-size: 21px;
  font-weight: 700;
  letter-spacing: -0.02em;
}

.brand-sub {
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.14em;
  color: var(--color-text-subtle);
  margin-top: 2px;
}

.menu-toggle {
  display: none;
  flex-direction: column;
  gap: 5px;
  padding: 8px;
  background: transparent;
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-sm);
  cursor: pointer;
}

.menu-toggle span {
  width: 20px;
  height: 1.8px;
  background: var(--color-text);
}

.nav-collapse {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
}

.nav-links {
  display: flex;
  align-items: center;
  gap: 24px;
  margin-left: 16px;
}

.nav-link {
  position: relative;
  padding: 6px 2px;
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text-muted);
  transition: color 0.16s ease;
}

.nav-link::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  bottom: -2px;
  height: 2px;
  background: var(--color-accent);
  transform: scaleX(0);
  transform-origin: left center;
  transition: transform 0.2s ease;
}

.nav-link:hover {
  color: var(--color-text);
}

.nav-link.router-link-exact-active {
  color: var(--color-text);
}

.nav-link.router-link-exact-active::after {
  transform: scaleX(1);
}

.nav-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.user-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 13px;
  border-radius: var(--radius-pill);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  font-size: 13px;
}

.user-name {
  font-weight: 600;
}

.role-pill {
  padding: 2px 8px;
  border-radius: var(--radius-pill);
  background: var(--color-primary-soft);
  color: var(--color-primary);
  font-size: 11px;
  font-weight: 700;
}

@media (max-width: 820px) {
  .masthead {
    min-height: 64px;
    gap: 12px;
  }

  .menu-toggle {
    display: flex;
  }

  .nav-collapse {
    display: none;
    width: 100%;
    flex-direction: column;
    align-items: stretch;
    padding: 14px 0 18px;
    border-top: 1px solid var(--color-border);
  }

  .nav-collapse.open {
    display: flex;
  }

  .nav-links {
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
    margin-left: 0;
  }

  .nav-actions {
    flex-direction: column;
    align-items: stretch;
    padding-top: 12px;
    border-top: 1px solid var(--color-border);
  }
}
</style>
