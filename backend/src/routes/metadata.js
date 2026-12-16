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

export default router;
