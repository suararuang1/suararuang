import pg from "pg";

try {
  process.loadEnvFile?.();
} catch {
  // Abaikan jika file .env tidak ada
}

const { Pool } = pg;

const pool = new Pool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 5432,
  user: process.env.DB_USER || "postgres",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "db_suararuang",
  max: 10
});

export default pool;