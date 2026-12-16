<script setup>
import { onMounted, ref } from "vue";
import { RouterLink } from "vue-router";
import { apiFetch } from "../services/api.js";
import BaseButton from "../components/BaseButton.vue";
import EmptyState from "../components/EmptyState.vue";

const activeTab = ref("submissions");
const submissions = ref([]);
const claims = ref([]);
const reports = ref([]);
const reviewNotes = ref({});
const hideReviewFlags = ref({});
const loading = ref(true);
const actionMessage = ref("");
const errorMessage = ref("");

async function loadModerationQueue() {
  loading.value = true;
  errorMessage.value = "";
  try {
    const [subRes, claimRes, repRes] = await Promise.all([
      apiFetch("/place-submissions"),
      apiFetch("/place-claims"),
      apiFetch("/reports")
    ]);
    submissions.value = subRes.data || [];
    claims.value = claimRes.data || [];
    reports.value = repRes.data || [];
  } catch (err) {
    errorMessage.value = err.message;
  } finally {
    loading.value = false;
  }
}

async function reviewSubmission(id, status) {
  actionMessage.value = "";
  errorMessage.value = "";
  try {
    await apiFetch(`/place-submissions/${id}/review`, {
      method: "PATCH",
      body: JSON.stringify({
        status,
        reviewNote: reviewNotes.value[`sub-${id}`] || ""
      })
    });
    actionMessage.value = `Pengajuan tempat #${id} telah di-${status}.`;
    await loadModerationQueue();
  } catch (err) {
    errorMessage.value = err.message;
  }
}

async function reviewClaim(id, status) {
  actionMessage.value = "";
  errorMessage.value = "";
  try {
    await apiFetch(`/place-claims/${id}/review`, {
      method: "PATCH",
      body: JSON.stringify({
        status,
        reviewNote: reviewNotes.value[`claim-${id}`] || ""
      })
    });
    actionMessage.value = `Klaim kepemilikan #${id} telah di-${status}.`;
    await loadModerationQueue();
  } catch (err) {
    errorMessage.value = err.message;
  }
}

async function resolveReport(id, status) {
  actionMessage.value = "";
  errorMessage.value = "";
  try {
    await apiFetch(`/reports/${id}/resolve`, {
      method: "PATCH",
      body: JSON.stringify({
        status,
        resolutionNote: reviewNotes.value[`rep-${id}`] || "",
        hideReview: Boolean(hideReviewFlags.value[id])
      })
    });
    actionMessage.value = `Laporan #${id} telah diproses (${status}).`;
    await loadModerationQueue();
  } catch (err) {
    errorMessage.value = err.message;
  }
}

onMounted(loadModerationQueue);
</script>

