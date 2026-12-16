import { Router } from "express";
import db from "../config/db.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { hashPassword, sanitizeUser, verifyPassword } from "../utils/auth.js";
import { isValidPhotoRef } from "../utils/validators.js";

const router = Router();

// PATCH /api/users/me — memperbarui profil pengguna yang sedang login
router.patch("/me", authenticate, async (req, res, next) => {
  try {
    const { name, avatarUrl, currentPassword, newPassword } = req.body ?? {};
    const updates = [];
    const values = [];

    if (name !== undefined) {
      if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 100) {
        return res.status(400).json({
          success: false,
          error: { code: "VALIDATION_ERROR", message: "Nama harus terdiri dari 2 sampai 100 karakter." }
        });
      }
      values.push(name.trim());
      updates.push(`name = $${values.length}`);
    }

    if (avatarUrl !== undefined) {
      if (typeof avatarUrl !== "string" || avatarUrl.length > 500 || (avatarUrl.trim() && !isValidPhotoRef(avatarUrl))) {
        return res.status(400).json({
          success: false,
          error: { code: "VALIDATION_ERROR", message: "Referensi foto avatar tidak valid." }
        });
      }
      values.push(avatarUrl.trim());
      updates.push(`avatar_url = $${values.length}`);
    }

    if (newPassword !== undefined) {
      if (typeof currentPassword !== "string" || !currentPassword) {
        return res.status(400).json({
          success: false,
          error: { code: "VALIDATION_ERROR", message: "Password saat ini wajib diisi untuk mengganti password." }
        });
      }
      if (typeof newPassword !== "string" || newPassword.length < 8) {
        return res.status(400).json({
          success: false,
          error: { code: "VALIDATION_ERROR", message: "Password baru minimal 8 karakter." }
        });
      }

      const { rows: pwRows } = await db.query(
        "SELECT password_hash FROM users WHERE id = $1",
        [req.user.id]
      );
      const valid = await verifyPassword(currentPassword, pwRows[0].password_hash);
      if (!valid) {
        return res.status(401).json({
          success: false,
          error: { code: "INVALID_CREDENTIALS", message: "Password saat ini tidak sesuai." }
        });
      }

      const newHash = await hashPassword(newPassword);
      values.push(newHash);
      updates.push(`password_hash = $${values.length}`);
    }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Tidak ada data profil yang diperbarui." }
      });
    }

    updates.push("updated_at = CURRENT_TIMESTAMP");
    values.push(req.user.id);

    const { rows } = await db.query(
      `UPDATE users
       SET ${updates.join(", ")}
       WHERE id = $${values.length}
       RETURNING id, name, email, role, avatar_url, created_at, updated_at`,
      values
    );

    return res.status(200).json({
      success: true,
      data: { user: sanitizeUser(rows[0]) }
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/users — khusus admin untuk melihat daftar pengguna (pengujian RBAC)
router.get("/", authenticate, authorize("admin"), async (req, res, next) => {
  try {
    const { rows } = await db.query(
      "SELECT id, name, email, role, avatar_url, created_at, updated_at FROM users ORDER BY id ASC"
    );
    const users = rows.map(sanitizeUser);

    return res.status(200).json({
      success: true,
      data: users,
      meta: { jumlah: users.length }
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/users/:id/role — khusus admin untuk mengubah role pengguna (dilarang mengubah akun sendiri)
router.patch("/:id/role", authenticate, authorize("admin"), async (req, res, next) => {
  try {
    const targetId = Number(req.params.id);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      return res.status(404).json({
        success: false,
        error: { code: "USER_NOT_FOUND", message: "Pengguna tidak ditemukan." }
      });
    }

    if (targetId === req.user.id) {
      return res.status(400).json({
        success: false,
        error: { code: "CANNOT_CHANGE_OWN_ROLE", message: "Admin tidak dapat mengubah peran akunnya sendiri." }
      });
    }

    const { role } = req.body ?? {};
    if (!["user", "place_owner", "admin"].includes(role)) {
      return res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Role harus user, place_owner, atau admin." }
      });
    }

    const { rows } = await db.query(
      `UPDATE users
       SET role = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2
       RETURNING id, name, email, role, avatar_url, created_at, updated_at`,
      [role, targetId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: "USER_NOT_FOUND", message: "Pengguna tidak ditemukan." }
      });
    }

    return res.status(200).json({
      success: true,
      data: { user: sanitizeUser(rows[0]) }
    });
  } catch (err) {
    next(err);
  }
});

export default router;
