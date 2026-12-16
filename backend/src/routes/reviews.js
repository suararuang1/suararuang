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

// GET /api/reviews — admin melihat seluruh ulasan untuk moderasi
router.get("/", authenticate, authorize("admin"), async (req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT r.id, r.place_id, p.name AS place_name, r.user_id, u.name AS user_name,
              r.comment, r.owner_reply, r.is_hidden, r.created_at
       FROM reviews r
       JOIN places p ON p.id = r.place_id
       JOIN users u ON u.id = r.user_id
       ORDER BY r.created_at DESC
       LIMIT 100`
    );

    const data = rows.map((r) => ({
      id: r.id,
      placeId: r.place_id,
      placeName: r.place_name,
      userId: r.user_id,
      userName: r.user_name,
      comment: r.comment,
      ownerReply: r.owner_reply,
      isHidden: r.is_hidden,
      createdAt: r.created_at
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

// POST /api/reviews — menulis ulasan baru pada tempat
router.post("/", authenticate, async (req, res, next) => {
  try {
    const { placeId, comment } = req.body ?? {};
    const pId = Number(placeId);

    if (!Number.isInteger(pId) || pId <= 0) {
      return validationError(res, "placeId tidak valid.", 404, "PLACE_NOT_FOUND");
    }

    const placeCheck = await db.query("SELECT id FROM places WHERE id = $1", [pId]);
    if (placeCheck.rowCount === 0) {
      return validationError(res, "Tempat tidak ditemukan.", 404, "PLACE_NOT_FOUND");
    }

    if (typeof comment !== "string" || comment.trim().length < 5 || comment.trim().length > 1000) {
      return validationError(res, "Ulasan harus terdiri dari 5 sampai 1000 karakter.");
    }

    const { rows } = await db.query(
      `INSERT INTO reviews (user_id, place_id, comment)
       VALUES ($1, $2, $3)
       RETURNING id, user_id, place_id, comment, owner_reply, owner_replied_at, created_at`,
      [req.user.id, pId, comment.trim()]
    );

    const r = rows[0];
    return res.status(201).json({
      success: true,
      data: {
        id: r.id,
        userId: r.user_id,
        userName: req.user.name,
        placeId: r.place_id,
        comment: r.comment,
        ownerReply: r.owner_reply,
        ownerRepliedAt: r.owner_replied_at,
        createdAt: r.created_at
      }
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/reviews/:id/reply — pemilik tempat terverifikasi menanggapi ulasan
router.patch("/:id/reply", authenticate, async (req, res, next) => {
  try {
    const reviewId = Number(req.params.id);
    if (!Number.isInteger(reviewId) || reviewId <= 0) {
      return validationError(res, "Ulasan tidak ditemukan.", 404, "REVIEW_NOT_FOUND");
    }

    const { reply } = req.body ?? {};
    if (typeof reply !== "string" || reply.trim().length < 3 || reply.trim().length > 800) {
      return validationError(res, "Tanggapan pemilik harus terdiri dari 3 sampai 800 karakter.");
    }

    const { rows: revRows } = await db.query(
      `SELECT r.id, p.owner_id
       FROM reviews r
       JOIN places p ON p.id = r.place_id
       WHERE r.id = $1`,
      [reviewId]
    );

    if (revRows.length === 0) {
      return validationError(res, "Ulasan tidak ditemukan.", 404, "REVIEW_NOT_FOUND");
    }

    const isVerifiedOwner =
      req.user.role === "place_owner" && revRows[0].owner_id === req.user.id;
    if (!isVerifiedOwner) {
      return validationError(
        res,
        "Hanya pemilik tempat yang terverifikasi yang dapat menanggapi ulasan ini.",
        403,
        "FORBIDDEN"
      );
    }

    const { rows } = await db.query(
      `UPDATE reviews
       SET owner_reply = $1, owner_replied_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2
       RETURNING id, owner_reply, owner_replied_at`,
      [reply.trim(), reviewId]
    );

    return res.status(200).json({
      success: true,
      data: {
        id: rows[0].id,
        ownerReply: rows[0].owner_reply,
        ownerRepliedAt: rows[0].owner_replied_at
      }
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/reviews/:id/moderate — admin menyembunyikan atau menampilkan kembali ulasan
router.patch("/:id/moderate", authenticate, authorize("admin"), async (req, res, next) => {
  try {
    const reviewId = Number(req.params.id);
    if (!Number.isInteger(reviewId) || reviewId <= 0) {
      return validationError(res, "Ulasan tidak ditemukan.", 404, "REVIEW_NOT_FOUND");
    }

    const { isHidden } = req.body ?? {};
    if (typeof isHidden !== "boolean") {
      return validationError(res, "isHidden harus berupa boolean.");
    }

    const { rows } = await db.query(
      `UPDATE reviews
       SET is_hidden = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2
       RETURNING id, is_hidden`,
      [isHidden, reviewId]
    );

    if (rows.length === 0) {
      return validationError(res, "Ulasan tidak ditemukan.", 404, "REVIEW_NOT_FOUND");
    }

    return res.status(200).json({
      success: true,
      data: { id: rows[0].id, isHidden: rows[0].is_hidden }
    });
  } catch (err) {
    next(err);
  }
});

export default router;
