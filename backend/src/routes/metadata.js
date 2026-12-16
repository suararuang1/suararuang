import { Router } from "express";
import db from "../config/db.js";
import { authenticate, authorize } from "../middleware/auth.js";

const router = Router();

function toSlug(value) {
  return String(value || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// GET /api/categories — daftar kategori tempat
router.get("/categories", async (req, res, next) => {
  try {
    const { rows } = await db.query(
      "SELECT id, name, slug, description FROM place_categories ORDER BY id ASC"
    );
    return res.status(200).json({
      success: true,
      data: rows,
      meta: { jumlah: rows.length }
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/categories — admin menambah kategori tempat
router.post("/categories", authenticate, authorize("admin"), async (req, res, next) => {
  try {
    const { name, description = "" } = req.body ?? {};
    if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 80) {
      return res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Nama kategori harus 2–80 karakter." }
      });
    }

    const cleanName = name.trim();
    const slug = toSlug(cleanName);
    if (!slug) {
      return res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Nama kategori tidak valid." }
      });
    }

    const { rows } = await db.query(
      `INSERT INTO place_categories (name, slug, description)
       VALUES ($1, $2, $3)
       RETURNING id, name, slug, description`,
      [cleanName, slug, String(description || "").trim()]
    );

    return res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    if (err.code === "23505") {
      return res.status(409).json({
        success: false,
        error: { code: "CATEGORY_EXISTS", message: "Kategori dengan nama atau slug tersebut sudah ada." }
      });
    }
    next(err);
  }
});

// DELETE /api/categories/:id — admin menghapus kategori (ditolak jika masih dipakai tempat/submission)
router.delete("/categories/:id", authenticate, authorize("admin"), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(404).json({
        success: false,
        error: { code: "CATEGORY_NOT_FOUND", message: "Kategori tidak ditemukan." }
      });
    }

    const inUsePlaces = await db.query("SELECT 1 FROM places WHERE category_id = $1 LIMIT 1", [id]);
    const inUseSubs = await db.query("SELECT 1 FROM place_submissions WHERE category_id = $1 LIMIT 1", [id]);
    if (inUsePlaces.rowCount > 0 || inUseSubs.rowCount > 0) {
      return res.status(409).json({
        success: false,
        error: {
          code: "CATEGORY_IN_USE",
          message: "Kategori tidak dapat dihapus karena masih digunakan oleh tempat atau pengajuan."
        }
      });
    }

    const result = await db.query("DELETE FROM place_categories WHERE id = $1", [id]);
    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        error: { code: "CATEGORY_NOT_FOUND", message: "Kategori tidak ditemukan." }
      });
    }

    return res.status(200).json({ success: true, data: { deletedId: id } });
  } catch (err) {
    next(err);
  }
});

// GET /api/facilities — daftar fasilitas master
router.get("/facilities", async (req, res, next) => {
  try {
    const { rows } = await db.query(
      "SELECT id, name, slug, icon FROM facilities ORDER BY id ASC"
    );
    return res.status(200).json({
      success: true,
      data: rows,
      meta: { jumlah: rows.length }
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/facilities — admin menambah fasilitas master
router.post("/facilities", authenticate, authorize("admin"), async (req, res, next) => {
  try {
    const { name, icon = "check" } = req.body ?? {};
    if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 80) {
      return res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Nama fasilitas harus 2–80 karakter." }
      });
    }

    const cleanName = name.trim();
    const slug = toSlug(cleanName);
    if (!slug) {
      return res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Nama fasilitas tidak valid." }
      });
    }

    const { rows } = await db.query(
      `INSERT INTO facilities (name, slug, icon)
       VALUES ($1, $2, $3)
       RETURNING id, name, slug, icon`,
      [cleanName, slug, String(icon || "check").trim()]
    );

    return res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    if (err.code === "23505") {
      return res.status(409).json({
        success: false,
        error: { code: "FACILITY_EXISTS", message: "Fasilitas dengan nama atau slug tersebut sudah ada." }
      });
    }
    next(err);
  }
});

// DELETE /api/facilities/:id — admin menghapus fasilitas
router.delete("/facilities/:id", authenticate, authorize("admin"), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(404).json({
        success: false,
        error: { code: "FACILITY_NOT_FOUND", message: "Fasilitas tidak ditemukan." }
      });
    }

    const result = await db.query("DELETE FROM facilities WHERE id = $1", [id]);
    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        error: { code: "FACILITY_NOT_FOUND", message: "Fasilitas tidak ditemukan." }
      });
    }

    return res.status(200).json({ success: true, data: { deletedId: id } });
  } catch (err) {
    next(err);
  }
});

// GET /api/locations — daftar kota dan wilayah unik dari tempat yang dipublikasikan
router.get("/locations", async (req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT DISTINCT city, NULLIF(TRIM(district), '') AS district
       FROM places
       ORDER BY city ASC, district ASC NULLS LAST`
    );

    const citiesMap = new Map();
    for (const r of rows) {
      if (!citiesMap.has(r.city)) {
        citiesMap.set(r.city, []);
      }
      if (r.district) {
        citiesMap.get(r.city).push(r.district);
      }
    }

    const cities = Array.from(citiesMap.entries()).map(([city, districts]) => ({
      city,
      districts
    }));

    return res.status(200).json({
      success: true,
      data: {
        cities: cities.map((c) => c.city),
        byCity: cities
      }
    });
  } catch (err) {
    next(err);
  }
});

export default router;
