import crypto from "crypto";
import { Router } from "express";
import multer from "multer";
import db from "../config/db.js";
import { authenticate } from "../middleware/auth.js";

const MIME_TO_EXT = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp"
};

let tableReady = false;
async function ensureUploadedFilesTable() {
  if (tableReady) return;
  await db.query(`
    CREATE TABLE IF NOT EXISTS uploaded_files (
      id SERIAL PRIMARY KEY,
      filename VARCHAR(120) NOT NULL UNIQUE,
      mime_type VARCHAR(60) NOT NULL,
      data BYTEA NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);
  tableReady = true;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 3 * 1024 * 1024, // maks 3 MB per file (aman di bawah batas 4.5 MB Vercel Serverless)
    files: 6
  },
  fileFilter: (req, file, cb) => {
    if (!MIME_TO_EXT[file.mimetype]) {
      const err = new Error("Format foto harus JPG, PNG, atau WebP.");
      err.status = 400;
      err.code = "INVALID_FILE_TYPE";
      return cb(err);
    }
    cb(null, true);
  }
});

const router = Router();

// POST /api/uploads/photos — mengunggah 1–6 file foto ke PostgreSQL agar kompatibel dengan Vercel Serverless
router.post("/photos", authenticate, (req, res, next) => {
  upload.array("photos", 6)(req, res, async (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        const message =
          err.code === "LIMIT_FILE_SIZE"
            ? "Ukuran setiap foto maksimal 3 MB."
            : err.code === "LIMIT_FILE_COUNT"
              ? "Maksimal 6 foto dalam satu unggahan."
              : "Gagal memproses unggahan foto.";
        return res.status(400).json({
          success: false,
          error: { code: "UPLOAD_ERROR", message }
        });
      }
      return res.status(err.status || 400).json({
        success: false,
        error: { code: err.code || "UPLOAD_ERROR", message: err.message }
      });
    }

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        error: { code: "NO_FILES", message: "Pilih minimal 1 file foto untuk diunggah." }
      });
    }

    try {
      await ensureUploadedFilesTable();
      const urls = [];

      for (const file of req.files) {
        const ext = MIME_TO_EXT[file.mimetype] || ".jpg";
        const filename = `${crypto.randomUUID()}${ext}`;
        await db.query(
          "INSERT INTO uploaded_files (filename, mime_type, data) VALUES ($1, $2, $3)",
          [filename, file.mimetype, file.buffer]
        );
        urls.push(`/uploads/${filename}`);
      }

      return res.status(201).json({
        success: true,
        data: { urls }
      });
    } catch (dbErr) {
      next(dbErr);
    }
  });
});

export const serveUploadRouter = Router();

// GET /uploads/:filename — menyajikan file foto dari PostgreSQL
serveUploadRouter.get("/:filename", async (req, res, next) => {
  try {
    const filename = req.params.filename;
    if (!/^[a-zA-Z0-9._-]+$/.test(filename)) {
      return res.status(404).end();
    }

    await ensureUploadedFilesTable();
    const { rows } = await db.query(
      "SELECT mime_type, data FROM uploaded_files WHERE filename = $1",
      [filename]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: "FILE_NOT_FOUND", message: "File foto tidak ditemukan." }
      });
    }

    res.setHeader("Content-Type", rows[0].mime_type);
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    return res.status(200).send(rows[0].data);
  } catch (err) {
    next(err);
  }
});

export default router;
