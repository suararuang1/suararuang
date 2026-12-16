import { Router } from "express";
import db from "../config/db.js";
import { authenticate, authorize } from "../middleware/auth.js";

const router = Router();

function validationError(res, message, status = 400, code = "VALIDATION_ERROR") {
  return res.status(status).json({
    success: false,
    error: { code, message }
  });
}

function isValidOptionalUrl(str) {
  if (!str || typeof str !== "string" || !str.trim()) return true;
  try {
    const parsed = new URL(str.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function formatClaim(row) {
  return {
    id: row.id,
    placeId: row.place_id,
    placeName: row.place_name || undefined,
    userId: row.user_id,
    claimantName: row.claimant_name || undefined,
    claimantEmail: row.claimant_email || undefined,
    businessRole: row.business_role,
    proofNote: row.proof_note,
    proofUrl: row.proof_url,
    status: row.status,
    reviewNote: row.review_note,
    createdAt: row.created_at,
    reviewedAt: row.reviewed_at
  };
}

// POST /api/place-claims — mengajukan klaim kepemilikan tempat
router.post("/", authenticate, async (req, res, next) => {
  try {
    const { placeId, businessRole, proofNote, proofUrl = "" } = req.body ?? {};
    const id = Number(placeId);

    if (!Number.isInteger(id) || id <= 0) {
      return validationError(res, "ID tempat tidak valid.");
    }

    if (typeof businessRole !== "string" || businessRole.trim().length < 2 || businessRole.trim().length > 100) {
      return validationError(res, "Jabatan/peran Anda di tempat usaha wajib diisi (2–100 karakter).");
    }

    if (typeof proofNote !== "string" || proofNote.trim().length < 10) {
      return validationError(res, "Keterangan bukti kepemilikan minimal 10 karakter.");
    }

    if (!isValidOptionalUrl(proofUrl)) {
      return validationError(res, "URL bukti pendukung tidak valid (gunakan http:// atau https://).");
    }

    const { rows: placeRows } = await db.query(
      "SELECT id, owner_id FROM places WHERE id = $1",
      [id]
    );
    if (placeRows.length === 0) {
      return validationError(res, "Tempat tidak ditemukan.", 404, "PLACE_NOT_FOUND");
    }

    if (placeRows[0].owner_id !== null) {
      return validationError(res, "Tempat ini sudah memiliki pemilik terverifikasi.", 409, "ALREADY_CLAIMED");
    }

    const existing = await db.query(
      "SELECT id FROM place_claims WHERE place_id = $1 AND user_id = $2 AND status = 'pending'",
      [id, req.user.id]
    );
    if (existing.rowCount > 0) {
      return validationError(
        res,
        "Anda sudah memiliki pengajuan klaim yang sedang menunggu verifikasi untuk tempat ini.",
        409,
        "CLAIM_PENDING"
      );
    }

    const { rows } = await db.query(
      `INSERT INTO place_claims (place_id, user_id, business_role, proof_note, proof_url)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [id, req.user.id, businessRole.trim(), proofNote.trim(), String(proofUrl || "").trim()]
    );

    return res.status(201).json({
      success: true,
      data: formatClaim(rows[0])
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/place-claims/mine — daftar klaim milik user yang sedang login
router.get("/mine", authenticate, async (req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT pc.*, p.name AS place_name
       FROM place_claims pc
       JOIN places p ON p.id = pc.place_id
       WHERE pc.user_id = $1
       ORDER BY pc.created_at DESC`,
      [req.user.id]
    );

    const data = rows.map(formatClaim);
    return res.status(200).json({
      success: true,
      data,
      meta: { jumlah: data.length }
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/place-claims — daftar klaim untuk admin
router.get("/", authenticate, authorize("admin"), async (req, res, next) => {
  try {
    const status = typeof req.query.status === "string" ? req.query.status.trim() : "";
    const params = [];
    let where = "";

    if (["pending", "approved", "rejected"].includes(status)) {
      params.push(status);
      where = `WHERE pc.status = $1`;
    }

    const { rows } = await db.query(
      `SELECT pc.*, p.name AS place_name, u.name AS claimant_name, u.email AS claimant_email
       FROM place_claims pc
       JOIN places p ON p.id = pc.place_id
       JOIN users u ON u.id = pc.user_id
       ${where}
       ORDER BY
         CASE pc.status WHEN 'pending' THEN 0 ELSE 1 END,
         pc.created_at DESC`,
      params
    );

    const data = rows.map(formatClaim);
    return res.status(200).json({
      success: true,
      data,
      meta: { jumlah: data.length }
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/place-claims/:id/review — admin verifikasi klaim dalam transaksi SQL
router.patch("/:id/review", authenticate, authorize("admin"), async (req, res, next) => {
  const claimId = Number(req.params.id);
  if (!Number.isInteger(claimId) || claimId <= 0) {
    return validationError(res, "ID klaim tidak valid.", 404, "CLAIM_NOT_FOUND");
  }

  const { status, reviewNote = "" } = req.body ?? {};
  if (!["approved", "rejected"].includes(status)) {
    return validationError(res, "Status review harus 'approved' atau 'rejected'.");
  }

  const client = await db.connect();
  try {
    await client.query("BEGIN");

    const { rows: claimRows } = await client.query(
      "SELECT * FROM place_claims WHERE id = $1 FOR UPDATE",
      [claimId]
    );
    if (claimRows.length === 0) {
      await client.query("ROLLBACK");
      return validationError(res, "Pengajuan klaim tidak ditemukan.", 404, "CLAIM_NOT_FOUND");
    }

    const claim = claimRows[0];
    if (claim.status !== "pending") {
      await client.query("ROLLBACK");
      return validationError(res, "Klaim ini sudah pernah diproses.", 409, "ALREADY_REVIEWED");
    }

    if (status === "approved") {
      const { rows: placeRows } = await client.query(
        "SELECT id, owner_id FROM places WHERE id = $1 FOR UPDATE",
        [claim.place_id]
      );
      if (placeRows.length === 0) {
        await client.query("ROLLBACK");
        return validationError(res, "Tempat terkait tidak ditemukan.", 404, "PLACE_NOT_FOUND");
      }
      if (placeRows[0].owner_id !== null) {
        await client.query("ROLLBACK");
        return validationError(res, "Tempat ini sudah memiliki pemilik terverifikasi.", 409, "ALREADY_CLAIMED");
      }

      await client.query(
        "UPDATE places SET owner_id = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2",
        [claim.user_id, claim.place_id]
      );

      // Naikkan role menjadi place_owner hanya jika saat ini masih 'user' (jangan turunkan 'admin')
      await client.query(
        "UPDATE users SET role = 'place_owner', updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND role = 'user'",
        [claim.user_id]
      );

      // Tolak klaim pending lain pada tempat yang sama secara otomatis
      await client.query(
        `UPDATE place_claims
         SET status = 'rejected',
             review_note = 'Klaim lain untuk tempat ini telah disetujui.',
             reviewed_by = $1,
             reviewed_at = CURRENT_TIMESTAMP
         WHERE place_id = $2 AND id <> $3 AND status = 'pending'`,
        [req.user.id, claim.place_id, claimId]
      );
    }

    const { rows: updatedRows } = await client.query(
      `UPDATE place_claims
       SET status = $1,
           review_note = $2,
           reviewed_by = $3,
           reviewed_at = CURRENT_TIMESTAMP
       WHERE id = $4
       RETURNING *`,
      [status, String(reviewNote || "").trim(), req.user.id, claimId]
    );

    await client.query("COMMIT");

    return res.status(200).json({
      success: true,
      data: formatClaim(updatedRows[0])
    });
  } catch (err) {
    await client.query("ROLLBACK");
    next(err);
  } finally {
    client.release();
  }
});

export default router;
