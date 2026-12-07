# SuaraRuang API

Platform pencarian tempat berdasarkan tingkat kebisingan dan kebutuhan aktivitas.

## Tentang Proyek

SuaraRuang membantu pengguna menemukan tempat yang sesuai dengan kebutuhan aktivitas, seperti belajar, bekerja, membaca, dan bersantai, berdasarkan tingkat kebisingan lingkungan.

## Teknologi

- Node.js (versi 22 atau lebih baru)
- Express.js 5
- HTML, CSS, dan JavaScript

## Menjalankan Proyek

Install dependencies:

```bash
npm install
```

Jalankan server dalam mode pengembangan:

```bash
npm run dev
```

Server berjalan di:

```text
http://localhost:3000
```

## Endpoint API

| Method | Endpoint | Keterangan |
|---|---|---|
| GET | `/api/health` | Memeriksa status API |
| GET | `/api/tempat` | Mengambil daftar tempat |
| GET | `/api/tempat/:id` | Mengambil detail tempat |
| GET, POST | `/api/laporan` | Mengambil dan mengirim laporan kebisingan |
| GET | `/api/artikel` | Mengambil daftar artikel |

Endpoint daftar tempat mendukung parameter pencarian:

- `q`
- `kategori`
- `aktivitas`
- `kebisingan`

## Penyimpanan Data

Saat ini data masih disimpan sementara di memori melalui `src/data/store.js`. Selanjutnya penyimpanan akan dikembangkan menggunakan MySQL.