const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

/**
 * Mengubah path aset lokal (/uploads/...) agar tetap bekerja baik saat
 * memakai proxy (dev/Vercel rewrites) maupun lintas-domain (VITE_API_BASE_URL).
 */
export function resolveAssetUrl(url) {
  if (!url) return "";
  if (url.startsWith("/uploads/") && API_BASE) {
    return `${API_BASE}${url}`;
  }
  return url;
}

/**
 * Helper untuk memanggil endpoint REST API SuaraRuang.
 */
export async function apiFetch(path, options = {}) {
  const isFormData = options.body instanceof FormData;
  const headers = isFormData
    ? { ...options.headers }
    : { "Content-Type": "application/json", ...options.headers };

  const response = await fetch(`${API_BASE}/api${path}`, {
    credentials: "include",
    ...options,
    headers
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const message = payload?.error?.message || `Request gagal (${response.status})`;
    const err = new Error(message);
    err.status = response.status;
    err.code = payload?.error?.code;
    err.data = payload?.data;
    throw err;
  }

  return payload;
}
