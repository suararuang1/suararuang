-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: Dec 11, 2026 at 08:17 AM
-- Server version: 10.4.32-MariaDB
-- PHP Version: 8.2.12

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `db_suararuang`
--

-- --------------------------------------------------------

--
-- Table structure for table `artikel`
--

CREATE TABLE `artikel` (
  `id` int(11) NOT NULL,
  `judul` varchar(200) NOT NULL,
  `ringkasan` text NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `artikel`
--

INSERT INTO `artikel` (`id`, `judul`, `ringkasan`) VALUES
(1, 'Mengapa kebisingan dapat mengganggu konsentrasi?', 'Suara percakapan membuat otak terus memproses informasi yang tidak relevan.'),
(2, 'Tips memilih tempat belajar yang nyaman', 'Cek kebisingan, stop kontak, Wi-Fi, dan jam ramai sebelum berangkat.'),
(3, 'Dampak paparan suara keras terhadap pendengaran', 'Paparan suara keras dalam waktu lama dapat merusak pendengaran.');

-- --------------------------------------------------------

--
-- Table structure for table `laporan`
--

CREATE TABLE `laporan` (
  `id` int(11) NOT NULL,
  `tempat_id` int(11) NOT NULL,
  `kebisingan` enum('tenang','sedang','bising') NOT NULL,
  `aktivitas` varchar(50) NOT NULL,
  `waktu` varchar(10) NOT NULL,
  `keterangan` varchar(200) DEFAULT '',
  `nama_pelapor` varchar(100) NOT NULL,
  `dibuat_pada` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `laporan`
--

INSERT INTO `laporan` (`id`, `tempat_id`, `kebisingan`, `aktivitas`, `waktu`, `keterangan`, `nama_pelapor`, `dibuat_pada`) VALUES
(1, 1, 'tenang', 'belajar', '10:00', 'Laporan awal', 'Pengguna', '2026-12-11 06:49:51'),
(2, 1, 'tenang', 'bekerja', '10:00', 'Laporan awal', 'Pengguna', '2026-12-11 06:49:51'),
(3, 1, 'sedang', 'belajar', '10:00', 'Laporan awal', 'Pengguna', '2026-12-11 06:49:51'),
(4, 2, 'tenang', 'bekerja', '10:00', 'Laporan awal', 'Pengguna', '2026-12-11 06:49:51'),
(5, 2, 'tenang', 'diskusi', '10:00', 'Laporan awal', 'Pengguna', '2026-12-11 06:49:51'),
(6, 3, 'tenang', 'membaca', '10:00', 'Laporan awal', 'Pengguna', '2026-12-11 06:49:51'),
(7, 3, 'tenang', 'belajar', '10:00', 'Laporan awal', 'Pengguna', '2026-12-11 06:49:51'),
(8, 4, 'bising', 'bersantai', '10:00', 'Laporan awal', 'Pengguna', '2026-12-11 06:49:51'),
(9, 4, 'bising', 'diskusi', '10:00', 'Laporan awal', 'Pengguna', '2026-12-11 06:49:51'),
(10, 4, 'sedang', 'bersantai', '10:00', 'Laporan awal', 'Pengguna', '2026-12-11 06:49:51');

-- --------------------------------------------------------

--
-- Table structure for table `tempat`
--

CREATE TABLE `tempat` (
  `id` int(11) NOT NULL,
  `nama` varchar(150) NOT NULL,
  `kategori` enum('kafe','coworking','perpustakaan','umum') NOT NULL,
  `alamat` text NOT NULL,
  `jam` varchar(50) NOT NULL,
  `fasilitas` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`fasilitas`)),
  `aktivitas` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`aktivitas`)),
  `promo` varchar(255) DEFAULT '',
  `kunjungan_profil` int(11) DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `tempat`
--

INSERT INTO `tempat` (`id`, `nama`, `kategori`, `alamat`, `jam`, `fasilitas`, `aktivitas`, `promo`, `kunjungan_profil`) VALUES
(1, 'Kopi Sudut', 'kafe', 'Jl. Contoh No. 1, Padang', '08.00-22.00', '[\"Wi-Fi\", \"Stop kontak\", \"Indoor\"]', '[\"belajar\", \"bekerja\"]', 'Diskon 10% mahasiswa', 1251),
(2, 'Ruang Fokus Coworking', 'coworking', 'Jl. Contoh No. 2, Padang', '09.00-21.00', '[\"Wi-Fi\", \"Stop kontak\", \"AC\", \"Ruang diskusi\"]', '[\"bekerja\", \"diskusi\"]', '', 870),
(3, 'Taman Baca Senja', 'perpustakaan', 'Jl. Contoh No. 3, Padang', '10.00-20.00', '[\"Wi-Fi\", \"Outdoor\"]', '[\"membaca\", \"belajar\"]', '', 430),
(4, 'Warung Kopi Riuh', 'kafe', 'Jl. Contoh No. 4, Padang', '11.00-24.00', '[\"Wi-Fi\", \"Outdoor\"]', '[\"bersantai\", \"diskusi\"]', 'Paket kelompok', 640);

-- --------------------------------------------------------

--
-- Table structure for table `users`
--

CREATE TABLE `users` (
  `id` int(11) NOT NULL,
  `nama` varchar(100) NOT NULL,
  `email` varchar(100) NOT NULL,
  `password` varchar(255) NOT NULL,
  `role` enum('pengguna','pemilik_usaha','admin') DEFAULT 'pengguna',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Indexes for dumped tables
--

--
-- Indexes for table `artikel`
--
ALTER TABLE `artikel`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `laporan`
--
ALTER TABLE `laporan`
  ADD PRIMARY KEY (`id`),
  ADD KEY `tempat_id` (`tempat_id`);

--
-- Indexes for table `tempat`
--
ALTER TABLE `tempat`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `email` (`email`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `artikel`
--
ALTER TABLE `artikel`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT for table `laporan`
--
ALTER TABLE `laporan`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=11;

--
-- AUTO_INCREMENT for table `tempat`
--
ALTER TABLE `tempat`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- AUTO_INCREMENT for table `users`
--
ALTER TABLE `users`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `laporan`
--
ALTER TABLE `laporan`
  ADD CONSTRAINT `laporan_ibfk_1` FOREIGN KEY (`tempat_id`) REFERENCES `tempat` (`id`) ON DELETE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
