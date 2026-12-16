# SuaraRuang

Platform berbasis komunitas untuk menemukan tempat sesuai kebutuhan aktivitas dan tingkat kebisingan lingkungan (*Find the right place, with the right atmosphere*).

## Struktur Proyek

```text
suararuang/
├── backend/     # REST API (Node.js + Express + PostgreSQL)
└── frontend/    # Web App (Vue 3 + Vite + Vue Router + Pinia + Leaflet)
```

## Teknologi

- **Frontend**: Vue 3, Vite, Vue Router, Pinia, Leaflet (OpenStreetMap), JavaScript, CSS
- **Backend**: Node.js (`>=22`), Express 5, ES Modules, `bcryptjs`, `jsonwebtoken`, `cookie-parser`
- **Database**: PostgreSQL 18 (`pg`)

## Menjalankan Proyek Secara Lokal

### 1. Siapkan Database PostgreSQL

Pastikan PostgreSQL berjalan dan database `db_suararuang` sudah dibuat. Salin `backend/.env.example` menjadi `backend/.env` dan sesuaikan `DB_PASSWORD` serta `JWT_SECRET`.

Jalankan migrasi skema & seed data awal:

```bash
cd backend
npm install
npm run migrate
npm run seed
```

Akun demo hasil `seed`:
- **Admin**: `admin@suararuang.id` / `Admin123!`
- **User**: `user@suararuang.id` / `User123!`

### 2. Jalankan Backend

```bash
cd backend
npm run dev
```

Backend berjalan di `http://localhost:3000`.

### 3. Jalankan Frontend

Buka terminal baru:

```bash
cd frontend
npm install
npm run dev
```

Frontend berjalan di `http://localhost:5173` dan meneruskan request `/api/*` ke backend melalui Vite proxy.

## Endpoint API Saat Ini (Phase 4)

| Method | Endpoint | Akses | Keterangan |
|---|---|---|---|
| GET | `/api/health` | Publik | Memeriksa status API & koneksi PostgreSQL |
| POST | `/api/auth/register` | Publik | Registrasi pengguna baru (`role: user`) |
| POST | `/api/auth/login` | Publik | Login dan set `HttpOnly` JWT cookie |
| POST | `/api/auth/logout` | Publik | Logout dan hapus JWT cookie |
| GET | `/api/auth/me` | Login | Mengambil data pengguna yang sedang login |
| PATCH | `/api/users/me` | Login | Memperbarui nama, avatar, atau password |
| GET | `/api/users` | Admin | Mengambil daftar semua pengguna (RBAC) |
| GET | `/api/categories` | Publik | Daftar kategori tempat |
| GET | `/api/facilities` | Publik | Daftar fasilitas master |
| GET | `/api/locations` | Publik | Daftar kota & wilayah unik |
| GET | `/api/places` | Publik | Pencarian, filter multi-kriteria (`q`, `category`, `city`, `district`, `noise`, `priceRange`, `facilities`), & sorting |
| GET | `/api/places/:id` | Publik | Detail lengkap tempat, peta, fasilitas, & statistik 1–5 |
| PATCH | `/api/places/:id` | Owner / Admin | Pembaruan info tempat oleh pemilik terverifikasi |
| POST | `/api/place-submissions/check-duplicate` | Login | Pemeriksaan duplikasi nama/alamat/koordinat |
| POST | `/api/place-submissions` | Login | Mengajukan tempat baru (`status: pending`) |
| GET | `/api/place-submissions/mine` | Login | Riwayat pengajuan tempat pengguna |
| GET | `/api/place-submissions` | Admin | Daftar pengajuan tempat untuk moderasi |
| PATCH | `/api/place-submissions/:id/review` | Admin | Menyetujui / menolak pengajuan (SQL Transaction) |
| POST | `/api/place-claims` | Login | Mengajukan klaim kepemilikan tempat |
| GET | `/api/place-claims/mine` | Login | Riwayat klaim milik pengguna |
| GET | `/api/place-claims` | Admin | Daftar klaim kepemilikan untuk moderasi |
| PATCH | `/api/place-claims/:id/review` | Admin | Verifikasi klaim kepemilikan (SQL Transaction) |
| POST | `/api/noise-ratings` | Login | Mengirim penilaian kebisingan komunitas (1–5) |
| GET | `/api/noise-ratings/mine` | Login | Riwayat penilaian kebisingan pengguna |
| POST | `/api/reviews` | Login | Menulis ulasan tempat |
| PATCH | `/api/reviews/:id/reply` | Place Owner | Tanggapan resmi pemilik tempat atas ulasan |
| PATCH | `/api/reviews/:id/moderate` | Admin | Menyembunyikan / menampilkan ulasan |
| GET, POST, DELETE | `/api/favorites` | Login | Daftar, simpan, & hapus tempat favorit |
| POST | `/api/reports` | Login | Melaporkan tempat atau ulasan bermasalah |
| GET, PATCH | `/api/reports` | Admin | Daftar & penyelesaian laporan moderasi |
