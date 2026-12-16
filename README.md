# SuaraRuang

Platform berbasis komunitas untuk menemukan tempat sesuai kebutuhan aktivitas dan tingkat kebisingan lingkungan (*Find the right place, with the right atmosphere*).

## Struktur Proyek

```text
suararuang/
├── backend/     # REST API (Node.js + Express + PostgreSQL)
└── frontend/    # Web App (Vue 3 + Vite + Vue Router)
```

## Teknologi

- **Frontend**: Vue 3, Vite, Vue Router, JavaScript, CSS
- **Backend**: Node.js (`>=22`), Express 5, ES Modules
- **Database**: PostgreSQL 18 (`pg`)

## Menjalankan Proyek Secara Lokal

### 1. Siapkan Database PostgreSQL

Pastikan PostgreSQL berjalan, buat database `db_suararuang`, lalu jalankan skema awal:

```bash
psql -U postgres -c "CREATE DATABASE db_suararuang;"
psql -U postgres -d db_suararuang -f backend/database/db_suararuang_pg.sql
```

Salin `backend/.env.example` menjadi `backend/.env` dan sesuaikan `DB_PASSWORD`.

### 2. Jalankan Backend

```bash
cd backend
npm install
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

## Endpoint API Saat Ini

| Method | Endpoint | Keterangan |
|---|---|---|
| GET | `/api/health` | Memeriksa status API & koneksi PostgreSQL |
| GET | `/api/tempat` | Mengambil daftar tempat |
| GET | `/api/tempat/:id` | Mengambil detail tempat |
| GET, POST | `/api/laporan` | Mengambil dan mengirim laporan kebisingan |
| GET | `/api/artikel` | Mengambil daftar artikel |
