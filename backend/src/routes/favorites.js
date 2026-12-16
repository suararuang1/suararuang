import { Router } from "express";
import db from "../config/db.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();

// GET /api/favorites — mengambil daftar tempat favorit pengguna
router.get("/", authenticate, async (req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT
         p.id,
         p.name,
         p.description,
         p.address,
         p.city,
         p.district,
         p.operating_hours,
         p.price_range,
         c.id AS category_id,
         c.name AS category_name,
         c.slug AS category_slug,
         COALESCE(
           (
             SELECT json_agg(json_build_object('id', f.id, 'name', f.name, 'slug', f.slug, 'icon', f.icon) ORDER BY f.name)
             FROM place_facilities pf
             JOIN facilities f ON f.id = pf.facility_id
             WHERE pf.place_id = p.id
           ),
           '[]'::json
         ) AS facilities,
         (
           SELECT pp.photo_url
           FROM place_photos pp
           WHERE pp.place_id = p.id
           ORDER BY pp.is_primary DESC, pp.id ASC
           LIMIT 1
         ) AS primary_photo,
         ROUND(AVG(nr.rating)::numeric, 2) AS avg_noise_rating,
         COUNT(nr.id)::int AS rating_count,
         fv.created_at AS favorited_at
       FROM favorites fv
       JOIN places p ON p.id = fv.place_id
       JOIN place_categories c ON c.id = p.category_id
       LEFT JOIN noise_ratings nr ON nr.place_id = p.id
       WHERE fv.user_id = $1
       GROUP BY p.id, c.id, c.name, c.slug, fv.created_at
       ORDER BY fv.created_at DESC`,
      [req.user.id]
    );

    const data = rows.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      address: r.address,
      city: r.city,
      district: r.district,
      operatingHours: r.operating_hours,
      priceRange: r.price_range,
      category: { id: r.category_id, name: r.category_name, slug: r.category_slug },
      facilities: r.facilities,
      primaryPhoto: r.primary_photo || "",
      avgNoiseRating: r.avg_noise_rating !== null ? Number(r.avg_noise_rating) : null,
      ratingCount: r.rating_count,
      favoritedAt: r.favorited_at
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

// POST /api/favorites/:placeId — menyimpan tempat ke favorit
router.post("/:placeId", authenticate, async (req, res, next) => {
  try {
    const placeId = Number(req.params.placeId);
    if (!Number.isInteger(placeId) || placeId <= 0) {
      return res.status(404).json({
        success: false,
        error: { code: "PLACE_NOT_FOUND", message: "Tempat tidak ditemukan." }
      });
    }

    const placeCheck = await db.query("SELECT id FROM places WHERE id = $1", [placeId]);
    if (placeCheck.rowCount === 0) {
      return res.status(404).json({
        success: false,
        error: { code: "PLACE_NOT_FOUND", message: "Tempat tidak ditemukan." }
      });
    }

    await db.query(
      `INSERT INTO favorites (user_id, place_id)
       VALUES ($1, $2)
       ON CONFLICT (user_id, place_id) DO NOTHING`,
      [req.user.id, placeId]
    );

    return res.status(201).json({
      success: true,
      data: { placeId, isFavorited: true }
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/favorites/:placeId — menghapus tempat dari favorit
router.delete("/:placeId", authenticate, async (req, res, next) => {
  try {
    const placeId = Number(req.params.placeId);
    if (!Number.isInteger(placeId) || placeId <= 0) {
      return res.status(404).json({
        success: false,
        error: { code: "PLACE_NOT_FOUND", message: "Tempat tidak ditemukan." }
      });
    }

    await db.query(
      "DELETE FROM favorites WHERE user_id = $1 AND place_id = $2",
      [req.user.id, placeId]
    );

    return res.status(200).json({
      success: true,
      data: { placeId, isFavorited: false }
    });
  } catch (err) {
    next(err);
  }
});

export default router;
