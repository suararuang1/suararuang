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

## Endpoint API Saat Ini (Phase 7)

| Method | Endpoint | Akses | Keterangan |
|---|---|---|---|
| GET | `/api/health` | Publik | Memeriksa status API & koneksi PostgreSQL |
| POST | `/api/auth/register` | Publik | Registrasi pengguna baru (`role: user`) |
| POST | `/api/auth/login` | Publik | Login dan set `HttpOnly` JWT cookie |
| POST | `/api/auth/logout` | Publik | Logout dan hapus JWT cookie |
| GET | `/api/auth/me` | Login | Mengambil data pengguna yang sedang login |
| PATCH | `/api/users/me` | Login | Memperbarui nama, avatar, atau password |
| GET, PATCH | `/api/users`, `/api/users/:id/role` | Admin | Daftar pengguna & perubahan role (RBAC) |
| GET, POST, DELETE | `/api/categories`, `/api/facilities` | Publik / Admin | Daftar & kelola kategori tempat dan fasilitas |
| GET | `/api/locations` | Publik | Daftar kota & wilayah unik |
| GET, PATCH, DELETE | `/api/places`, `/api/places/:id` | Publik / Owner / Admin | Pencarian, detail, kelola info owner, & hapus tempat |
| POST, GET, PATCH | `/api/place-submissions` | Login / Admin | Pengajuan tempat baru, deteksi duplikasi, & verifikasi |
| POST, GET, PATCH | `/api/place-claims` | Login / Admin | Klaim kepemilikan & verifikasi admin |
| POST, GET | `/api/noise-ratings` | Login | Penilaian kebisingan komunitas (1–5) & riwayat |
| GET, POST, PATCH | `/api/reviews` | Login / Owner / Admin | Ulasan, tanggapan pemilik, & moderasi admin |
| GET, POST, DELETE | `/api/favorites` | Login | Daftar, simpan, & hapus tempat favorit |
| POST, GET, PATCH | `/api/reports` | Login / Admin | Pelaporan & penyelesaian moderasi |
| GET | `/api/dashboard/user` | Login | Ringkasan & riwayat kontribusi pribadi |
| GET | `/api/dashboard/owner` | Place Owner / Admin | Dashboard tempat milik sendiri & ulasan |
| GET | `/api/dashboard/admin` | Admin | Statistik komunitas & aktivitas terbaru |
