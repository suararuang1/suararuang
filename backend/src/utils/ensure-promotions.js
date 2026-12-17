import db from "../config/db.js";

let promotionsReady = false;

/**
 * Memastikan tabel place_promotions tersedia (aman untuk environment serverless Neon/Vercel
 * meskipun migrasi manual belum sempat dijalankan ulang).
 */
export async function ensurePromotionsTable() {
  if (promotionsReady) return;
  await db.query(`
    CREATE TABLE IF NOT EXISTS place_promotions (
      id SERIAL PRIMARY KEY,
      place_id INTEGER NOT NULL REFERENCES places(id) ON DELETE CASCADE,
      owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      package_code VARCHAR(30) NOT NULL,
      package_name VARCHAR(80) NOT NULL,
      duration_days INTEGER NOT NULL CHECK (duration_days > 0),
      price_idr INTEGER NOT NULL CHECK (price_idr >= 0),
      promo_text VARCHAR(160) NOT NULL DEFAULT '',
      payment_proof_url TEXT NOT NULL,
      payment_note VARCHAR(255) NOT NULL DEFAULT '',
      status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'stopped')),
      reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      review_note TEXT NOT NULL DEFAULT '',
      starts_at TIMESTAMPTZ,
      ends_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      reviewed_at TIMESTAMPTZ
    );
    CREATE INDEX IF NOT EXISTS idx_promotions_active ON place_promotions(place_id, status, ends_at);
    CREATE INDEX IF NOT EXISTS idx_promotions_owner ON place_promotions(owner_id);
  `);
  promotionsReady = true;
}
