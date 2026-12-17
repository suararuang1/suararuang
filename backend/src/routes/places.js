import { Router } from "express";
import db from "../config/db.js";
import { authenticate, authorize, optionalAuthenticate } from "../middleware/auth.js";
import { ensurePromotionsTable } from "../utils/ensure-promotions.js";
import { isValidPhotoRef } from "../utils/validators.js";

const router = Router();
const VALID_PRICES = new Set(["free", "budget", "moderate", "expensive"]);
const NOISE_MAX_THRESHOLDS = {
  1: 1.49,
  2: 2.5,
  3: 3.5,
  4: 4.5,
  5: 5.0
};

// GET /api/places — pencarian, filter multi-kriteria, dan pengurutan tempat publik
router.get("/", async (req, res, next) => {
  try {
    await ensurePromotionsTable();
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const category = typeof req.query.category === "string" ? req.query.category.trim().toLowerCase() : "";
    const city = typeof req.query.city === "string" ? req.query.city.trim() : "";
    const district = typeof req.query.district === "string" ? req.query.district.trim() : "";

    const rawPrice = typeof req.query.priceRange === "string" ? req.query.priceRange : "";
    const priceList = rawPrice
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter((s) => VALID_PRICES.has(s));

    const rawFacilities = typeof req.query.facilities === "string" ? req.query.facilities : "";
    const facilitySlugs = [
      ...new Set(
        rawFacilities
          .split(",")
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean)
      )
    ];

    const noiseLevel = Number(req.query.noise);
    const maxNoiseThreshold = NOISE_MAX_THRESHOLDS[noiseLevel] ?? null;

    const sort = typeof req.query.sort === "string" ? req.query.sort.trim().toLowerCase() : "relevance";
    const rawLimit = Number(req.query.limit);
    const limit = Number.isInteger(rawLimit) && rawLimit > 0 && rawLimit <= 50 ? rawLimit : 20;
    const rawPage = Number(req.query.page);
    const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
    const offset = (page - 1) * limit;

    const whereClauses = [];
    const params = [];

    if (q) {
      params.push(`%${q}%`);
      const idx = params.length;
      whereClauses.push(
        `(p.name ILIKE $${idx} OR p.description ILIKE $${idx} OR p.address ILIKE $${idx} OR p.city ILIKE $${idx} OR p.district ILIKE $${idx})`
      );
    }

    if (category) {
      params.push(category);
      whereClauses.push(`c.slug = $${params.length}`);
    }

    if (city) {
      params.push(city);
      whereClauses.push(`LOWER(p.city) = LOWER($${params.length})`);
    }

    if (district) {
      params.push(district);
      whereClauses.push(`LOWER(p.district) = LOWER($${params.length})`);
    }

    if (priceList.length > 0) {
      params.push(priceList);
      whereClauses.push(`p.price_range = ANY($${params.length}::price_range_enum[])`);
    }

    // Logika AND: tempat harus memiliki SEMUA fasilitas yang dipilih
    if (facilitySlugs.length > 0) {
      params.push(facilitySlugs);
      const facIdx = params.length;
      params.push(facilitySlugs.length);
      const countIdx = params.length;
      whereClauses.push(
        `(
          SELECT COUNT(DISTINCT f2.slug)
          FROM place_facilities pf2
          JOIN facilities f2 ON f2.id = pf2.facility_id
          WHERE pf2.place_id = p.id AND f2.slug = ANY($${facIdx}::text[])
        ) = $${countIdx}`
      );
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(" AND ")}` : "";

    let havingSql = "";
    if (maxNoiseThreshold !== null) {
      params.push(maxNoiseThreshold);
      havingSql = `HAVING COUNT(nr.id) > 0 AND AVG(nr.rating) <= $${params.length}`;
    }

    // Order by mapping (whitelist aman)
    const countParams = [...params];
    let orderSql = "ORDER BY (promo.promo_id IS NOT NULL) DESC, promo.promo_id DESC NULLS LAST, p.id ASC";
    if (sort === "quietest") {
      orderSql = "ORDER BY AVG(nr.rating) ASC NULLS LAST, COUNT(nr.id) DESC, p.id ASC";
    } else if (sort === "popular") {
      orderSql = "ORDER BY COUNT(nr.id) DESC, fav_count DESC, p.id ASC";
    } else if (sort === "newest") {
      orderSql = "ORDER BY p.created_at DESC, p.id DESC";
    } else if (sort === "relevance" && q) {
      params.push(`%${q}%`);
      const qIdx = params.length;
      orderSql = `ORDER BY (promo.promo_id IS NOT NULL) DESC, CASE WHEN p.name ILIKE $${qIdx} THEN 0 ELSE 1 END, COUNT(nr.id) DESC, p.id ASC`;
    }

    const baseQuery = `
      SELECT
        p.id,
        p.name,
        p.description,
        p.address,
        p.city,
        p.district,
        p.latitude,
        p.longitude,
        p.operating_hours,
        p.price_range,
        p.owner_id,
        p.created_at,
        c.id AS category_id,
        c.name AS category_name,
        c.slug AS category_slug,
        promo.promo_id,
        promo.promo_text,
        promo.promo_ends_at,
        promo.promo_package_name,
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
        (SELECT COUNT(fv.id)::int FROM favorites fv WHERE fv.place_id = p.id) AS fav_count,
        ROUND(AVG(nr.rating)::numeric, 2) AS avg_noise_rating,
        COUNT(nr.id)::int AS rating_count
      FROM places p
      JOIN place_categories c ON c.id = p.category_id
      LEFT JOIN noise_ratings nr ON nr.place_id = p.id
      LEFT JOIN LATERAL (
        SELECT
          pr.id AS promo_id,
          pr.promo_text,
          pr.ends_at AS promo_ends_at,
          pr.package_name AS promo_package_name
        FROM place_promotions pr
        WHERE pr.place_id = p.id
          AND pr.status = 'approved'
          AND pr.ends_at > CURRENT_TIMESTAMP
        ORDER BY pr.ends_at DESC, pr.id DESC
        LIMIT 1
      ) promo ON TRUE
      ${whereSql}
      GROUP BY p.id, c.id, c.name, c.slug, promo.promo_id, promo.promo_text, promo.promo_ends_at, promo.promo_package_name
      ${havingSql}
    `;

    const countRes = await db.query(`SELECT COUNT(*)::int AS total FROM (${baseQuery}) sub`, countParams);
    const total = countRes.rows[0].total;

    const paginatedParams = [...params, limit, offset];
    const limitIdx = paginatedParams.length - 1;
    const offsetIdx = paginatedParams.length;

    const { rows } = await db.query(
      `${baseQuery} ${orderSql} LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      paginatedParams
    );

    const data = rows.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      address: r.address,
      city: r.city,
      district: r.district,
      latitude: r.latitude !== null ? Number(r.latitude) : null,
      longitude: r.longitude !== null ? Number(r.longitude) : null,
      operatingHours: r.operating_hours,
      priceRange: r.price_range,
      ownerId: r.owner_id,
      category: { id: r.category_id, name: r.category_name, slug: r.category_slug },
      facilities: r.facilities,
      primaryPhoto: r.primary_photo || "",
      favoriteCount: r.fav_count,
      avgNoiseRating: r.avg_noise_rating !== null ? Number(r.avg_noise_rating) : null,
      ratingCount: r.rating_count,
      isPromoted: Boolean(r.promo_id),
      promoText: r.promo_text || "",
      promotedUntil: r.promo_ends_at || null,
      promoPackageName: r.promo_package_name || null,
      createdAt: r.created_at
    }));

    return res.status(200).json({
      success: true,
      data,
      meta: {
        jumlah: data.length,
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit))
      }
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/places/:id — detail lengkap tempat, foto, fasilitas, statistik kebisingan 1-5, & pemilik terverifikasi
router.get("/:id", optionalAuthenticate, async (req, res, next) => {
  try {
    await ensurePromotionsTable();
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(404).json({
        success: false,
        error: { code: "PLACE_NOT_FOUND", message: "Tempat tidak ditemukan." }
      });
    }

    const { rows: placeRows } = await db.query(
      `SELECT
         p.*,
         c.id AS category_id,
         c.name AS category_name,
         c.slug AS category_slug,
         u.id AS owner_user_id,
         u.name AS owner_name
       FROM places p
       JOIN place_categories c ON c.id = p.category_id
       LEFT JOIN users u ON u.id = p.owner_id
       WHERE p.id = $1`,
      [id]
    );

    if (placeRows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: "PLACE_NOT_FOUND", message: "Tempat tidak ditemukan." }
      });
    }

    const p = placeRows[0];

    const [facilitiesRes, photosRes, statsRes, distRes, visitTimeRes, ratingsRes, reviewsRes, favRes, promoRes] =
      await Promise.all([
        db.query(
          `SELECT f.id, f.name, f.slug, f.icon
           FROM place_facilities pf
           JOIN facilities f ON f.id = pf.facility_id
           WHERE pf.place_id = $1
           ORDER BY f.name ASC`,
          [id]
        ),
        db.query(
          `SELECT id, photo_url, caption, is_primary, created_at
           FROM place_photos
           WHERE place_id = $1
           ORDER BY is_primary DESC, id ASC`,
          [id]
        ),
        db.query(
          `SELECT
             ROUND(AVG(rating)::numeric, 2) AS avg_rating,
             COUNT(id)::int AS rating_count
           FROM noise_ratings
           WHERE place_id = $1`,
          [id]
        ),
        db.query(
          `SELECT rating, COUNT(id)::int AS count
           FROM noise_ratings
           WHERE place_id = $1
           GROUP BY rating`,
          [id]
        ),
        db.query(
          `SELECT
             CASE
               WHEN EXTRACT(HOUR FROM visit_time) BETWEEN 6 AND 11 THEN 'pagi'
               WHEN EXTRACT(HOUR FROM visit_time) BETWEEN 12 AND 16 THEN 'siang'
               WHEN EXTRACT(HOUR FROM visit_time) BETWEEN 17 AND 23 THEN 'sore_malam'
               ELSE 'dini_hari'
             END AS slot,
             ROUND(AVG(rating)::numeric, 2) AS avg_rating,
             COUNT(id)::int AS count
           FROM noise_ratings
           WHERE place_id = $1
           GROUP BY slot`,
          [id]
        ),
        db.query(
          `SELECT nr.id, nr.rating, nr.visit_date, nr.visit_time, nr.activity, nr.comment, nr.created_at, u.name AS user_name
           FROM noise_ratings nr
           JOIN users u ON u.id = nr.user_id
           WHERE nr.place_id = $1
           ORDER BY nr.created_at DESC
           LIMIT 15`,
          [id]
        ),
        db.query(
          `SELECT r.id, r.comment, r.owner_reply, r.owner_replied_at, r.created_at, u.id AS user_id, u.name AS user_name
           FROM reviews r
           JOIN users u ON u.id = r.user_id
           WHERE r.place_id = $1 AND r.is_hidden = FALSE
           ORDER BY r.created_at DESC
           LIMIT 30`,
          [id]
        ),
        req.user
          ? db.query("SELECT 1 FROM favorites WHERE user_id = $1 AND place_id = $2", [req.user.id, id])
          : Promise.resolve({ rowCount: 0 }),
        db.query(
          `SELECT id, promo_text, ends_at, package_name
           FROM place_promotions
           WHERE place_id = $1
             AND status = 'approved'
             AND ends_at > CURRENT_TIMESTAMP
           ORDER BY ends_at DESC, id DESC
           LIMIT 1`,
          [id]
        )
      ]);

    const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const row of distRes.rows) {
      distribution[row.rating] = row.count;
    }

    const SLOT_DEFS = [
      { key: "pagi", label: "Pagi", range: "06:00 – 11:59" },
      { key: "siang", label: "Siang", range: "12:00 – 16:59" },
      { key: "sore_malam", label: "Sore & Malam", range: "17:00 – 23:59" }
    ];
    const slotMap = Object.fromEntries(visitTimeRes.rows.map((r) => [r.slot, r]));
    const MIN_SLOT_RATINGS = 2;

    const visitTimeBreakdown = SLOT_DEFS.map((def) => {
      const found = slotMap[def.key];
      const count = found ? found.count : 0;
      const sufficient = count >= MIN_SLOT_RATINGS;
      return {
        slot: def.key,
        label: def.label,
        range: def.range,
        count,
        sufficient,
        avgRating: sufficient ? Number(found.avg_rating) : null
      };
    });

    const stats = statsRes.rows[0];
    const activePromo = promoRes.rows[0] || null;

    return res.status(200).json({
      success: true,
      data: {
        id: p.id,
        name: p.name,
        description: p.description,
        address: p.address,
        city: p.city,
        district: p.district,
        latitude: p.latitude !== null ? Number(p.latitude) : null,
        longitude: p.longitude !== null ? Number(p.longitude) : null,
        operatingHours: p.operating_hours,
        priceRange: p.price_range,
        category: { id: p.category_id, name: p.category_name, slug: p.category_slug },
        facilities: facilitiesRes.rows,
        photos: photosRes.rows.map((ph) => ({
          id: ph.id,
          photoUrl: ph.photo_url,
          caption: ph.caption,
          isPrimary: ph.is_primary,
          createdAt: ph.created_at
        })),
        owner: p.owner_user_id ? { id: p.owner_user_id, name: p.owner_name } : null,
        isPromoted: Boolean(activePromo),
        promoText: activePromo ? activePromo.promo_text || "" : "",
        promotedUntil: activePromo ? activePromo.ends_at : null,
        promoPackageName: activePromo ? activePromo.package_name : null,
        isFavorited: favRes.rowCount > 0,
        avgNoiseRating: stats.avg_rating !== null ? Number(stats.avg_rating) : null,
        ratingCount: stats.rating_count,
        ratingDistribution: distribution,
        visitTimeBreakdown,
        noiseRatings: ratingsRes.rows.map((nr) => ({
          id: nr.id,
          userName: nr.user_name,
          rating: nr.rating,
          visitDate: nr.visit_date instanceof Date ? nr.visit_date.toISOString().slice(0, 10) : String(nr.visit_date).slice(0, 10),
          visitTime: String(nr.visit_time).slice(0, 5),
          activity: nr.activity,
          comment: nr.comment,
          createdAt: nr.created_at
        })),
        reviews: reviewsRes.rows.map((rv) => ({
          id: rv.id,
          userId: rv.user_id,
          userName: rv.user_name,
          comment: rv.comment,
          ownerReply: rv.owner_reply,
          ownerRepliedAt: rv.owner_replied_at,
          createdAt: rv.created_at
        })),
        createdAt: p.created_at,
        updatedAt: p.updated_at
      }
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/places/:id — pembaruan informasi tempat oleh Place Owner terverifikasi atau Admin
router.patch("/:id", authenticate, async (req, res, next) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(404).json({
      success: false,
      error: { code: "PLACE_NOT_FOUND", message: "Tempat tidak ditemukan." }
    });
  }

  const client = await db.connect();
  try {
    await client.query("BEGIN");

    const { rows: existingRows } = await client.query(
      "SELECT id, owner_id FROM places WHERE id = $1 FOR UPDATE",
      [id]
    );
    if (existingRows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        error: { code: "PLACE_NOT_FOUND", message: "Tempat tidak ditemukan." }
      });
    }

    const place = existingRows[0];
    const isAdmin = req.user.role === "admin";
    const isVerifiedOwner = req.user.role === "place_owner" && place.owner_id === req.user.id;

    if (!isAdmin && !isVerifiedOwner) {
      await client.query("ROLLBACK");
      return res.status(403).json({
        success: false,
        error: {
          code: "FORBIDDEN",
          message: "Hanya pemilik tempat yang terverifikasi atau admin yang dapat mengubah informasi tempat ini."
        }
      });
    }

    const { description, operatingHours, facilityIds, photoUrls } = req.body ?? {};
    const updates = [];
    const values = [];

    if (description !== undefined) {
      if (typeof description !== "string" || description.trim().length > 2000) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          success: false,
          error: { code: "VALIDATION_ERROR", message: "Deskripsi maksimal 2000 karakter." }
        });
      }
      values.push(description.trim());
      updates.push(`description = $${values.length}`);
    }

    if (operatingHours !== undefined) {
      if (typeof operatingHours !== "string" || operatingHours.trim().length > 100) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          success: false,
          error: { code: "VALIDATION_ERROR", message: "Jam operasional maksimal 100 karakter." }
        });
      }
      values.push(operatingHours.trim());
      updates.push(`operating_hours = $${values.length}`);
    }

    if (updates.length > 0) {
      updates.push("updated_at = CURRENT_TIMESTAMP");
      values.push(id);
      await client.query(`UPDATE places SET ${updates.join(", ")} WHERE id = $${values.length}`, values);
    }

    if (facilityIds !== undefined) {
      if (!Array.isArray(facilityIds)) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          success: false,
          error: { code: "VALIDATION_ERROR", message: "facilityIds harus berupa array." }
        });
      }
      const cleanFacIds = [...new Set(facilityIds.map(Number).filter((fid) => Number.isInteger(fid) && fid > 0))];
      if (cleanFacIds.length > 0) {
        const { rows: validFacs } = await client.query(
          "SELECT id FROM facilities WHERE id = ANY($1::int[])",
          [cleanFacIds]
        );
        if (validFacs.length !== cleanFacIds.length) {
          await client.query("ROLLBACK");
          return res.status(400).json({
            success: false,
            error: { code: "VALIDATION_ERROR", message: "Terdapat ID fasilitas yang tidak valid." }
          });
        }
      }

      await client.query("DELETE FROM place_facilities WHERE place_id = $1", [id]);
      for (const fid of cleanFacIds) {
        await client.query(
          "INSERT INTO place_facilities (place_id, facility_id) VALUES ($1, $2)",
          [id, fid]
        );
      }
    }

    if (photoUrls !== undefined) {
      if (!Array.isArray(photoUrls) || photoUrls.length > 6) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          success: false,
          error: { code: "VALIDATION_ERROR", message: "Daftar foto maksimal 6 URL." }
        });
      }
      const cleanUrls = photoUrls.map((u) => (typeof u === "string" ? u.trim() : "")).filter(Boolean);
      for (const url of cleanUrls) {
        if (!isValidPhotoRef(url)) {
          await client.query("ROLLBACK");
          return res.status(400).json({
            success: false,
            error: { code: "VALIDATION_ERROR", message: `Referensi foto tidak valid: ${url}` }
          });
        }
      }

      await client.query("DELETE FROM place_photos WHERE place_id = $1", [id]);
      for (let i = 0; i < cleanUrls.length; i++) {
        await client.query(
          "INSERT INTO place_photos (place_id, photo_url, is_primary, uploaded_by) VALUES ($1, $2, $3, $4)",
          [id, cleanUrls[i], i === 0, req.user.id]
        );
      }
    }

    await client.query("COMMIT");

    return res.status(200).json({
      success: true,
      data: { message: "Informasi tempat berhasil diperbarui." }
    });
  } catch (err) {
    await client.query("ROLLBACK");
    next(err);
  } finally {
    client.release();
  }
});

// DELETE /api/places/:id — admin menghapus tempat
router.delete("/:id", authenticate, authorize("admin"), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(404).json({
        success: false,
        error: { code: "PLACE_NOT_FOUND", message: "Tempat tidak ditemukan." }
      });
    }

    const result = await db.query("DELETE FROM places WHERE id = $1", [id]);
    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        error: { code: "PLACE_NOT_FOUND", message: "Tempat tidak ditemukan." }
      });
    }

    return res.status(200).json({ success: true, data: { deletedId: id } });
  } catch (err) {
    next(err);
  }
});

export default router;
