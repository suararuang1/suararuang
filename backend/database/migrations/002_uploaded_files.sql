-- Migration 002: Tabel uploaded_files untuk menyimpan foto unggahan agar kompatibel dengan Vercel Serverless

CREATE TABLE IF NOT EXISTS uploaded_files (
  id SERIAL PRIMARY KEY,
  filename VARCHAR(120) NOT NULL UNIQUE,
  mime_type VARCHAR(60) NOT NULL,
  data BYTEA NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
