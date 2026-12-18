# SuaraRuang

Platform berbasis komunitas untuk menemukan tempat sesuai kebutuhan aktivitas dan tingkat kebisingan lingkungan (*Find the right place, with the right atmosphere*).

## Model Bisnis & Dampak Sosial
**Skema Freemium:** Gratis bagi pengunjung untuk mencari ruang serta memberi rating kebisingan; berbayar bagi pemilik usaha (UMKM) untuk promosi prioritas dan statistik lengkap.

**Dampak Sosial:** Membantu pelajar/pekerja remote menemukan ruang belajar produktif dan meningkatkan visibilitas kafe lokal.

## Struktur Proyek

```text
suararuang/
├── backend/
│   ├── database/
│   │   ├── migrations/    # Migrasi SQL PostgreSQL berurutan
│   │   ├── migrate.js
│   │   └── seed.js
│   ├── src/
│   │   ├── config/        # Koneksi pool PostgreSQL (lokal & Neon SSL)
│   │   ├── middleware/    # Logger, security headers, CORS, auth JWT, RBAC
│   │   ├── routes/        # REST API endpoints
│   │   └── utils/         # Auth helpers, duplicate detector, validators
│   ├── tests/             # Integration test suite (node --test)
│   └── server.js
└── frontend/
    ├── src/
    │   ├── assets/        # Editorial Sanctuary design tokens & base CSS
    │   ├── components/    # Navbar, Footer, PlaceCard, NoiseBadge, PlaceMap, PhotoUploader
    │   ├── router/        # Vue Router + route guards per role
    │   ├── services/      # API helper (VITE_API_BASE_URL & asset URL resolver)
    │   ├── stores/        # Pinia auth store
    │   └── views/         # Home, Explore, PlaceDetail, Submit, Favorites, Dashboards
    └── vercel.json        # Konfigurasi SPA rewrite untuk Vercel
```

## Teknologi

- **Frontend**: Vue 3, Vite, Vue Router, Pinia, Leaflet (OpenStreetMap), JavaScript, CSS
- **Backend**: Node.js (`>=22`), Express 5, ES Modules, `pg`, `bcryptjs`, `jsonwebtoken`, `cookie-parser`, `multer`
- **Database**: PostgreSQL 18 (lokal / Neon cloud)

---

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

*>Catatan: Kredensial akun evaluasi (Admin & User) dilampirkan secara khusus pada Laporan Akhir Bab III.*

### 2. Jalankan Backend & Frontend

Terminal 1 (Backend di `http://localhost:3000`):

```bash
cd backend
npm run dev
```

Terminal 2 (Frontend di `http://localhost:5173`):

```bash
cd frontend
npm install
npm run dev
```

---

## Pengujian & Audit Keamanan

Jalankan suite pengujian integrasi otomatis (`node --test`) untuk menguji auth, RBAC, upload foto, deteksi duplikasi, transaksi SQL, pencarian/filter, noise rating 1–5, ulasan, favorit, laporan, dan dashboard:

```bash
cd backend
npm test
```

Build produksi frontend:

```bash
cd frontend
npm run build
```

---

## Panduan Deployment (Neon + Vercel Backend + Vercel Frontend)

