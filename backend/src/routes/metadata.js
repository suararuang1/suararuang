import { Router } from "express";
import db from "../config/db.js";

const router = Router();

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
