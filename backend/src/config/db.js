import pg from "pg";

try {
  process.loadEnvFile?.();
} catch {
  // Abaikan jika file .env tidak ada (mis. environment variables diset oleh platform deploy)
}

const { Pool } = pg;

function buildPoolConfig() {
  if (process.env.DATABASE_URL) {
    const useSsl = process.env.DB_SSL !== "false";
    return {
      connectionString: process.env.DATABASE_URL,
      ssl: useSsl ? { rejectUnauthorized: false } : false,
      max: 10
    };
  }

  return {
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT) || 5432,
    user: process.env.DB_USER || "postgres",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "db_suararuang",
    ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: false } : false,
    max: 10
  };
}

const pool = new Pool(buildPoolConfig());

export default pool;
