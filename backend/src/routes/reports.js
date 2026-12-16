import { Router } from "express";
import db from "../config/db.js";
import { authenticate, authorize } from "../middleware/auth.js";

const router = Router();
const VALID_TARGETS = ["place", "review"];

function validationError(res, message, status = 400, code = "VALIDATION_ERROR") {
  return res.status(status).json({
    success: false,
    error: { code, message }
  });
}

// POST /api/reports — melaporkan informasi tempat atau ulasan bermasalah
router.post("/", authenticate, async (req, res, next) => {
  try {
    const { targetType, targetId, reason, description = "" } = req.body ?? {};

    if (!VALID_TARGETS.includes(targetType)) {
      return validationError(res, "targetType harus 'place' atau 'review'.");
    }

    const tId = Number(targetId);
    if (!Number.isInteger(tId) || tId <= 0) {
      return validationError(res, "targetId tidak valid.", 404, "TARGET_NOT_FOUND");
    }

    if (typeof reason !== "string" || reason.trim().length < 3 || reason.trim().length > 120) {
      return validationError(res, "Alasan laporan wajib diisi (3–120 karakter).");
    }

    if (typeof description !== "string" || description.trim().length > 500) {
      return validationError(res, "Deskripsi laporan maksimal 500 karakter.");
    }

    const tableName = targetType === "place" ? "places" : "reviews";
    const targetCheck = await db.query(`SELECT id FROM ${tableName} WHERE id = $1`, [tId]);
    if (targetCheck.rowCount === 0) {
      return validationError(res, "Target laporan tidak ditemukan.", 404, "TARGET_NOT_FOUND");
    }

    const { rows } = await db.query(
      `INSERT INTO reports (reporter_id, target_type, target_id, reason, description)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [req.user.id, targetType, tId, reason.trim(), description.trim()]
    );

    const r = rows[0];
    return res.status(201).json({
      success: true,
      data: {
        id: r.id,
        reporterId: r.reporter_id,
        targetType: r.target_type,
        targetId: r.target_id,
        reason: r.reason,
        description: r.description,
        status: r.status,
        createdAt: r.created_at
      }
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/reports — daftar laporan untuk moderasi admin
router.get("/", authenticate, authorize("admin"), async (req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT
         rp.*,
         u.name AS reporter_name,
         p.name AS place_name,
         rv.comment AS review_comment,
         rv.place_id AS review_place_id,
         rv.is_hidden AS review_is_hidden
       FROM reports rp
       JOIN users u ON u.id = rp.reporter_id
       LEFT JOIN places p ON rp.target_type = 'place' AND p.id = rp.target_id
       LEFT JOIN reviews rv ON rp.target_type = 'review' AND rv.id = rp.target_id
       ORDER BY
         CASE rp.status WHEN 'pending' THEN 0 ELSE 1 END,
         rp.created_at DESC`
    );

    const data = rows.map((r) => ({
      id: r.id,
      reporterId: r.reporter_id,
      reporterName: r.reporter_name,
      targetType: r.target_type,
      targetId: r.target_id,
      targetSummary:
        r.target_type === "place"
          ? r.place_name || `Tempat #${r.target_id}`
          : r.review_comment || `Ulasan #${r.target_id}`,
      relatedPlaceId: r.target_type === "place" ? r.target_id : r.review_place_id,
      reviewIsHidden: r.target_type === "review" ? r.review_is_hidden : null,
      reason: r.reason,
      description: r.description,
      status: r.status,
      resolutionNote: r.resolution_note,
      createdAt: r.created_at,
      resolvedAt: r.resolved_at
    }));

    return res.status(200).json({
      success: true,
      data,
      meta: { jumlah: data.length }
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/reports/:id/resolve — admin memproses laporan (opsional menyembunyikan ulasan)
router.patch("/:id/resolve", authenticate, authorize("admin"), async (req, res, next) => {
  const reportId = Number(req.params.id);
  if (!Number.isInteger(reportId) || reportId <= 0) {
    return validationError(res, "Laporan tidak ditemukan.", 404, "REPORT_NOT_FOUND");
  }

  const { status, resolutionNote = "", hideReview = false } = req.body ?? {};
  if (!["resolved", "dismissed"].includes(status)) {
    return validationError(res, "Status harus 'resolved' atau 'dismissed'.");
  }

  const client = await db.connect();
  try {
    await client.query("BEGIN");

    const { rows: repRows } = await client.query(
      "SELECT * FROM reports WHERE id = $1 FOR UPDATE",
      [reportId]
    );
    if (repRows.length === 0) {
      await client.query("ROLLBACK");
      return validationError(res, "Laporan tidak ditemukan.", 404, "REPORT_NOT_FOUND");
    }

    const rep = repRows[0];
    if (rep.status !== "pending") {
      await client.query("ROLLBACK");
      return validationError(res, "Laporan ini sudah diproses sebelumnya.", 409, "ALREADY_RESOLVED");
    }

    if (status === "resolved" && hideReview && rep.target_type === "review") {
      await client.query(
        "UPDATE reviews SET is_hidden = TRUE, updated_at = CURRENT_TIMESTAMP WHERE id = $1",
        [rep.target_id]
      );
    }

    const { rows: updated } = await client.query(
      `UPDATE reports
       SET status = $1,
           resolution_note = $2,
           handled_by = $3,
           resolved_at = CURRENT_TIMESTAMP
       WHERE id = $4
       RETURNING *`,
      [status, String(resolutionNote || "").trim(), req.user.id, reportId]
    );

    await client.query("COMMIT");

    return res.status(200).json({
      success: true,
      data: {
        id: updated[0].id,
        status: updated[0].status,
        resolutionNote: updated[0].resolution_note,
        resolvedAt: updated[0].resolved_at
      }
    });
  } catch (err) {
    await client.query("ROLLBACK");
    next(err);
  } finally {
    client.release();
  }
});

export default router;
