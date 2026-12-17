import test, { after, before, describe } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import app from "../src/app.js";
import db from "../src/config/db.js";

let server;
let baseUrl;
let adminCookie = "";
let userCookie = "";
let otherCookie = "";
let adminId = null;
let userId = null;
let testCategoryId = null;
let testPlaceId = null;
let testSubId = null;
let testReviewId = null;
let uploadedFilePath = "";

const userEmail = `suite_user_${Date.now()}@suararuang.id`;
const otherEmail = `suite_other_${Date.now()}@suararuang.id`;

async function api(endpoint, { method = "GET", body, cookie } = {}) {
  const headers = {};
  if (!(body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }
  if (cookie) headers.Cookie = cookie;

  const res = await fetch(`${baseUrl}${endpoint}`, {
    method,
    headers,
    body: body ? (body instanceof FormData ? body : JSON.stringify(body)) : undefined
  });

  const data = await res.json().catch(() => null);
  const setCookie = res.headers.get("set-cookie");
  return { status: res.status, headers: res.headers, data, setCookie };
}

function cookieOf(setCookie) {
  return setCookie ? setCookie.split(";")[0] : "";
}

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });

  // Login seeded admin & register 2 isolated test users
  const adminRes = await api("/api/auth/login", {
    method: "POST",
    body: { email: "admin@suararuang.id", password: "Admin123!" }
  });
  assert.equal(adminRes.status, 200);
  adminCookie = cookieOf(adminRes.setCookie);
  adminId = adminRes.data.data.user.id;

  const userRes = await api("/api/auth/register", {
    method: "POST",
    body: { name: "Suite Tester", email: userEmail, password: "Password123!", role: "admin" }
  });
  assert.equal(userRes.status, 201);
  assert.equal(userRes.data.data.user.role, "user", "Register harus memaksa role = user");
  userCookie = cookieOf(userRes.setCookie);
  userId = userRes.data.data.user.id;

  const otherRes = await api("/api/auth/register", {
    method: "POST",
    body: { name: "Suite Other", email: otherEmail, password: "Password123!" }
  });
  assert.equal(otherRes.status, 201);
  otherCookie = cookieOf(otherRes.setCookie);
});

after(async () => {
  if (testPlaceId) {
    await db.query("DELETE FROM reports WHERE target_type = 'place' AND target_id = $1", [testPlaceId]);
    await db.query("DELETE FROM places WHERE id = $1", [testPlaceId]);
  }
  if (testSubId) {
    await db.query("DELETE FROM place_submissions WHERE id = $1", [testSubId]);
  }
  if (testCategoryId) {
    await db.query("DELETE FROM place_categories WHERE id = $1", [testCategoryId]);
  }
  await db.query("DELETE FROM users WHERE email = ANY($1::text[])", [[userEmail, otherEmail]]);

  if (uploadedFilePath) {
    const filename = path.basename(uploadedFilePath);
    await db.query("DELETE FROM uploaded_files WHERE filename = $1", [filename]);
  }

  await new Promise((resolve) => server.close(resolve));
  await db.end();
});

