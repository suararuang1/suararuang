import { Router } from "express";
import db from "../config/db.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { ensurePromotionsTable } from "../utils/ensure-promotions.js";

const router = Router();

// GET /api/dashboard/user — ringkasan & riwayat kontribusi pengguna yang sedang login
router.get("/user", authenticate, async (req, res, next) => {
  try {
    const userId = req.user.id;

    const [ratingsRes, reviewsRes, submissionsRes, claimsRes, favCountRes] = await Promise.all([
      db.query(
        `SELECT nr.id, nr.place_id, p.name AS place_name, nr.rating, nr.visit_date, nr.visit_time, nr.activity, nr.comment, nr.created_at
         FROM noise_ratings nr
         JOIN places p ON p.id = nr.place_id
         WHERE nr.user_id = $1
         ORDER BY nr.created_at DESC`,
        [userId]
      ),
      db.query(
        `SELECT r.id, r.place_id, p.name AS place_name, r.comment, r.owner_reply, r.owner_replied_at, r.is_hidden, r.created_at
         FROM reviews r
         JOIN places p ON p.id = r.place_id
         WHERE r.user_id = $1
         ORDER BY r.created_at DESC`,
        [userId]
      ),
      db.query(
        `SELECT ps.id, ps.name, c.name AS category_name, ps.city, ps.status, ps.review_note, ps.approved_place_id, ps.created_at
         FROM place_submissions ps
         JOIN place_categories c ON c.id = ps.category_id
         WHERE ps.submitted_by = $1
         ORDER BY ps.created_at DESC`,
        [userId]
      ),
      db.query(
        `SELECT pc.id, pc.place_id, p.name AS place_name, pc.business_role, pc.status, pc.review_note, pc.created_at
         FROM place_claims pc
         JOIN places p ON p.id = pc.place_id
         WHERE pc.user_id = $1
         ORDER BY pc.created_at DESC`,
        [userId]
      ),
      db.query("SELECT COUNT(*)::int AS cnt FROM favorites WHERE user_id = $1", [userId])
    ]);

    return res.status(200).json({
      success: true,
      data: {
        summary: {
          noiseRatingsCount: ratingsRes.rows.length,
          reviewsCount: reviewsRes.rows.length,
          submissionsCount: submissionsRes.rows.length,
          claimsCount: claimsRes.rows.length,
          favoritesCount: favCountRes.rows[0].cnt
        },
        noiseRatings: ratingsRes.rows.map((r) => ({
          id: r.id,
          placeId: r.place_id,
          placeName: r.place_name,
          rating: r.rating,
          visitDate: r.visit_date instanceof Date ? r.visit_date.toISOString().slice(0, 10) : String(r.visit_date).slice(0, 10),
          visitTime: String(r.visit_time).slice(0, 5),
          activity: r.activity,
          comment: r.comment,
          createdAt: r.created_at
        })),
        reviews: reviewsRes.rows.map((r) => ({
          id: r.id,
          placeId: r.place_id,
          placeName: r.place_name,
          comment: r.comment,
          ownerReply: r.owner_reply,
          ownerRepliedAt: r.owner_replied_at,
          isHidden: r.is_hidden,
          createdAt: r.created_at
        })),
        submissions: submissionsRes.rows.map((s) => ({
          id: s.id,
          name: s.name,
          categoryName: s.category_name,
          city: s.city,
          status: s.status,
          reviewNote: s.review_note,
          approvedPlaceId: s.approved_place_id,
          createdAt: s.created_at
        })),
        claims: claimsRes.rows.map((c) => ({
          id: c.id,
          placeId: c.place_id,
          placeName: c.place_name,
          businessRole: c.business_role,
          status: c.status,
          reviewNote: c.review_note,
          createdAt: c.created_at
        }))
      }
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/dashboard/owner — dashboard tempat milik Place Owner terverifikasi
router.get("/owner", authenticate, authorize("place_owner", "admin"), async (req, res, next) => {
  try {
    await ensurePromotionsTable();
    const ownerId = req.user.id;

    const [placesRes, reviewsRes, promotionsRes] = await Promise.all([
      db.query(
        `SELECT
           p.id, p.name, p.city, p.district, p.operating_hours, p.price_range,
           c.name AS category_name,
           ROUND(AVG(nr.rating)::numeric, 2) AS avg_noise_rating,
           COUNT(nr.id)::int AS rating_count,
           (SELECT COUNT(*)::int FROM reviews rv WHERE rv.place_id = p.id AND rv.is_hidden = FALSE) AS review_count,
           (SELECT COUNT(*)::int FROM favorites fv WHERE fv.place_id = p.id) AS favorite_count
         FROM places p
         JOIN place_categories c ON c.id = p.category_id
         LEFT JOIN noise_ratings nr ON nr.place_id = p.id
         WHERE p.owner_id = $1
         GROUP BY p.id, c.name
         ORDER BY p.id ASC`,
        [ownerId]
      ),
      db.query(
        `SELECT
           rv.id, rv.place_id, p.name AS place_name, rv.comment, rv.owner_reply, rv.owner_replied_at, rv.created_at,
           u.name AS user_name
         FROM reviews rv
         JOIN places p ON p.id = rv.place_id
         JOIN users u ON u.id = rv.user_id
         WHERE p.owner_id = $1 AND rv.is_hidden = FALSE
         ORDER BY
           CASE WHEN rv.owner_reply IS NULL THEN 0 ELSE 1 END,
           rv.created_at DESC
         LIMIT 30`,
        [ownerId]
      ),
      db.query(
        `SELECT pp.*, p.name AS place_name
         FROM place_promotions pp
         JOIN places p ON p.id = pp.place_id
         WHERE pp.owner_id = $1
         ORDER BY pp.created_at DESC`,
        [ownerId]
      )
    ]);

    const nowMs = Date.now();
    const promotions = promotionsRes.rows.map((row) => {
      const endsAtMs = row.ends_at ? new Date(row.ends_at).getTime() : null;
      return {
        id: row.id,
        placeId: row.place_id,
        placeName: row.place_name,
        packageCode: row.package_code,
        packageName: row.package_name,
        durationDays: row.duration_days,
        priceIdr: row.price_idr,
        promoText: row.promo_text,
        paymentProofUrl: row.payment_proof_url,
        paymentNote: row.payment_note,
        status: row.status,
        isActive: row.status === "approved" && endsAtMs !== null && endsAtMs > nowMs,
        reviewNote: row.review_note,
        startsAt: row.starts_at,
        endsAt: row.ends_at,
        createdAt: row.created_at,
        reviewedAt: row.reviewed_at
      };
    });

    return res.status(200).json({
      success: true,
      data: {
        ownedPlaces: placesRes.rows.map((p) => ({
          id: p.id,
          name: p.name,
          city: p.city,
          district: p.district,
          operatingHours: p.operating_hours,
          priceRange: p.price_range,
          categoryName: p.category_name,
          avgNoiseRating: p.avg_noise_rating !== null ? Number(p.avg_noise_rating) : null,
          ratingCount: p.rating_count,
          reviewCount: p.review_count,
          favoriteCount: p.favorite_count
        })),
        reviews: reviewsRes.rows.map((r) => ({
          id: r.id,
          placeId: r.place_id,
          placeName: r.place_name,
          userName: r.user_name,
          comment: r.comment,
          ownerReply: r.owner_reply,
          ownerRepliedAt: r.owner_replied_at,
          createdAt: r.created_at
        })),
        promotions
      }
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/dashboard/admin — ringkasan statistik & aktivitas komunitas terbaru untuk Admin
router.get("/admin", authenticate, authorize("admin"), async (req, res, next) => {
  try {
    await ensurePromotionsTable();
    const [statsRes, activityRes] = await Promise.all([
      db.query(`
        SELECT
          (SELECT COUNT(*)::int FROM users) AS total_users,
          (SELECT COUNT(*)::int FROM places) AS total_places,
          (SELECT COUNT(*)::int FROM noise_ratings) AS total_noise_ratings,
          (SELECT COUNT(*)::int FROM reviews) AS total_reviews,
          (SELECT COUNT(*)::int FROM place_submissions WHERE status = 'pending') AS pending_submissions,
          (SELECT COUNT(*)::int FROM place_claims WHERE status = 'pending') AS pending_claims,
          (SELECT COUNT(*)::int FROM reports WHERE status = 'pending') AS pending_reports,
          (SELECT COUNT(*)::int FROM place_promotions WHERE status = 'pending') AS pending_promotions,
          (SELECT COUNT(*)::int FROM place_promotions WHERE status = 'approved' AND ends_at > CURRENT_TIMESTAMP) AS active_promotions,
          (SELECT COALESCE(SUM(price_idr), 0)::int FROM place_promotions WHERE status IN ('approved', 'stopped')) AS total_promotion_revenue
      `),
      db.query(`
        SELECT * FROM (
          SELECT 'noise_rating' AS type, nr.id, u.name AS actor, p.name AS target,
                 CONCAT('Rating ', nr.rating, '/5 (', nr.activity, ')') AS detail, nr.created_at
          FROM noise_ratings nr
          JOIN users u ON u.id = nr.user_id
          JOIN places p ON p.id = nr.place_id
          UNION ALL
          SELECT 'submission' AS type, ps.id, u.name AS actor, ps.name AS target,
                 CONCAT('Pengajuan tempat (', ps.status, ')') AS detail, ps.created_at
          FROM place_submissions ps
          JOIN users u ON u.id = ps.submitted_by
          UNION ALL
          SELECT 'review' AS type, rv.id, u.name AS actor, p.name AS target,
                 LEFT(rv.comment, 90) AS detail, rv.created_at
          FROM reviews rv
          JOIN users u ON u.id = rv.user_id
          JOIN places p ON p.id = rv.place_id
          UNION ALL
          SELECT 'promotion' AS type, pp.id, u.name AS actor, p.name AS target,
                 CONCAT('Promosi ', pp.package_name, ' (', pp.status, ')') AS detail, pp.created_at
          FROM place_promotions pp
          JOIN users u ON u.id = pp.owner_id
          JOIN places p ON p.id = pp.place_id
        ) feed
        ORDER BY created_at DESC
        LIMIT 15
      `)
    ]);

    const s = statsRes.rows[0];
    return res.status(200).json({
      success: true,
      data: {
        stats: {
          totalUsers: s.total_users,
          totalPlaces: s.total_places,
          totalNoiseRatings: s.total_noise_ratings,
          totalReviews: s.total_reviews,
          pendingSubmissions: s.pending_submissions,
          pendingClaims: s.pending_claims,
          pendingReports: s.pending_reports,
          pendingPromotions: s.pending_promotions,
          activePromotions: s.active_promotions,
          totalPromotionRevenue: s.total_promotion_revenue
        },
        recentActivity: activityRes.rows.map((a) => ({
          type: a.type,
          id: a.id,
          actor: a.actor,
          target: a.target,
          detail: a.detail,
          createdAt: a.created_at
        }))
      }
    });
  } catch (err) {
    next(err);
  }
});

export default router;
