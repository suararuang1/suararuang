import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import { Router } from "express";
import multer from "multer";
import { authenticate } from "../middleware/auth.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOADS_DIR = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : path.resolve(__dirname, "../../uploads");

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const MIME_TO_EXT = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp"
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const ext = MIME_TO_EXT[file.mimetype] || ".jpg";
    cb(null, `${crypto.randomUUID()}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 3 * 1024 * 1024, // maks 3 MB per file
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

// POST /api/uploads/photos — mengunggah 1–6 file foto (JPG, PNG, WebP)
router.post("/photos", authenticate, (req, res, next) => {
  upload.array("photos", 6)(req, res, (err) => {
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

    const urls = req.files.map((file) => `/uploads/${file.filename}`);
    return res.status(201).json({
      success: true,
      data: { urls }
    });
  });
});

export default router;