<template>
  <section class="admin-page container">
    <div class="page-head">
      <span class="kicker">Kurator Admin</span>
      <h1>Moderasi &amp; Laporan Komunitas</h1>
      <p>Verifikasi tempat baru, klaim kepemilikan, serta laporan konten dari pengguna.</p>
    </div>

    <div class="tabs">
      <button
        type="button"
        class="tab-btn"
        :class="{ active: activeTab === 'submissions' }"
        @click="activeTab = 'submissions'"
      >
        Pengajuan Tempat ({{ submissions.filter((s) => s.status === "pending").length }} pending)
      </button>
      <button
        type="button"
        class="tab-btn"
        :class="{ active: activeTab === 'claims' }"
        @click="activeTab = 'claims'"
      >
        Klaim Pemilik ({{ claims.filter((c) => c.status === "pending").length }} pending)
      </button>
      <button
        type="button"
        class="tab-btn"
        :class="{ active: activeTab === 'reports' }"
        @click="activeTab = 'reports'"
      >
        Laporan Konten ({{ reports.filter((r) => r.status === "pending").length }} pending)
      </button>
    </div>

    <div v-if="actionMessage" class="alert alert-success">{{ actionMessage }}</div>
    <div v-if="errorMessage" class="alert alert-error">{{ errorMessage }}</div>
    <p v-if="loading" class="status-text">Memuat antrean moderasi...</p>

    <!-- Submissions Tab -->
    <div v-else-if="activeTab === 'submissions'" class="queue-list">
      <EmptyState v-if="submissions.length === 0" title="Belum ada pengajuan tempat" />
      <article v-for="sub in submissions" :key="sub.id" class="queue-card">
        <div class="queue-top">
          <div>
            <span class="status-badge" :class="`st-${sub.status}`">{{ sub.status }}</span>
            <h3>{{ sub.name }}</h3>
            <p class="meta">
              {{ sub.categoryName }} · {{ sub.address }}, {{ sub.city }} · Diajukan oleh {{ sub.submitterName }}
            </p>
          </div>
          <RouterLink v-if="sub.approvedPlaceId" :to="`/places/${sub.approvedPlaceId}`" class="place-link">
            Buka Tempat →
          </RouterLink>
        </div>

        <p v-if="sub.description" class="desc">{{ sub.description }}</p>

        <div v-if="sub.status === 'pending'" class="review-box">
          <input
            v-model="reviewNotes[`sub-${sub.id}`]"
            type="text"
            class="form-input"
            placeholder="Catatan verifikasi (opsional)..."
          />
          <div class="review-actions">
            <BaseButton variant="primary" @click="reviewSubmission(sub.id, 'approved')">Setujui</BaseButton>
            <BaseButton variant="secondary" @click="reviewSubmission(sub.id, 'rejected')">Tolak</BaseButton>
          </div>
        </div>
        <p v-else-if="sub.reviewNote" class="note-done">Catatan: {{ sub.reviewNote }}</p>
      </article>
    </div>

    <!-- Claims Tab -->
    <div v-else-if="activeTab === 'claims'" class="queue-list">
      <EmptyState v-if="claims.length === 0" title="Belum ada pengajuan klaim kepemilikan" />
      <article v-for="claim in claims" :key="claim.id" class="queue-card">
        <div class="queue-top">
          <div>
            <span class="status-badge" :class="`st-${claim.status}`">{{ claim.status }}</span>
            <h3>{{ claim.placeName }}</h3>
            <p class="meta">
              Pemohon: {{ claim.claimantName }} ({{ claim.claimantEmail }}) · Peran: {{ claim.businessRole }}
            </p>
          </div>
          <RouterLink :to="`/places/${claim.placeId}`" class="place-link">
            Lihat Tempat →
          </RouterLink>
        </div>

        <p class="desc"><strong>Bukti:</strong> {{ claim.proofNote }}</p>
        <p v-if="claim.proofUrl" class="meta">URL Bukti: {{ claim.proofUrl }}</p>

        <div v-if="claim.status === 'pending'" class="review-box">
          <input
            v-model="reviewNotes[`claim-${claim.id}`]"
            type="text"
            class="form-input"
            placeholder="Catatan verifikasi klaim (opsional)..."
          />
          <div class="review-actions">
            <BaseButton variant="primary" @click="reviewClaim(claim.id, 'approved')">Setujui Klaim</BaseButton>
            <BaseButton variant="secondary" @click="reviewClaim(claim.id, 'rejected')">Tolak</BaseButton>
          </div>
        </div>
        <p v-else-if="claim.reviewNote" class="note-done">Catatan: {{ claim.reviewNote }}</p>
      </article>
    </div>

    <!-- Reports Tab -->
    <div v-else class="queue-list">
      <EmptyState v-if="reports.length === 0" title="Belum ada laporan dari komunitas" />
      <article v-for="rep in reports" :key="rep.id" class="queue-card">
        <div class="queue-top">
          <div>
            <span class="status-badge" :class="`st-${rep.status}`">{{ rep.status }}</span>
            <h3>{{ rep.targetType === "place" ? "Laporan Tempat" : "Laporan Ulasan" }}: {{ rep.reason }}</h3>
            <p class="meta">
              Pelapor: {{ rep.reporterName }} · Target: "{{ rep.targetSummary }}"
            </p>
          </div>
          <RouterLink v-if="rep.relatedPlaceId" :to="`/places/${rep.relatedPlaceId}`" class="place-link">
            Lihat Tempat →
          </RouterLink>
        </div>

        <p v-if="rep.description" class="desc">{{ rep.description }}</p>

        <div v-if="rep.status === 'pending'" class="review-box">
          <input
            v-model="reviewNotes[`rep-${rep.id}`]"
            type="text"
            class="form-input"
            placeholder="Catatan penyelesaian laporan..."
          />
          <label v-if="rep.targetType === 'review'" class="hide-check">
            <input v-model="hideReviewFlags[rep.id]" type="checkbox" />
            <span>Sembunyikan ulasan</span>
          </label>
          <div class="review-actions">
            <BaseButton variant="primary" @click="resolveReport(rep.id, 'resolved')">Selesaikan</BaseButton>
            <BaseButton variant="secondary" @click="resolveReport(rep.id, 'dismissed')">Abaikan</BaseButton>
          </div>
        </div>
        <p v-else-if="rep.resolutionNote" class="note-done">Catatan: {{ rep.resolutionNote }}</p>
      </article>
    </div>
  </section>
</template>

<style scoped>
.admin-page {
  padding: 48px 24px 64px;
}

.page-head {
  margin-bottom: 24px;
}

h1 {
  margin: 10px 0 8px;
  font-size: 32px;
}

.page-head p {
  margin: 0;
  color: var(--color-text-muted);
}

.tabs {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 22px;
}

.tab-btn {
  padding: 9px 16px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--color-border-strong);
  background: var(--color-surface);
  color: var(--color-text-muted);
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
}

.tab-btn.active {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: #f6f4ef;
}

.queue-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.queue-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: 22px;
}

.queue-top {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.queue-top h3 {
  margin: 8px 0 4px;
  font-size: 20px;
}

.meta {
  margin: 0;
  font-size: 13px;
  color: var(--color-text-muted);
}

.desc {
  margin: 12px 0 0;
  font-size: 14px;
}

.place-link {
  font-size: 13px;
  font-weight: 700;
  color: var(--color-primary);
}

.review-box {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--color-border);
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.review-box .form-input {
  flex: 1;
  min-width: 220px;
}

.hide-check {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
}

.review-actions {
  display: flex;
  gap: 8px;
}

.status-badge {
  display: inline-block;
  padding: 2px 9px;
  border-radius: var(--radius-pill);
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
}

.st-pending { background: #fef7e0; color: #8a5a10; }
.st-approved,
.st-resolved { background: #e5f1eb; color: #15593c; }
.st-rejected,
.st-dismissed { background: #f9e6e5; color: #9e2823; }

.note-done {
  margin: 12px 0 0;
  font-size: 13px;
  color: var(--color-text-muted);
}

@media (max-width: 640px) {
  .admin-page {
    padding: 28px 16px 44px;
  }
}
</style>
