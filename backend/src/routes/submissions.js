import { Router } from "express";
import db from "../config/db.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { findPossibleDuplicates } from "../utils/duplicate-detector.js";

const router = Router();
const PRICE_RANGES = ["free", "budget", "moderate", "expensive"];

function validationError(res, message, status = 400, code = "VALIDATION_ERROR") {
  return res.status(status).json({
    success: false,
    error: { code, message }
  });
}

function isValidHttpUrl(str) {
  if (typeof str !== "string" || !str.trim()) return false;
  try {
    const parsed = new URL(str.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function formatSubmission(row) {
  return {
    id: row.id,
    name: row.name,
    categoryId: row.category_id,
    categoryName: row.category_name || undefined,
    description: row.description,
    address: row.address,
    city: row.city,
    district: row.district,
    latitude: row.latitude !== null ? Number(row.latitude) : null,
    longitude: row.longitude !== null ? Number(row.longitude) : null,
    operatingHours: row.operating_hours,
    priceRange: row.price_range,
    facilityIds: Array.isArray(row.facilities_json) ? row.facilities_json : [],
    photoUrls: Array.isArray(row.photo_urls_json) ? row.photo_urls_json : [],
    additionalInfo: row.additional_info,
    submittedBy: row.submitted_by,
    submitterName: row.submitter_name || undefined,
    status: row.status,
    reviewNote: row.review_note,
    approvedPlaceId: row.approved_place_id,
    createdAt: row.created_at,
    reviewedAt: row.reviewed_at
  };
}

// POST /api/place-submissions/check-duplicate — cek kemungkinan duplikasi sebelum submit
router.post("/check-duplicate", authenticate, async (req, res, next) => {
  try {
    const { name = "", address = "", city = "", latitude = null, longitude = null } = req.body ?? {};
    const duplicates = await findPossibleDuplicates({ name, address, city, latitude, longitude });
    return res.status(200).json({
      success: true,
      data: {
        hasDuplicates: duplicates.length > 0,
        duplicates
      }
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/place-submissions — mengajukan tempat baru (status awal pending)
router.post("/", authenticate, async (req, res, next) => {
  try {
    const {
      name,
      categoryId,
      description = "",
      address,
      city,
      district = "",
      latitude = null,
      longitude = null,
      operatingHours = "",
      priceRange = "moderate",
      facilityIds = [],
      photoUrls = [],
      additionalInfo = "",
      confirmNotDuplicate = false
    } = req.body ?? {};

    if (typeof name !== "string" || name.trim().length < 3 || name.trim().length > 150) {
      return validationError(res, "Nama tempat harus terdiri dari 3 sampai 150 karakter.");
    }

    const catId = Number(categoryId);
    if (!Number.isInteger(catId) || catId <= 0) {
      return validationError(res, "Kategori tempat wajib dipilih.");
    }
    const catCheck = await db.query("SELECT id FROM place_categories WHERE id = $1", [catId]);
    if (catCheck.rowCount === 0) {
      return validationError(res, "Kategori tempat tidak ditemukan.", 404, "CATEGORY_NOT_FOUND");
    }

    if (typeof address !== "string" || address.trim().length < 5) {
      return validationError(res, "Alamat lengkap minimal 5 karakter.");
    }

    if (typeof city !== "string" || city.trim().length < 2 || city.trim().length > 100) {
      return validationError(res, "Kota wajib diisi.");
    }

    if (!PRICE_RANGES.includes(priceRange)) {
      return validationError(res, `Kisaran harga harus salah satu dari: ${PRICE_RANGES.join(", ")}.`);
    }

    let lat = null;
    let lng = null;
    const hasLat = latitude !== null && latitude !== undefined && latitude !== "";
    const hasLng = longitude !== null && longitude !== undefined && longitude !== "";
    if (hasLat || hasLng) {
      lat = Number(latitude);
      lng = Number(longitude);
      if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
        return validationError(res, "Koordinat latitude (-90..90) dan longitude (-180..180) tidak valid.");
      }
    }

    if (!Array.isArray(facilityIds)) {
      return validationError(res, "Daftar fasilitas harus berupa array.");
    }
    const cleanFacilityIds = [...new Set(facilityIds.map(Number).filter((id) => Number.isInteger(id) && id > 0))];
    if (cleanFacilityIds.length > 0) {
      const { rows: validFacs } = await db.query(
        "SELECT id FROM facilities WHERE id = ANY($1::int[])",
        [cleanFacilityIds]
      );
      if (validFacs.length !== cleanFacilityIds.length) {
        return validationError(res, "Terdapat ID fasilitas yang tidak valid.");
      }
    }

    if (!Array.isArray(photoUrls) || photoUrls.length > 6) {
      return validationError(res, "Daftar foto maksimal 6 URL.");
    }
    const cleanPhotoUrls = photoUrls
      .map((u) => (typeof u === "string" ? u.trim() : ""))
      .filter(Boolean);
    for (const url of cleanPhotoUrls) {
      if (!isValidHttpUrl(url)) {
        return validationError(res, `URL foto tidak valid: ${url}`);
      }
    }

    // Duplicate Place Detection
    if (!confirmNotDuplicate) {
      const duplicates = await findPossibleDuplicates({
        name: name.trim(),
        address: address.trim(),
        city: city.trim(),
        latitude: lat,
        longitude: lng
      });

      if (duplicates.length > 0) {
        return res.status(409).json({
          success: false,
          error: {
            code: "DUPLICATE_DETECTED",
            message: "Ditemukan tempat yang mirip di database. Mohon periksa terlebih dahulu sebelum melanjutkan."
          },
          data: { duplicates }
        });
      }
    }

    const { rows } = await db.query(
      `INSERT INTO place_submissions
        (name, category_id, description, address, city, district, latitude, longitude,
         operating_hours, price_range, facilities_json, photo_urls_json, additional_info, submitted_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, $12::jsonb, $13, $14)
       RETURNING *`,
      [
        name.trim(),
        catId,
        String(description || "").trim(),
        address.trim(),
        city.trim(),
        String(district || "").trim(),
        lat,
        lng,
        String(operatingHours || "").trim(),
        priceRange,
        JSON.stringify(cleanFacilityIds),
        JSON.stringify(cleanPhotoUrls),
        String(additionalInfo || "").trim(),
        req.user.id
      ]
    );

    return res.status(201).json({
      success: true,
      data: formatSubmission(rows[0])
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/place-submissions/mine — daftar pengajuan milik pengguna yang sedang login
router.get("/mine", authenticate, async (req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT ps.*, c.name AS category_name
       FROM place_submissions ps
       JOIN place_categories c ON c.id = ps.category_id
       WHERE ps.submitted_by = $1
       ORDER BY ps.created_at DESC`,
      [req.user.id]
    );

    const data = rows.map(formatSubmission);
    return res.status(200).json({
      success: true,
      data,
      meta: { jumlah: data.length }
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/place-submissions — daftar pengajuan untuk moderasi admin
router.get("/", authenticate, authorize("admin"), async (req, res, next) => {
  try {
    const status = typeof req.query.status === "string" ? req.query.status.trim() : "";
    const params = [];
    let where = "";

    if (["pending", "approved", "rejected"].includes(status)) {
      params.push(status);
      where = `WHERE ps.status = $1`;
    }

    const { rows } = await db.query(
      `SELECT ps.*, c.name AS category_name, u.name AS submitter_name
       FROM place_submissions ps
       JOIN place_categories c ON c.id = ps.category_id
       JOIN users u ON u.id = ps.submitted_by
       ${where}
       ORDER BY
         CASE ps.status WHEN 'pending' THEN 0 ELSE 1 END,
         ps.created_at DESC`,
      params
    );

    const data = rows.map(formatSubmission);
    return res.status(200).json({
      success: true,
      data,
      meta: { jumlah: data.length }
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/place-submissions/:id/review — admin menyetujui atau menolak pengajuan dalam transaksi SQL
router.patch("/:id/review", authenticate, authorize("admin"), async (req, res, next) => {
  const submissionId = Number(req.params.id);
  if (!Number.isInteger(submissionId) || submissionId <= 0) {
    return validationError(res, "ID pengajuan tidak valid.", 404, "SUBMISSION_NOT_FOUND");
  }

  const { status, reviewNote = "" } = req.body ?? {};
  if (!["approved", "rejected"].includes(status)) {
    return validationError(res, "Status review harus 'approved' atau 'rejected'.");
  }

  const client = await db.connect();
  try {
    await client.query("BEGIN");

    const { rows: subRows } = await client.query(
      "SELECT * FROM place_submissions WHERE id = $1 FOR UPDATE",
      [submissionId]
    );
    if (subRows.length === 0) {
      await client.query("ROLLBACK");
      return validationError(res, "Pengajuan tempat tidak ditemukan.", 404, "SUBMISSION_NOT_FOUND");
    }

    const sub = subRows[0];
    if (sub.status !== "pending") {
      await client.query("ROLLBACK");
      return validationError(res, "Pengajuan ini sudah pernah diproses.", 409, "ALREADY_REVIEWED");
    }

    let approvedPlaceId = null;

    if (status === "approved") {
      const { rows: placeRows } = await client.query(
        `INSERT INTO places
          (name, category_id, description, address, city, district, latitude, longitude, operating_hours, price_range, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         RETURNING id`,
        [
          sub.name,
          sub.category_id,
          sub.description,
          sub.address,
          sub.city,
          sub.district,
          sub.latitude,
          sub.longitude,
          sub.operating_hours,
          sub.price_range,
          sub.submitted_by
        ]
      );
      approvedPlaceId = placeRows[0].id;

      const facilityIds = Array.isArray(sub.facilities_json) ? sub.facilities_json : [];
      for (const facId of facilityIds) {
        await client.query(
          "INSERT INTO place_facilities (place_id, facility_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
          [approvedPlaceId, Number(facId)]
        );
      }

      const photoUrls = Array.isArray(sub.photo_urls_json) ? sub.photo_urls_json : [];
      for (let i = 0; i < photoUrls.length; i++) {
        await client.query(
          `INSERT INTO place_photos (place_id, photo_url, is_primary, uploaded_by)
           VALUES ($1, $2, $3, $4)`,
          [approvedPlaceId, photoUrls[i], i === 0, sub.submitted_by]
        );
      }
    }

    const { rows: updatedRows } = await client.query(
      `UPDATE place_submissions
       SET status = $1,
           review_note = $2,
           reviewed_by = $3,
           approved_place_id = $4,
           reviewed_at = CURRENT_TIMESTAMP
       WHERE id = $5
       RETURNING *`,
      [status, String(reviewNote || "").trim(), req.user.id, approvedPlaceId, submissionId]
    );

    await client.query("COMMIT");

    return res.status(200).json({
      success: true,
      data: formatSubmission(updatedRows[0])
    });
  } catch (err) {
    await client.query("ROLLBACK");
    next(err);
  } finally {
    client.release();
  }
});

export default router;
