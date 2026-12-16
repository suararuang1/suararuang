/**
 * Memvalidasi path foto lokal hasil upload (/uploads/...), aset bawaan (/images/...),
 * atau URL http(s) yang aman.
 */
export function isValidPhotoRef(value) {
  if (typeof value !== "string" || !value.trim()) return false;
  const trimmed = value.trim();

  if (trimmed.startsWith("/uploads/") || trimmed.startsWith("/images/")) {
    return /^\/(?:uploads|images)\/[a-zA-Z0-9/._-]+$/.test(trimmed) && !trimmed.includes("..");
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}
