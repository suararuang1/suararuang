import { Router } from "express";
import db from "../config/db.js";
import { authenticate } from "../middleware/auth.js";
import {
  COOKIE_NAME,
  getCookieOptions,
  hashPassword,
  sanitizeUser,
  signAuthToken,
  verifyPassword
} from "../utils/auth.js";

const router = Router();
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validationError(res, message, status = 400, code = "VALIDATION_ERROR") {
  return res.status(status).json({
    success: false,
    error: { code, message }
  });
}

// POST /api/auth/register — mendaftarkan pengguna baru (role selalu 'user')
router.post("/register", async (req, res, next) => {
  try {
    const { name, email, password } = req.body ?? {};

    if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 100) {
      return validationError(res, "Nama harus terdiri dari 2 sampai 100 karakter.");
    }

    if (typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
      return validationError(res, "Format email tidak valid.");
    }

    if (typeof password !== "string" || password.length < 8) {
      return validationError(res, "Password minimal 8 karakter.");
    }

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    const existing = await db.query("SELECT id FROM users WHERE email = $1", [cleanEmail]);
    if (existing.rowCount > 0) {
      return validationError(res, "Email sudah terdaftar.", 409, "EMAIL_EXISTS");
    }

    const passwordHash = await hashPassword(password);
    const { rows } = await db.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'user')
       RETURNING id, name, email, role, avatar_url, created_at, updated_at`,
      [cleanName, cleanEmail, passwordHash]
    );

    const user = sanitizeUser(rows[0]);
    const token = signAuthToken(user);
    res.cookie(COOKIE_NAME, token, getCookieOptions());

    return res.status(201).json({
      success: true,
      data: { user }
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login — autentikasi dan set HttpOnly cookie
router.post("/login", async (req, res, next) => {
  try {
    const { email, password } = req.body ?? {};

    if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
      return validationError(res, "Email dan password wajib diisi.");
    }

    const cleanEmail = email.trim().toLowerCase();
    const { rows } = await db.query(
      "SELECT id, name, email, password_hash, role, avatar_url, created_at, updated_at FROM users WHERE email = $1",
      [cleanEmail]
    );

    if (rows.length === 0) {
      return validationError(res, "Email atau password salah.", 401, "INVALID_CREDENTIALS");
    }

    const row = rows[0];
    const match = await verifyPassword(password, row.password_hash);
    if (!match) {
      return validationError(res, "Email atau password salah.", 401, "INVALID_CREDENTIALS");
    }

    const user = sanitizeUser(row);
    const token = signAuthToken(user);
    res.cookie(COOKIE_NAME, token, getCookieOptions());

    return res.status(200).json({
      success: true,
      data: { user }
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/logout — hapus HttpOnly cookie
router.post("/logout", (req, res) => {
  const { maxAge, ...clearOpts } = getCookieOptions();
  res.clearCookie(COOKIE_NAME, clearOpts);

  return res.status(200).json({
    success: true,
    data: { message: "Berhasil logout." }
  });
});

// GET /api/auth/me — mengambil profil pengguna yang sedang login
router.get("/me", authenticate, (req, res) => {
  return res.status(200).json({
    success: true,
    data: { user: req.user }
  });
});

export default router;