describe("SuaraRuang API Integration Suite", () => {
  test("Health check & security headers", async () => {
    const res = await api("/api/health");
    assert.equal(res.status, 200);
    assert.equal(res.data.data.database, "connected");
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.equal(res.headers.get("x-frame-options"), "DENY");
  });

  test("Auth & RBAC protection", async () => {
    const unauth = await api("/api/auth/me");
    assert.equal(unauth.status, 401);

    const dup = await api("/api/auth/register", {
      method: "POST",
      body: { name: "Dup", email: userEmail, password: "Password123!" }
    });
    assert.equal(dup.status, 409);

    const userListDenied = await api("/api/users", { cookie: userCookie });
    assert.equal(userListDenied.status, 403);

    const selfDemote = await api(`/api/users/${adminId}/role`, {
      method: "PATCH",
      cookie: adminCookie,
      body: { role: "user" }
    });
    assert.equal(selfDemote.status, 400);
  });

  test("Upload foto file PNG valid & tolak SVG", async () => {
    const badFd = new FormData();
    badFd.append("photos", new Blob(["<svg></svg>"], { type: "image/svg+xml" }), "xss.svg");
    const badRes = await api("/api/uploads/photos", {
      method: "POST",
      cookie: userCookie,
      body: badFd
    });
    assert.equal(badRes.status, 400);

    const pngBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82]);
    const okFd = new FormData();
    okFd.append("photos", new Blob([pngBytes], { type: "image/png" }), "spot.png");
    const okRes = await api("/api/uploads/photos", {
      method: "POST",
      cookie: userCookie,
      body: okFd
    });
    assert.equal(okRes.status, 201);
    uploadedFilePath = okRes.data.data.urls[0];
    assert.ok(uploadedFilePath.startsWith("/uploads/"));

    const staticRes = await fetch(`${baseUrl}${uploadedFilePath}`);
    assert.equal(staticRes.status, 200);
  });

  test("Duplicate detection, place submission, & admin approval transaction", async () => {
    const cats = await api("/api/categories");
    const facs = await api("/api/facilities");
    assert.equal(cats.status, 200);
    assert.equal(facs.status, 200);

    const dup = await api("/api/place-submissions", {
      method: "POST",
      cookie: otherCookie,
      body: {
        name: "Kopi Sudut",
        categoryId: cats.data.data[0].id,
        address: "Jl. Contoh No. 1, Padang",
        city: "Padang"
      }
    });
    assert.equal(dup.status, 409);
    assert.equal(dup.data.error.code, "DUPLICATE_DETECTED");

    const sub = await api("/api/place-submissions", {
      method: "POST",
      cookie: otherCookie,
      body: {
        name: `Ruang Suite ${Date.now()}`,
        categoryId: cats.data.data[0].id,
        description: "Ruang kerja tenang untuk pengujian otomatis.",
        address: "Jl. Suite Testing No. 88",
        city: "Padang",
        district: "Padang Barat",
        latitude: -0.945,
        longitude: 100.355,
        operatingHours: "08:00 - 21:00",
        priceRange: "budget",
        facilityIds: [facs.data.data[0].id],
        photoUrls: [uploadedFilePath]
      }
    });
    assert.equal(sub.status, 201);
    testSubId = sub.data.data.id;

    const approve = await api(`/api/place-submissions/${testSubId}/review`, {
      method: "PATCH",
      cookie: adminCookie,
      body: { status: "approved", reviewNote: "Terverifikasi" }
    });
    assert.equal(approve.status, 200);
    testPlaceId = approve.data.data.approvedPlaceId;
    assert.ok(Number.isInteger(testPlaceId));
  });

  test("Claim ownership & place owner management RBAC", async () => {
    const claim = await api("/api/place-claims", {
      method: "POST",
      cookie: userCookie,
      body: {
        placeId: testPlaceId,
        businessRole: "Pemilik",
        proofNote: "Dokumen bukti kepemilikan pengujian otomatis."
      }
    });
    assert.equal(claim.status, 201);

    const approve = await api(`/api/place-claims/${claim.data.data.id}/review`, {
      method: "PATCH",
      cookie: adminCookie,
      body: { status: "approved" }
    });
    assert.equal(approve.status, 200);

    const otherEdit = await api(`/api/places/${testPlaceId}`, {
      method: "PATCH",
      cookie: otherCookie,
      body: { description: "Edit ilegal" }
    });
    assert.equal(otherEdit.status, 403);

    const ownerEdit = await api(`/api/places/${testPlaceId}`, {
      method: "PATCH",
      cookie: userCookie,
      body: { operatingHours: "09:00 - 22:00" }
    });
    assert.equal(ownerEdit.status, 200);
  });

  test("Noise rating 1-5, anti-spam, owner block, & visit-time breakdown", async () => {
    const ownerRate = await api("/api/noise-ratings", {
      method: "POST",
      cookie: userCookie,
      body: {
        placeId: testPlaceId,
        rating: 1,
        visitDate: "2026-12-16",
        visitTime: "09:00",
        activity: "bekerja"
      }
    });
    assert.equal(ownerRate.status, 403);

    const r1 = await api("/api/noise-ratings", {
      method: "POST",
      cookie: otherCookie,
      body: {
        placeId: testPlaceId,
        rating: 1,
        visitDate: "2026-12-16",
        visitTime: "09:00",
        activity: "belajar"
      }
    });
    assert.equal(r1.status, 201);

    const dupVisit = await api("/api/noise-ratings", {
      method: "POST",
      cookie: otherCookie,
      body: {
        placeId: testPlaceId,
        rating: 3,
        visitDate: "2026-12-16",
        visitTime: "09:00",
        activity: "belajar"
      }
    });
    assert.equal(dupVisit.status, 409);

    const r2 = await api("/api/noise-ratings", {
      method: "POST",
      cookie: otherCookie,
      body: {
        placeId: testPlaceId,
        rating: 3,
        visitDate: "2026-12-16",
        visitTime: "10:30",
        activity: "membaca"
      }
    });
    assert.equal(r2.status, 201);

    const detail = await api(`/api/places/${testPlaceId}`);
    assert.equal(detail.data.data.avgNoiseRating, 2);
    const pagi = detail.data.data.visitTimeBreakdown.find((s) => s.slot === "pagi");
    assert.equal(pagi.sufficient, true);
    assert.equal(pagi.avgRating, 2);
  });

  test("Discovery filters, reviews, favorites, reports, & dashboards", async () => {
    const search = await api(`/api/places?noise=2&facilities=wifi`);
    assert.equal(search.status, 200);
    assert.ok(search.data.data.some((p) => p.id === testPlaceId));

    const rev = await api("/api/reviews", {
      method: "POST",
      cookie: otherCookie,
      body: { placeId: testPlaceId, comment: "Tempat sangat nyaman untuk bekerja." }
    });
    assert.equal(rev.status, 201);
    testReviewId = rev.data.data.id;

    const reply = await api(`/api/reviews/${testReviewId}/reply`, {
      method: "PATCH",
      cookie: userCookie,
      body: { reply: "Terima kasih atas ulasannya!" }
    });
    assert.equal(reply.status, 200);

    const fav = await api(`/api/favorites/${testPlaceId}`, {
      method: "POST",
      cookie: otherCookie
    });
    assert.equal(fav.status, 201);

    const rep = await api("/api/reports", {
      method: "POST",
      cookie: otherCookie,
      body: { targetType: "review", targetId: testReviewId, reason: "Uji moderasi" }
    });
    assert.equal(rep.status, 201);

    const resolve = await api(`/api/reports/${rep.data.data.id}/resolve`, {
      method: "PATCH",
      cookie: adminCookie,
      body: { status: "resolved", hideReview: true }
    });
    assert.equal(resolve.status, 200);

    const userDash = await api("/api/dashboard/user", { cookie: otherCookie });
    assert.equal(userDash.status, 200);
    assert.equal(userDash.data.data.summary.noiseRatingsCount, 2);

    const ownerDash = await api("/api/dashboard/owner", { cookie: userCookie });
    assert.equal(ownerDash.status, 200);
    assert.ok(ownerDash.data.data.ownedPlaces.some((p) => p.id === testPlaceId));

    const adminDash = await api("/api/dashboard/admin", { cookie: adminCookie });
    assert.equal(adminDash.status, 200);

    // Category create & delete check
    const newCat = await api("/api/categories", {
      method: "POST",
      cookie: adminCookie,
      body: { name: `Temp Cat ${Date.now()}` }
    });
    assert.equal(newCat.status, 201);
    testCategoryId = newCat.data.data.id;
  });

  test("Place promotion monetization, top-of-list priority, & admin revenue control", async () => {
    const pkgRes = await api("/api/promotions/packages");
    assert.equal(pkgRes.status, 200);
    assert.equal(pkgRes.data.data.packages.length, 3);

    // Non-owner ditolak (403)
    const deniedPromo = await api("/api/promotions", {
      method: "POST",
      cookie: otherCookie,
      body: {
        placeId: testPlaceId,
        packageCode: "starter_7d",
        promoText: "Promo tidak sah",
        paymentProofUrl: uploadedFilePath
      }
    });
    assert.equal(deniedPromo.status, 403);

    // Pemilik terverifikasi mengajukan paket Starter 7 Hari (Rp49.000)
    const createPromo = await api("/api/promotions", {
      method: "POST",
      cookie: userCookie,
      body: {
        placeId: testPlaceId,
        packageCode: "starter_7d",
        promoText: "Diskon 15% kopi pagi khusus komunitas SuaraRuang",
        paymentProofUrl: uploadedFilePath,
        paymentNote: "Transfer BCA Suite Tester"
      }
    });
    assert.equal(createPromo.status, 201);
    assert.equal(createPromo.data.data.status, "pending");
    const promoId = createPromo.data.data.id;

    // Cegah pengajuan ganda saat masih pending/aktif
    const dupPromo = await api("/api/promotions", {
      method: "POST",
      cookie: userCookie,
      body: {
        placeId: testPlaceId,
        packageCode: "growth_14d",
        paymentProofUrl: uploadedFilePath
      }
    });
    assert.equal(dupPromo.status, 409);

    // Admin menyetujui promosi -> langsung aktif tayang & tampil PALING ATAS
    const approvePromo = await api(`/api/promotions/${promoId}/review`, {
      method: "PATCH",
      cookie: adminCookie,
      body: { status: "approved", reviewNote: "Bukti transfer valid" }
    });
    assert.equal(approvePromo.status, 200);
    assert.equal(approvePromo.data.data.isActive, true);

    const topList = await api("/api/places");
    assert.equal(topList.status, 200);
    assert.equal(topList.data.data[0].id, testPlaceId, "Tempat yang dipromosikan wajib tampil paling atas");
    assert.equal(topList.data.data[0].isPromoted, true);
    assert.equal(topList.data.data[0].promoText, "Diskon 15% kopi pagi khusus komunitas SuaraRuang");

    // Pengurutan Paling Tenang tetap objektif tanpa rusak
    const quietList = await api("/api/places?sort=quietest");
    assert.equal(quietList.status, 200);

    // Statistik bisnis di Admin Console mencatat pendapatan Rp49.000+
    const adminDash = await api("/api/dashboard/admin", { cookie: adminCookie });
    assert.equal(adminDash.status, 200);
    assert.ok(adminDash.data.data.stats.totalPromotionRevenue >= 49000);
    assert.ok(adminDash.data.data.stats.activePromotions >= 1);

    // Admin menghentikan promosi lebih awal -> status isPromoted kembali false
    const stopRes = await api(`/api/promotions/${promoId}/stop`, {
      method: "PATCH",
      cookie: adminCookie,
      body: { reviewNote: "Selesai pengujian otomatis" }
    });
    assert.equal(stopRes.status, 200);

    const afterStopDetail = await api(`/api/places/${testPlaceId}`);
    assert.equal(afterStopDetail.status, 200);
    assert.equal(afterStopDetail.data.data.isPromoted, false);
  });
});
