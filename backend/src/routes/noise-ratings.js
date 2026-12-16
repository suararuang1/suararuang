import { Router } from "express";
import db from "../config/db.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();
const VALID_ACTIVITIES = ["belajar", "bekerja", "membaca", "diskusi", "bersantai", "lainnya"];

function validationError(res, message, status = 400, code = "VALIDATION_ERROR") {
  return res.status(status).json({
    success: false,
    error: { code, message }
  });
}

function formatNoiseRating(row) {
  return {
    id: row.id,
    userId: row.user_id,
    userName: row.user_name || undefined,
    placeId: row.place_id,
    placeName: row.place_name || undefined,
    rating: row.rating,
    visitDate: row.visit_date instanceof Date ? row.visit_date.toISOString().slice(0, 10) : String(row.visit_date).slice(0, 10),
    visitTime: String(row.visit_time).slice(0, 5),
    activity: row.activity,
    comment: row.comment,
    createdAt: row.created_at
  };
}

// POST /api/noise-ratings — mengirim penilaian kebisingan komunitas (skala 1-5)
router.post("/", authenticate, async (req, res, next) => {
  try {
    const {
      placeId,
      rating,
      visitDate,
      visitTime,
      activity,
      comment = ""
    } = req.body ?? {};

    const pId = Number(placeId);
    if (!Number.isInteger(pId) || pId <= 0) {
      return validationError(res, "placeId tidak valid.", 404, "PLACE_NOT_FOUND");
    }

    const { rows: placeRows } = await db.query(
      "SELECT id, owner_id FROM places WHERE id = $1",
      [pId]
    );
    if (placeRows.length === 0) {
      return validationError(res, "Tempat tidak ditemukan.", 404, "PLACE_NOT_FOUND");
    }

    if (placeRows[0].owner_id === req.user.id) {
      return validationError(
        res,
        "Pemilik tempat tidak diperbolehkan memberi rating kebisingan pada tempat miliknya sendiri.",
        403,
        "OWNER_CANNOT_RATE_OWN_PLACE"
      );
    }

    const numRating = Number(rating);
    if (!Number.isInteger(numRating) || numRating < 1 || numRating > 5) {
      return validationError(res, "Rating kebisingan harus berupa angka bulat 1 sampai 5.");
    }

    if (typeof visitDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(visitDate)) {
      return validationError(res, "Tanggal kunjungan wajib berformat YYYY-MM-DD.");
    }

    // Validasi tanggal valid & tidak di masa depan (berdasarkan tanggal kalender hari ini)
    const parsedDate = new Date(`${visitDate}T00:00:00Z`);
    if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== visitDate) {
      return validationError(res, "Tanggal kunjungan tidak valid.");
    }
    const todayStr = new Date().toISOString().slice(0, 10);
    if (visitDate > todayStr) {
      return validationError(res, "Tanggal kunjungan tidak boleh di masa depan.");
    }

    if (typeof visitTime !== "string" || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(visitTime)) {
      return validationError(res, "Waktu kunjungan wajib berformat HH:MM.");
    }

    const cleanActivity = typeof activity === "string" ? activity.trim().toLowerCase() : "";
    if (!VALID_ACTIVITIES.includes(cleanActivity)) {
      return validationError(
        res,
        `Aktivitas harus salah satu dari: ${VALID_ACTIVITIES.join(", ")}.`
      );
    }

    if (typeof comment !== "string" || comment.trim().length > 500) {
      return validationError(res, "Komentar maksimal 500 karakter.");
    }

    const { rows } = await db.query(
      `INSERT INTO noise_ratings (user_id, place_id, rating, visit_date, visit_time, activity, comment)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [req.user.id, pId, numRating, visitDate, visitTime, cleanActivity, comment.trim()]
    );

    return res.status(201).json({
      success: true,
      data: formatNoiseRating({ ...rows[0], user_name: req.user.name })
    });
  } catch (err) {
    if (err.code === "23505") {
      return validationError(
        res,
        "Anda sudah memberikan rating untuk tempat, tanggal, dan jam kunjungan yang sama.",
        409,
        "DUPLICATE_VISIT_RATING"
      );
    }
    next(err);
  }
});

// GET /api/noise-ratings/mine — riwayat kontribusi noise rating pengguna
router.get("/mine", authenticate, async (req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT nr.*, p.name AS place_name
       FROM noise_ratings nr
       JOIN places p ON p.id = nr.place_id
       WHERE nr.user_id = $1
       ORDER BY nr.created_at DESC`,
      [req.user.id]
    );

    const data = rows.map(formatNoiseRating);
    return res.status(200).json({
      success: true,
      data,
      meta: { jumlah: data.length }
    });
  } catch (err) {
    next(err);
  }
});

export default router;
