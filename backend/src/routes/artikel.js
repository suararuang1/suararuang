import { Router } from "express";
import db from "../config/db.js";

const router = Router();

router.get("/", async (req, res, next) => {
  try {
    const { rows } = await db.query("SELECT * FROM artikel ORDER BY id ASC");
    res.status(200).json({ success: true, data: rows, meta: { jumlah: rows.length } });
  } catch (err) {
    next(err);
  }
});

export default router;