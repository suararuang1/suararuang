import { Router } from "express";
import db from "../config/db.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { ensurePromotionsTable } from "../utils/ensure-promotions.js";
import { isValidPhotoRef } from "../utils/validators.js";

const router = Router();

export const PROMOTION_PACKAGES = [
  {
    code: "starter_7d",
    name: "Starter · 7 Hari",
    durationDays: 7,
    priceIdr: 49000,
    description: "Tampil paling atas di Beranda & Jelajahi Ruang selama 7 hari + pita promo khusus."
  },
  {
    code: "growth_14d",
    name: "Growth · 14 Hari",
    durationDays: 14,
    priceIdr: 89000,
    description: "Prioritas utama selama 2 minggu untuk kampanye diskon atau jam belajar baru."
  },
  {
    code: "spotlight_30d",
    name: "Spotlight · 30 Hari",
    durationDays: 30,
    priceIdr: 149000,
    description: "Visibilitas penuh selama 1 bulan penuh dengan penghematan biaya terbaik."
  }
];

const PACKAGE_MAP = Object.fromEntries(PROMOTION_PACKAGES.map((p) => [p.code, p]));

function validationError(res, message, status = 400, code = "VALIDATION_ERROR") {
  return res.status(status).json({
    success: false,
    error: { code, message }
  });
}

function formatPromotion(row) {
  const now = Date.now();
  const endsAtMs = row.ends_at ? new Date(row.ends_at).getTime() : null;
  const isActive = row.status === "approved" && endsAtMs !== null && endsAtMs > now;

  return {
    id: row.id,
    placeId: row.place_id,
    placeName: row.place_name || undefined,
    ownerId: row.owner_id,
    ownerName: row.owner_name || undefined,
    ownerEmail: row.owner_email || undefined,
    packageCode: row.package_code,
    packageName: row.package_name,
    durationDays: row.duration_days,
    priceIdr: row.price_idr,
    promoText: row.promo_text,
    paymentProofUrl: row.payment_proof_url,
    paymentNote: row.payment_note,
    status: row.status,
    isActive,
    reviewNote: row.review_note,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    createdAt: row.created_at,
    reviewedAt: row.reviewed_at
  };
}

// GET /api/promotions/packages — daftar paket promosi resmi & informasi pembayaran
router.get("/packages", (req, res) => {
  return res.status(200).json({
    success: true,
    data: {
      packages: PROMOTION_PACKAGES,
      paymentInstruction: "Transfer sesuai nominal paket ke BCA 1234567890 a.n. PT SuaraRuang Digital lalu unggah foto bukti pembayaran."
    }
  });
});

