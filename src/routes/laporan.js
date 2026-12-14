
import { Router } from "express";
import db from "../config/db.js";

const router = Router();

const KEBISINGAN = ["tenang", "sedang", "bising"];
const AKTIVITAS = ["belajar", "bekerja", "membaca", "diskusi", "bersantai"];

// Mengubah nama kolom database menjadi format yang digunakan frontend.
function formatLaporan(l) {
  return {
    id: l.id,
    tempatId: l.tempat_id,
    kebisingan: l.kebisingan,
    aktivitas: l.aktivitas,
    waktu: l.waktu,
    keterangan: l.keterangan,
    namaPelapor: l.nama_pelapor,
    dibuatPada: l.dibuat_pada
  };
}

function kirimValidasi(res, message, status = 400, code = "VALIDATION_ERROR") {
  return res.status(status).json({
    success: false,
    error: { code, message }
  });
}

// GET: mengambil seluruh laporan dari database.
router.get("/", async (req, res, next) => {
  try {
    const [rows] = await db.query(
      "SELECT * FROM laporan ORDER BY id DESC"
    );

    const data = rows.map(formatLaporan);

    return res.status(200).json({
      success: true,
      data,
      meta: { jumlah: data.length }
    });
  } catch (err) {
    next(err);
  }
});

// POST: menyimpan laporan baru ke database.
router.post("/", async (req, res, next) => {
  try {
    const {
      tempatId,
      kebisingan,
      aktivitas,
      waktu,
      keterangan = "",
      namaPelapor
    } = req.body;

    // Validasi tempat.
    if (!Number.isInteger(tempatId)) {
      return kirimValidasi(res, "tempatId tidak valid.", 404, "PLACE_NOT_FOUND");
    }

    const [tempatRows] = await db.query(
      "SELECT id FROM tempat WHERE id = ?",
      [tempatId]
    );

    if (tempatRows.length === 0) {
      return kirimValidasi(res, "tempatId tidak valid.", 404, "PLACE_NOT_FOUND");
    }

    // Validasi kebisingan.
    if (!KEBISINGAN.includes(kebisingan)) {
      return kirimValidasi(res, "kebisingan harus tenang, sedang, atau bising.");
    }

    // Validasi aktivitas.
    if (!AKTIVITAS.includes(aktivitas)) {
      return kirimValidasi(
        res,
        `aktivitas harus salah satu dari: ${AKTIVITAS.join(", ")}.`
      );
    }

    // Validasi waktu.
    if (typeof waktu !== "string" || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(waktu)) {
      return kirimValidasi(res, "waktu harus berformat HH:MM.");
    }

    // Validasi nama pelapor.
    if (
      typeof namaPelapor !== "string" ||
      namaPelapor.trim().length < 3 ||
      namaPelapor.trim().length > 100
    ) {
      return kirimValidasi(res, "namaPelapor harus terdiri dari 3 sampai 100 karakter.");
    }

    // Validasi keterangan.
    if (typeof keterangan !== "string" || keterangan.length > 200) {
      return kirimValidasi(res, "keterangan maksimal 200 karakter.");
    }

    // Simpan laporan ke database.
    const [hasil] = await db.query(
      `INSERT INTO laporan
       (tempat_id, kebisingan, aktivitas, waktu, keterangan, nama_pelapor)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        tempatId,
        kebisingan,
        aktivitas,
        waktu,
        keterangan.trim(),
        namaPelapor.trim()
      ]
    );

    // Ambil kembali data laporan yang baru disimpan.
    const [rows] = await db.query(
      "SELECT * FROM laporan WHERE id = ?",
      [hasil.insertId]
    );

    const data = formatLaporan(rows[0]);

    return res.status(201).json({
      success: true,
      data
    });
  } catch (err) {
    next(err);
  }
});

export default router;
