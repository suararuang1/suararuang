import { Router } from "express";
import db from "../config/db.js";

const router = Router();
const KEBISINGAN = ["tenang", "sedang", "bising"];
const bersih = (v) => String(v || "").trim().toLowerCase();

function hitungStatistik(daftarLaporan) {
  const hitung = { tenang: 0, sedang: 0, bising: 0 };
  for (const l of daftarLaporan) {
    if (hitung[l.kebisingan] !== undefined) hitung[l.kebisingan]++;
  }
  const total = daftarLaporan.length;
  const persen = Object.fromEntries(
    KEBISINGAN.map((k) => [k, total ? Math.round((hitung[k] / total) * 100) : 0])
  );
  const dominan = total ? KEBISINGAN.reduce((a, b) => (hitung[b] > hitung[a] ? b : a)) : null;
  return { total, persen, dominan };
}

router.get("/", async (req, res, next) => {
  try {
    const q = bersih(req.query.q);
    const kategori = bersih(req.query.kategori);
    const aktivitas = bersih(req.query.aktivitas);
    const kebisingan = bersih(req.query.kebisingan);

    const { rows: rowsTempat } = await db.query("SELECT * FROM tempat ORDER BY id ASC");
    const { rows: rowsLaporan } = await db.query("SELECT * FROM laporan");

    const hasil = rowsTempat
      .map((t) => {
        const fasilitasArr = typeof t.fasilitas === "string" ? JSON.parse(t.fasilitas) : t.fasilitas;
        const aktivitasArr = typeof t.aktivitas === "string" ? JSON.parse(t.aktivitas) : t.aktivitas;
        const laporanTempat = rowsLaporan.filter((l) => l.tempat_id === t.id);

        return {
          id: t.id,
          nama: t.nama,
          kategori: t.kategori,
          alamat: t.alamat,
          jam: t.jam,
          fasilitas: fasilitasArr,
          aktivitas: aktivitasArr,
          promo: t.promo,
          kunjunganProfil: t.kunjungan_profil,
          statistik: hitungStatistik(laporanTempat)
        };
      })
      .filter(
        (t) =>
          `${t.nama} ${t.alamat}`.toLowerCase().includes(q) &&
          (!kategori || t.kategori === kategori) &&
          (!aktivitas || t.aktivitas.includes(aktivitas)) &&
          (!kebisingan || t.statistik.dominan === kebisingan)
      );

    res.status(200).json({ success: true, data: hasil, meta: { jumlah: hasil.length, q, kategori, aktivitas, kebisingan } });
  } catch (err) {
    next(err);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(404).json({ success: false, error: { code: "PLACE_NOT_FOUND", message: "Tempat tidak ditemukan." } });
    }

    const { rows: rowsTempat } = await db.query("SELECT * FROM tempat WHERE id = $1", [id]);
    if (rowsTempat.length === 0) {
      return res.status(404).json({ success: false, error: { code: "PLACE_NOT_FOUND", message: "Tempat tidak ditemukan." } });
    }

    await db.query("UPDATE tempat SET kunjungan_profil = kunjungan_profil + 1 WHERE id = $1", [id]);

    const t = rowsTempat[0];
    const { rows: rowsLaporan } = await db.query("SELECT * FROM laporan WHERE tempat_id = $1 ORDER BY id DESC", [id]);

    const riwayat = rowsLaporan.map((l) => ({
      id: l.id,
      tempatId: l.tempat_id,
      kebisingan: l.kebisingan,
      aktivitas: l.aktivitas,
      waktu: l.waktu,
      keterangan: l.keterangan,
      namaPelapor: l.nama_pelapor,
      dibuatPada: l.dibuat_pada
    }));

    return res.status(200).json({
      success: true,
      data: {
        id: t.id,
        nama: t.nama,
        kategori: t.kategori,
        alamat: t.alamat,
        jam: t.jam,
        fasilitas: typeof t.fasilitas === "string" ? JSON.parse(t.fasilitas) : t.fasilitas,
        aktivitas: typeof t.aktivitas === "string" ? JSON.parse(t.aktivitas) : t.aktivitas,
        promo: t.promo,
        kunjunganProfil: t.kunjungan_profil + 1,
        statistik: hitungStatistik(rowsLaporan),
        laporan: riwayat
      }
    });
  } catch (err) {
    next(err);
  }
});

export default router;