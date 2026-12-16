-- Migration 001: Skema relasional awal SuaraRuang (12 tabel)
-- Menggantikan tabel prototipe lama (tempat, laporan, artikel, users)

DROP TABLE IF EXISTS laporan CASCADE;
DROP TABLE IF EXISTS tempat CASCADE;
DROP TABLE IF EXISTS artikel CASCADE;
DROP TABLE IF EXISTS reports CASCADE;
DROP TABLE IF EXISTS favorites CASCADE;
DROP TABLE IF EXISTS reviews CASCADE;
DROP TABLE IF EXISTS noise_ratings CASCADE;
DROP TABLE IF EXISTS place_claims CASCADE;
DROP TABLE IF EXISTS place_submissions CASCADE;
DROP TABLE IF EXISTS place_photos CASCADE;
DROP TABLE IF EXISTS place_facilities CASCADE;
DROP TABLE IF EXISTS places CASCADE;
DROP TABLE IF EXISTS facilities CASCADE;
DROP TABLE IF EXISTS place_categories CASCADE;
DROP TABLE IF EXISTS users CASCADE;

DROP TYPE IF EXISTS kebisingan_enum;
DROP TYPE IF EXISTS kategori_tempat_enum;
DROP TYPE IF EXISTS role_user_enum;
DROP TYPE IF EXISTS user_role_enum;
DROP TYPE IF EXISTS price_range_enum;
DROP TYPE IF EXISTS moderation_status_enum;
DROP TYPE IF EXISTS report_target_enum;
DROP TYPE IF EXISTS report_status_enum;

CREATE TYPE user_role_enum AS ENUM ('user', 'place_owner', 'admin');
CREATE TYPE price_range_enum AS ENUM ('free', 'budget', 'moderate', 'expensive');
CREATE TYPE moderation_status_enum AS ENUM ('pending', 'approved', 'rejected');
CREATE TYPE report_target_enum AS ENUM ('place', 'review');
CREATE TYPE report_status_enum AS ENUM ('pending', 'resolved', 'dismissed');

-- 1. users
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role user_role_enum NOT NULL DEFAULT 'user',
  avatar_url TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. place_categories
CREATE TABLE place_categories (
  id SERIAL PRIMARY KEY,
  name VARCHAR(80) NOT NULL UNIQUE,
  slug VARCHAR(80) NOT NULL UNIQUE,
  description TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 3. facilities
CREATE TABLE facilities (
  id SERIAL PRIMARY KEY,
  name VARCHAR(80) NOT NULL UNIQUE,
  slug VARCHAR(80) NOT NULL UNIQUE,
  icon VARCHAR(50) DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 4. places (tempat yang sudah disetujui dan tampil publik)
CREATE TABLE places (
  id SERIAL PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  category_id INTEGER NOT NULL REFERENCES place_categories(id) ON DELETE RESTRICT,
  description TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL,
  city VARCHAR(100) NOT NULL,
  district VARCHAR(100) NOT NULL DEFAULT '',
  latitude NUMERIC(9, 6),
  longitude NUMERIC(9, 6),
  operating_hours VARCHAR(100) NOT NULL DEFAULT '',
  price_range price_range_enum NOT NULL DEFAULT 'moderate',
  owner_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 5. place_facilities (relasi many-to-many places <-> facilities)
CREATE TABLE place_facilities (
  place_id INTEGER NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  facility_id INTEGER NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
  PRIMARY KEY (place_id, facility_id)
);

-- 6. place_photos
CREATE TABLE place_photos (
  id SERIAL PRIMARY KEY,
  place_id INTEGER NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  photo_url TEXT NOT NULL,
  caption VARCHAR(200) DEFAULT '',
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  uploaded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 7. place_submissions (pengajuan tempat baru sebelum verifikasi admin)
CREATE TABLE place_submissions (
  id SERIAL PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  category_id INTEGER NOT NULL REFERENCES place_categories(id) ON DELETE RESTRICT,
  description TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL,
  city VARCHAR(100) NOT NULL,
  district VARCHAR(100) NOT NULL DEFAULT '',
  latitude NUMERIC(9, 6),
  longitude NUMERIC(9, 6),
  operating_hours VARCHAR(100) NOT NULL DEFAULT '',
  price_range price_range_enum NOT NULL DEFAULT 'moderate',
  facilities_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  photo_urls_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  additional_info TEXT DEFAULT '',
  submitted_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status moderation_status_enum NOT NULL DEFAULT 'pending',
  reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  review_note TEXT DEFAULT '',
  approved_place_id INTEGER REFERENCES places(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at TIMESTAMPTZ
);

-- 8. place_claims (klaim kepemilikan tempat oleh Place Owner)
CREATE TABLE place_claims (
  id SERIAL PRIMARY KEY,
  place_id INTEGER NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  business_role VARCHAR(100) NOT NULL,
  proof_note TEXT NOT NULL,
  proof_url TEXT DEFAULT '',
  status moderation_status_enum NOT NULL DEFAULT 'pending',
  reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  review_note TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at TIMESTAMPTZ
);

-- 9. noise_ratings (skala 1-5 dari komunitas)
CREATE TABLE noise_ratings (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  place_id INTEGER NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  visit_date DATE NOT NULL,
  visit_time TIME NOT NULL,
  activity VARCHAR(60) NOT NULL,
  comment TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (user_id, place_id, visit_date, visit_time)
);

-- 10. reviews (ulasan tempat dan tanggapan pemilik)
CREATE TABLE reviews (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  place_id INTEGER NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  comment TEXT NOT NULL,
  owner_reply TEXT DEFAULT NULL,
  owner_replied_at TIMESTAMPTZ,
  is_hidden BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 11. favorites (tempat favorit pengguna)
CREATE TABLE favorites (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  place_id INTEGER NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (user_id, place_id)
);

-- 12. reports (laporan tempat atau ulasan bermasalah)
CREATE TABLE reports (
  id SERIAL PRIMARY KEY,
  reporter_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type report_target_enum NOT NULL,
  target_id INTEGER NOT NULL,
  reason VARCHAR(120) NOT NULL,
  description TEXT DEFAULT '',
  status report_status_enum NOT NULL DEFAULT 'pending',
  handled_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  resolution_note TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resolved_at TIMESTAMPTZ
);

-- Indexes untuk pencarian & performa query
CREATE INDEX idx_places_category ON places(category_id);
CREATE INDEX idx_places_city ON places(LOWER(city));
CREATE INDEX idx_noise_ratings_place ON noise_ratings(place_id);
CREATE INDEX idx_reviews_place ON reviews(place_id);
CREATE INDEX idx_submissions_status ON place_submissions(status);
CREATE INDEX idx_claims_status ON place_claims(status);
CREATE INDEX idx_reports_status ON reports(status);
