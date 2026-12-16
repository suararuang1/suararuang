import { Router } from "express";
import db from "../config/db.js";

const router = Router();

// GET /api/places — mengambil daftar tempat publik beserta rata-rata noise rating asli dari komunitas
router.get("/", async (req, res, next) => {
  try {
    const rawLimit = Number(req.query.limit);
    const limit = Number.isInteger(rawLimit) && rawLimit > 0 && rawLimit <= 50 ? rawLimit : 20;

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
         c.name AS category_name,
         c.slug AS category_slug,
         COALESCE(
           (
             SELECT json_agg(json_build_object('name', f.name, 'slug', f.slug, 'icon', f.icon) ORDER BY f.name)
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
         COUNT(nr.id)::int AS rating_count
       FROM places p
       JOIN place_categories c ON c.id = p.category_id
       LEFT JOIN noise_ratings nr ON nr.place_id = p.id
       GROUP BY p.id, c.name, c.slug
       ORDER BY p.id ASC
       LIMIT $1`,
      [limit]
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
      category: { name: r.category_name, slug: r.category_slug },
      facilities: r.facilities,
      primaryPhoto: r.primary_photo || "",
      avgNoiseRating: r.avg_noise_rating !== null ? Number(r.avg_noise_rating) : null,
      ratingCount: r.rating_count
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

export default router;
