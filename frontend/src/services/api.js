/**
 * Helper sederhana untuk memanggil endpoint REST API SuaraRuang.
 * Selama development, permintaan ke /api diteruskan oleh Vite proxy ke backend.
 */
export async function apiFetch(path, options = {}) {
  const response = await fetch(`/api${path}`, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...options.headers
    },
    ...options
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
