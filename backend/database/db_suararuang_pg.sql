-- Skema & data awal SuaraRuang untuk PostgreSQL
-- Jalankan setelah membuat database: CREATE DATABASE db_suararuang;

DROP TABLE IF EXISTS laporan;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS tempat;
DROP TABLE IF EXISTS artikel;

DROP TYPE IF EXISTS kebisingan_enum;
DROP TYPE IF EXISTS kategori_tempat_enum;
DROP TYPE IF EXISTS role_user_enum;

CREATE TYPE kebisingan_enum AS ENUM ('tenang', 'sedang', 'bising');
CREATE TYPE kategori_tempat_enum AS ENUM ('kafe', 'coworking', 'perpustakaan', 'umum');
CREATE TYPE role_user_enum AS ENUM ('pengguna', 'pemilik_usaha', 'admin');

-- --------------------------------------------------------
-- Tabel: artikel
-- --------------------------------------------------------
CREATE TABLE artikel (
  id SERIAL PRIMARY KEY,
  judul VARCHAR(200) NOT NULL,
  ringkasan TEXT NOT NULL
);

INSERT INTO artikel (id, judul, ringkasan) VALUES
  (1, 'Mengapa kebisingan dapat mengganggu konsentrasi?', 'Suara percakapan membuat otak terus memproses informasi yang tidak relevan.'),
  (2, 'Tips memilih tempat belajar yang nyaman', 'Cek kebisingan, stop kontak, Wi-Fi, dan jam ramai sebelum berangkat.'),
  (3, 'Dampak paparan suara keras terhadap pendengaran', 'Paparan suara keras dalam waktu lama dapat merusak pendengaran.');

SELECT setval(pg_get_serial_sequence('artikel', 'id'), (SELECT COALESCE(MAX(id), 1) FROM artikel));

-- --------------------------------------------------------
-- Tabel: tempat
-- --------------------------------------------------------
CREATE TABLE tempat (
  id SERIAL PRIMARY KEY,
  nama VARCHAR(150) NOT NULL,
  kategori kategori_tempat_enum NOT NULL,
  alamat TEXT NOT NULL,
  jam VARCHAR(50) NOT NULL,
  fasilitas JSONB NOT NULL,
  aktivitas JSONB NOT NULL,
  promo VARCHAR(255) DEFAULT '',
  kunjungan_profil INTEGER DEFAULT 0
);

INSERT INTO tempat (id, nama, kategori, alamat, jam, fasilitas, aktivitas, promo, kunjungan_profil) VALUES
  (1, 'Kopi Sudut', 'kafe', 'Jl. Contoh No. 1, Padang', '08.00-22.00', '["Wi-Fi", "Stop kontak", "Indoor"]'::jsonb, '["belajar", "bekerja"]'::jsonb, 'Diskon 10% mahasiswa', 1251),
  (2, 'Ruang Fokus Coworking', 'coworking', 'Jl. Contoh No. 2, Padang', '09.00-21.00', '["Wi-Fi", "Stop kontak", "AC", "Ruang diskusi"]'::jsonb, '["bekerja", "diskusi"]'::jsonb, '', 870),
  (3, 'Taman Baca Senja', 'perpustakaan', 'Jl. Contoh No. 3, Padang', '10.00-20.00', '["Wi-Fi", "Outdoor"]'::jsonb, '["membaca", "belajar"]'::jsonb, '', 430),
  (4, 'Warung Kopi Riuh', 'kafe', 'Jl. Contoh No. 4, Padang', '11.00-24.00', '["Wi-Fi", "Outdoor"]'::jsonb, '["bersantai", "diskusi"]'::jsonb, 'Paket kelompok', 640);

SELECT setval(pg_get_serial_sequence('tempat', 'id'), (SELECT COALESCE(MAX(id), 1) FROM tempat));

-- --------------------------------------------------------
-- Tabel: laporan
-- --------------------------------------------------------
CREATE TABLE laporan (
  id SERIAL PRIMARY KEY,
  tempat_id INTEGER NOT NULL REFERENCES tempat(id) ON DELETE CASCADE,
  kebisingan kebisingan_enum NOT NULL,
  aktivitas VARCHAR(50) NOT NULL,
  waktu VARCHAR(10) NOT NULL,
  keterangan VARCHAR(200) DEFAULT '',
  nama_pelapor VARCHAR(100) NOT NULL,
  dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO laporan (id, tempat_id, kebisingan, aktivitas, waktu, keterangan, nama_pelapor, dibuat_pada) VALUES
  (1, 1, 'tenang', 'belajar', '10:00', 'Laporan awal', 'Pengguna', '2026-12-11 06:49:51+00'),
  (2, 1, 'tenang', 'bekerja', '10:00', 'Laporan awal', 'Pengguna', '2026-12-11 06:49:51+00'),
  (3, 1, 'sedang', 'belajar', '10:00', 'Laporan awal', 'Pengguna', '2026-12-11 06:49:51+00'),
  (4, 2, 'tenang', 'bekerja', '10:00', 'Laporan awal', 'Pengguna', '2026-12-11 06:49:51+00'),
  (5, 2, 'tenang', 'diskusi', '10:00', 'Laporan awal', 'Pengguna', '2026-12-11 06:49:51+00'),
  (6, 3, 'tenang', 'membaca', '10:00', 'Laporan awal', 'Pengguna', '2026-12-11 06:49:51+00'),
  (7, 3, 'tenang', 'belajar', '10:00', 'Laporan awal', 'Pengguna', '2026-12-11 06:49:51+00'),
  (8, 4, 'bising', 'bersantai', '10:00', 'Laporan awal', 'Pengguna', '2026-12-11 06:49:51+00'),
  (9, 4, 'bising', 'diskusi', '10:00', 'Laporan awal', 'Pengguna', '2026-12-11 06:49:51+00'),
  (10, 4, 'sedang', 'bersantai', '10:00', 'Laporan awal', 'Pengguna', '2026-12-11 06:49:51+00');

SELECT setval(pg_get_serial_sequence('laporan', 'id'), (SELECT COALESCE(MAX(id), 1) FROM laporan));

-- --------------------------------------------------------
-- Tabel: users
-- --------------------------------------------------------
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  nama VARCHAR(100) NOT NULL,
  email VARCHAR(100) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  role role_user_enum DEFAULT 'pengguna',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
