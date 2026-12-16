import pg from "pg";

try {
  process.loadEnvFile?.();
} catch {
  // Abaikan jika file .env tidak ada (mis. di Vercel Serverless)
}

const { Pool } = pg;

function buildPoolConfig() {
  const maxConnections = process.env.VERCEL ? 3 : 10;

  if (process.env.DATABASE_URL) {
    const useSsl = process.env.DB_SSL !== "false";
    return {
      connectionString: process.env.DATABASE_URL,
      ssl: useSsl ? { rejectUnauthorized: false } : false,
      max: maxConnections,
      idleTimeoutMillis: 10000
    };
  }

  return {
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT) || 5432,
    user: process.env.DB_USER || "postgres",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "db_suararuang",
    ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: false } : false,
    max: maxConnections,
    idleTimeoutMillis: 10000
  };
}

const pool = new Pool(buildPoolConfig());

export default pool;
