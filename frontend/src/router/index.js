import { createRouter, createWebHistory } from "vue-router";
import { useAuthStore } from "../stores/auth.js";
import HomeView from "../views/HomeView.vue";
import ExploreView from "../views/ExploreView.vue";
import PlaceDetailView from "../views/PlaceDetailView.vue";
import SubmitPlaceView from "../views/SubmitPlaceView.vue";
import FavoritesView from "../views/FavoritesView.vue";
import AdminModerationView from "../views/AdminModerationView.vue";
import LoginView from "../views/LoginView.vue";
import RegisterView from "../views/RegisterView.vue";
import ProfileView from "../views/ProfileView.vue";

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: "/", name: "home", component: HomeView },
    { path: "/explore", name: "explore", component: ExploreView },
    { path: "/places/:id", name: "place-detail", component: PlaceDetailView },
    {
      path: "/submit",
      name: "submit",
      component: SubmitPlaceView,
      meta: { requiresAuth: true }
    },
    {
      path: "/favorites",
      name: "favorites",
      component: FavoritesView,
      meta: { requiresAuth: true }
    },
    {
      path: "/admin/moderation",
      name: "admin-moderation",
      component: AdminModerationView,
      meta: { requiresAuth: true, requiresAdmin: true }
    },
    {
      path: "/login",
      name: "login",
      component: LoginView,
      meta: { guestOnly: true }
    },
    {
      path: "/register",
      name: "register",
      component: RegisterView,
      meta: { guestOnly: true }
    },
    {
      path: "/profile",
      name: "profile",
      component: ProfileView,
      meta: { requiresAuth: true }
    }
  ]
});

router.beforeEach(async (to) => {
  const authStore = useAuthStore();
  if (!authStore.initialized) {
    await authStore.fetchMe();
  }

  if (to.meta.requiresAuth && !authStore.isAuthenticated) {
    return { name: "login", query: { redirect: to.fullPath } };
  }

  if (to.meta.requiresAdmin && authStore.user?.role !== "admin") {
    return { name: "home" };
  }

  if (to.meta.guestOnly && authStore.isAuthenticated) {
    return { name: "home" };
  }

  return true;
});

export default router;