// POST /api/promotions — pemilik tempat terverifikasi mengajukan promosi
router.post("/", authenticate, authorize("place_owner", "admin"), async (req, res, next) => {
  try {
    await ensurePromotionsTable();

    const {
      placeId,
      packageCode,
      promoText = "",
      paymentProofUrl,
      paymentNote = ""
    } = req.body ?? {};

    const pId = Number(placeId);
    if (!Number.isInteger(pId) || pId <= 0) {
      return validationError(res, "Tempat wajib dipilih.");
    }

    const pkg = PACKAGE_MAP[packageCode];
    if (!pkg) {
      return validationError(res, "Paket promosi tidak valid.");
    }

    if (typeof promoText !== "string" || promoText.trim().length > 160) {
      return validationError(res, "Teks penawaran promo maksimal 160 karakter.");
    }

    if (!isValidPhotoRef(paymentProofUrl)) {
      return validationError(res, "Foto bukti pembayaran wajib diunggah.");
    }

    if (typeof paymentNote !== "string" || paymentNote.trim().length > 255) {
      return validationError(res, "Catatan pembayaran maksimal 255 karakter.");
    }

    const { rows: placeRows } = await db.query(
      "SELECT id, name, owner_id FROM places WHERE id = $1",
      [pId]
    );
    if (placeRows.length === 0) {
      return validationError(res, "Tempat tidak ditemukan.", 404, "PLACE_NOT_FOUND");
    }

    const isOwner = placeRows[0].owner_id === req.user.id;
    const isAdmin = req.user.role === "admin";
    if (!isOwner && !isAdmin) {
      return validationError(
        res,
        "Anda hanya dapat mempromosikan tempat yang kepemilikannya sudah terverifikasi atas akun Anda.",
        403,
        "FORBIDDEN"
      );
    }

    const existing = await db.query(
      `SELECT id, status
       FROM place_promotions
       WHERE place_id = $1
         AND (status = 'pending' OR (status = 'approved' AND ends_at > CURRENT_TIMESTAMP))
       LIMIT 1`,
      [pId]
    );
    if (existing.rowCount > 0) {
      return validationError(
        res,
        "Tempat ini sudah memiliki pengajuan promosi yang sedang menunggu verifikasi atau masih aktif berjalan.",
        409,
        "PROMOTION_ALREADY_ACTIVE_OR_PENDING"
      );
    }

    const { rows } = await db.query(
      `INSERT INTO place_promotions
        (place_id, owner_id, package_code, package_name, duration_days, price_idr, promo_text, payment_proof_url, payment_note)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        pId,
        req.user.id,
        pkg.code,
        pkg.name,
        pkg.durationDays,
        pkg.priceIdr,
        promoText.trim(),
        paymentProofUrl.trim(),
        paymentNote.trim()
      ]
    );

    return res.status(201).json({
      success: true,
      data: formatPromotion({ ...rows[0], place_name: placeRows[0].name })
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/promotions/mine — daftar promosi milik Place Owner yang sedang login
router.get("/mine", authenticate, authorize("place_owner", "admin"), async (req, res, next) => {
  try {
    await ensurePromotionsTable();

    const { rows } = await db.query(
      `SELECT pp.*, p.name AS place_name
       FROM place_promotions pp
       JOIN places p ON p.id = pp.place_id
       WHERE pp.owner_id = $1
       ORDER BY pp.created_at DESC`,
      [req.user.id]
    );

    const data = rows.map(formatPromotion);
    return res.status(200).json({
      success: true,
      data,
      meta: { jumlah: data.length }
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/promotions — daftar seluruh promosi untuk Admin Console
router.get("/", authenticate, authorize("admin"), async (req, res, next) => {
  try {
    await ensurePromotionsTable();

    const { rows } = await db.query(
      `SELECT pp.*, p.name AS place_name, u.name AS owner_name, u.email AS owner_email
       FROM place_promotions pp
       JOIN places p ON p.id = pp.place_id
       JOIN users u ON u.id = pp.owner_id
       ORDER BY
         CASE pp.status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END,
         pp.created_at DESC`
    );

    const data = rows.map(formatPromotion);
    return res.status(200).json({
      success: true,
      data,
      meta: { jumlah: data.length }
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/promotions/:id/review — Admin menyetujui atau menolak pengajuan promosi
router.patch("/:id/review", authenticate, authorize("admin"), async (req, res, next) => {
  const promoId = Number(req.params.id);
  if (!Number.isInteger(promoId) || promoId <= 0) {
    return validationError(res, "Pengajuan promosi tidak ditemukan.", 404, "PROMOTION_NOT_FOUND");
  }

  const { status, reviewNote = "" } = req.body ?? {};
  if (!["approved", "rejected"].includes(status)) {
    return validationError(res, "Status review harus 'approved' atau 'rejected'.");
  }

  await ensurePromotionsTable();
  const client = await db.connect();

  try {
    await client.query("BEGIN");

    const { rows: promoRows } = await client.query(
      "SELECT * FROM place_promotions WHERE id = $1 FOR UPDATE",
      [promoId]
    );
    if (promoRows.length === 0) {
      await client.query("ROLLBACK");
      return validationError(res, "Pengajuan promosi tidak ditemukan.", 404, "PROMOTION_NOT_FOUND");
    }

    const promo = promoRows[0];
    if (promo.status !== "pending") {
      await client.query("ROLLBACK");
      return validationError(res, "Pengajuan promosi ini sudah pernah diproses.", 409, "ALREADY_REVIEWED");
    }

    let updatedRows;
    if (status === "approved") {
      const resUpdate = await client.query(
        `UPDATE place_promotions
         SET status = 'approved',
             review_note = $1,
             reviewed_by = $2,
             reviewed_at = CURRENT_TIMESTAMP,
             starts_at = CURRENT_TIMESTAMP,
             ends_at = CURRENT_TIMESTAMP + make_interval(days => duration_days)
         WHERE id = $3
         RETURNING *`,
        [String(reviewNote || "").trim(), req.user.id, promoId]
      );
      updatedRows = resUpdate.rows;
    } else {
      const resUpdate = await client.query(
        `UPDATE place_promotions
         SET status = 'rejected',
             review_note = $1,
             reviewed_by = $2,
             reviewed_at = CURRENT_TIMESTAMP
         WHERE id = $3
         RETURNING *`,
        [String(reviewNote || "").trim(), req.user.id, promoId]
      );
      updatedRows = resUpdate.rows;
    }

    await client.query("COMMIT");

    return res.status(200).json({
      success: true,
      data: formatPromotion(updatedRows[0])
    });
  } catch (err) {
    await client.query("ROLLBACK");
    next(err);
  } finally {
    client.release();
  }
});

// PATCH /api/promotions/:id/stop — Admin menghentikan promosi aktif lebih awal
router.patch("/:id/stop", authenticate, authorize("admin"), async (req, res, next) => {
  try {
    await ensurePromotionsTable();

    const promoId = Number(req.params.id);
    if (!Number.isInteger(promoId) || promoId <= 0) {
      return validationError(res, "Promosi tidak ditemukan.", 404, "PROMOTION_NOT_FOUND");
    }

    const { reviewNote = "Dihentikan oleh admin." } = req.body ?? {};

    const { rows } = await db.query(
      `UPDATE place_promotions
       SET status = 'stopped',
           ends_at = CURRENT_TIMESTAMP,
           review_note = $1,
           reviewed_by = $2,
           reviewed_at = CURRENT_TIMESTAMP
       WHERE id = $3 AND status = 'approved'
       RETURNING *`,
      [String(reviewNote || "Dihentikan oleh admin.").trim(), req.user.id, promoId]
    );

    if (rows.length === 0) {
      return validationError(res, "Promosi aktif tidak ditemukan.", 404, "PROMOTION_NOT_FOUND");
    }

    return res.status(200).json({
      success: true,
      data: formatPromotion(rows[0])
    });
  } catch (err) {
    next(err);
  }
});

export default router;
