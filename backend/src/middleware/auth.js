import db from "../config/db.js";
import { COOKIE_NAME, sanitizeUser, verifyAuthToken } from "../utils/auth.js";

/**
 * Memastikan request memiliki cookie JWT yang valid dan user masih ada di database.
 */
export async function authenticate(req, res, next) {
  try {
    const token = req.cookies?.[COOKIE_NAME];
    if (!token) {
      return res.status(401).json({
        success: false,
        error: { code: "UNAUTHORIZED", message: "Silakan login terlebih dahulu." }
      });
    }

    let payload;
    try {
      payload = verifyAuthToken(token);
    } catch {
      return res.status(401).json({
        success: false,
        error: { code: "INVALID_TOKEN", message: "Sesi login tidak valid atau telah berakhir." }
      });
    }

    const { rows } = await db.query(
      "SELECT id, name, email, role, avatar_url, created_at, updated_at FROM users WHERE id = $1",
      [payload.sub]
    );

    if (rows.length === 0) {
      return res.status(401).json({
        success: false,
        error: { code: "UNAUTHORIZED", message: "Akun pengguna tidak ditemukan." }
      });
    }

    req.user = sanitizeUser(rows[0]);
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Mengisi req.user jika cookie JWT valid, atau membiarkan req.user = null untuk tamu.
 */
export async function optionalAuthenticate(req, res, next) {
  try {
    const token = req.cookies?.[COOKIE_NAME];
    if (!token) {
      req.user = null;
      return next();
    }

    let payload;
    try {
      payload = verifyAuthToken(token);
    } catch {
      req.user = null;
      return next();
    }

    const { rows } = await db.query(
      "SELECT id, name, email, role, avatar_url, created_at, updated_at FROM users WHERE id = $1",
      [payload.sub]
    );
    req.user = rows.length > 0 ? sanitizeUser(rows[0]) : null;
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Role-Based Access Control (RBAC) di sisi backend.
 */
export function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: { code: "UNAUTHORIZED", message: "Silakan login terlebih dahulu." }
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: { code: "FORBIDDEN", message: "Anda tidak memiliki izin untuk mengakses fitur ini." }
      });
    }

    next();
  };
}