### 1. Database di Neon
1. Buat proyek baru di [Neon](https://neon.tech) dan salin connection string **`DATABASE_URL`**.
2. Jalankan migrasi dan seed ke database Neon dari PowerShell lokal:
   ```powershell
   cd backend
   $env:DATABASE_URL="postgresql://..."
   npm run migrate
   npm run seed
   Remove-Item Env:DATABASE_URL
   ```

### 2. Backend di Vercel (Serverless Express)
1. Impor repository di [Vercel](https://vercel.com), lalu atur **Root Directory** ke `backend` (Framework Preset: `Other`).
2. Entrypoint `backend/api/index.js` dan rewrite `backend/vercel.json` sudah siap otomatis, serta foto unggahan tersimpan aman di PostgreSQL (`uploaded_files`).
3. Isi **Environment Variables** pada project backend Vercel:
   - `NODE_ENV=production`
   - `DATABASE_URL=<connection-string-neon>`
   - `JWT_SECRET=<random-secret-minimal-32-karakter>`
   - `JWT_EXPIRES_IN=7d`
   - `CORS_ORIGIN=https://<domain-frontend-vercel>.vercel.app` *(hanya jika memakai `VITE_API_BASE_URL` tanpa Vercel Rewrites)*

### 3. Frontend di Vercel
1. Buat project Vercel kedua dari repository yang sama, atur **Root Directory** ke `frontend` (Framework Preset: `Vite`, Build Command: `npm run build`, Output Directory: `dist`).
2. Pilih salah satu metode koneksi ke backend Vercel Anda:
   - **Opsi A (Direkomendasikan — Cookie First-Party via Vercel Rewrites)**:
     Tambahkan rewrite untuk `/api/:path*` dan `/uploads/:path*` di [frontend/vercel.json](frontend/vercel.json) sebelum rule SPA fallback:
     ```json
     {
       "rewrites": [
         { "source": "/api/:path*", "destination": "https://<url-backend-vercel>.vercel.app/api/:path*" },
         { "source": "/uploads/:path*", "destination": "https://<url-backend-vercel>.vercel.app/uploads/:path*" },
         { "source": "/(.*)", "destination": "/index.html" }
       ]
     }
     ```
     Dengan cara ini `VITE_API_BASE_URL` cukup dikosongkan dan `CORS_ORIGIN` di backend tidak perlu diisi.
   - **Opsi B (Lintas-Domain langsung via CORS)**:
     Isi Environment Variable di frontend Vercel: `VITE_API_BASE_URL=https://<url-backend-vercel>.vercel.app` dan pastikan `CORS_ORIGIN` di backend Vercel berisi URL frontend Vercel Anda.

---

## Ringkasan Endpoint API

| Method | Endpoint | Akses | Keterangan |
|---|---|---|---|
| GET | `/api/health` | Publik | Status API & koneksi PostgreSQL |
| POST | `/api/auth/register`, `/login`, `/logout` | Publik | Registrasi (`user`), login `HttpOnly` JWT, logout |
| GET | `/api/auth/me` | Login | Profil pengguna saat ini |
| PATCH | `/api/users/me` | Login | Update nama, avatar, atau password |
| GET, PATCH | `/api/users`, `/api/users/:id/role` | Admin | Daftar pengguna & ubah role (RBAC) |
| GET, POST, DELETE | `/api/categories`, `/api/facilities` | Publik / Admin | Daftar & kelola kategori dan fasilitas |
| GET | `/api/locations` | Publik | Daftar kota & wilayah unik |
| GET, PATCH, DELETE | `/api/places`, `/api/places/:id` | Publik / Owner / Admin | Pencarian, filter AND, detail, kelola info, & hapus tempat |
| POST, GET, PATCH | `/api/place-submissions` | Login / Admin | Pengajuan tempat baru, deteksi duplikasi, & verifikasi |
| POST, GET, PATCH | `/api/place-claims` | Login / Admin | Klaim kepemilikan & verifikasi admin |
| GET, POST, PATCH | `/api/promotions` | Publik / Owner / Admin | Paket promosi berbayar, pengajuan, verifikasi admin, & penghentian awal |
| POST, GET | `/api/noise-ratings` | Login | Penilaian kebisingan komunitas (1–5) & riwayat |
| GET, POST, PATCH | `/api/reviews` | Login / Owner / Admin | Ulasan, tanggapan pemilik, & moderasi admin |
| GET, POST, DELETE | `/api/favorites` | Login | Daftar, simpan, & hapus tempat favorit |
| POST, GET, PATCH | `/api/reports` | Login / Admin | Pelaporan & penyelesaian moderasi |
| GET | `/api/dashboard/user`, `/owner`, `/admin` | Login / Owner / Admin | Dashboard kontribusi, pemilik, & admin |
| POST | `/api/uploads/photos` | Login | Unggah file foto (JPG/PNG/WebP, maks 6 file) |

## Tim Pengembang & Pembagian Tugas (Kelompok F)

| Nama Lengkap | Username GitHub | Pembagian Tugas |
| :--- | :--- | :--- |
| Fazila Nur Hasyidah | @fazilanurhasyidah02 | Homepage, navbar, pencarian, dan daftar lokasi (frontend) |
| Hayatul Rahmi | @ayaa010 | Profil bisnis, menu, dashboard, dan fitur promosi (frontend & backend) |
| Rahmad Safri | @rahmadsabri054-blip | Login, registrasi, laporan kebisingan, rating, dan detail lokasi |
| Syaifullah Hidayat | @SyaifullahHidayat-spec | Database PostgreSQL, statistik dinamis, panel admin, dan integrasi API |

## Transparansi Penggunaan AI
Pengembangan proyek ini memanfaatkan alat bantu AI untuk perancangan struktur kode awal, debugging sintaks, dan penyusunan pengujian. Seluruh logika bisnis, skema database, dan alur transaksi lintas peran telah diverifikasi serta diuji secara mandiri oleh Kelompok F.
