import { computed, ref } from "vue";
import { defineStore } from "pinia";
import { apiFetch } from "../services/api.js";

export const useAuthStore = defineStore("auth", () => {
  const user = ref(null);
  const initialized = ref(false);
  const loading = ref(false);

  const isAuthenticated = computed(() => Boolean(user.value));

  async function fetchMe() {
    if (initialized.value) return user.value;
    try {
      const res = await apiFetch("/auth/me");
      user.value = res.data.user;
    } catch {
      user.value = null;
    } finally {
      initialized.value = true;
    }
    return user.value;
  }

  async function login(credentials) {
    loading.value = true;
    try {
      const res = await apiFetch("/auth/login", {
        method: "POST",
        body: JSON.stringify(credentials)
      });
      user.value = res.data.user;
      initialized.value = true;
      return user.value;
    } finally {
      loading.value = false;
    }
  }

  async function register(payload) {
    loading.value = true;
    try {
      const res = await apiFetch("/auth/register", {
        method: "POST",
        body: JSON.stringify(payload)
      });
      user.value = res.data.user;
      initialized.value = true;
      return user.value;
    } finally {
      loading.value = false;
    }
  }

  async function logout() {
    loading.value = true;
    try {
      await apiFetch("/auth/logout", { method: "POST" });
    } finally {
      user.value = null;
      initialized.value = true;
      loading.value = false;
    }
  }

  async function updateProfile(payload) {
    loading.value = true;
    try {
      const res = await apiFetch("/users/me", {
        method: "PATCH",
        body: JSON.stringify(payload)
      });
      user.value = res.data.user;
      return user.value;
    } finally {
      loading.value = false;
    }
  }

  return {
    user,
    initialized,
    loading,
    isAuthenticated,
    fetchMe,
    login,
    register,
    logout,
    updateProfile
  };
});
