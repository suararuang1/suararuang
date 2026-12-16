import db from "../config/db.js";

function normalizeText(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenOverlap(a, b) {
  const wordsA = new Set(normalizeText(a).split(" ").filter((w) => w.length >= 2));
  const wordsB = new Set(normalizeText(b).split(" ").filter((w) => w.length >= 2));
  if (wordsA.size === 0 || wordsB.size === 0) return 0;

  let matches = 0;
  for (const w of wordsA) {
    if (wordsB.has(w)) matches++;
  }
  return matches / Math.min(wordsA.size, wordsB.size);
}

/**
 * Menghitung jarak antara 2 titik koordinat dalam meter (Haversine).
 */
export function distanceInMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function evaluateCandidate(input, candidate, source) {
  const reasons = [];

  const normInputName = normalizeText(input.name);
  const normCandName = normalizeText(candidate.name);
  if (
    normInputName &&
    normCandName &&
    (normInputName === normCandName ||
      normCandName.includes(normInputName) ||
      normInputName.includes(normCandName) ||
      tokenOverlap(input.name, candidate.name) >= 0.75)
  ) {
    reasons.push("Nama tempat mirip");
  }

  const normInputAddr = normalizeText(input.address);
  const normCandAddr = normalizeText(candidate.address);
  const sameCity = !input.city || normalizeText(input.city) === normalizeText(candidate.city);
  if (
    sameCity &&
    normInputAddr &&
    normCandAddr &&
    (normInputAddr === normCandAddr ||
      normCandAddr.includes(normInputAddr) ||
      normInputAddr.includes(normCandAddr) ||
      tokenOverlap(input.address, candidate.address) >= 0.75)
  ) {
    reasons.push("Alamat mirip");
  }

  let distanceMeters = null;
  if (
    Number.isFinite(input.latitude) &&
    Number.isFinite(input.longitude) &&
    candidate.latitude !== null &&
    candidate.longitude !== null
  ) {
    const dist = distanceInMeters(
      input.latitude,
      input.longitude,
      Number(candidate.latitude),
      Number(candidate.longitude)
    );
    distanceMeters = Math.round(dist);
    if (dist <= 100) {
      reasons.push(`Lokasi berdekatan (${distanceMeters} m)`);
    }
  }

  if (reasons.length === 0) return null;

  return {
    source, // "place" | "pending_submission"
    id: candidate.id,
    name: candidate.name,
    address: candidate.address,
    city: candidate.city,
    distanceMeters,
    reasons
  };
}

/**
 * Memeriksa kemungkinan duplikasi pada tabel places dan place_submissions (pending).
 */
export async function findPossibleDuplicates({ name, address, city, latitude, longitude }) {
  const { rows: places } = await db.query(
    "SELECT id, name, address, city, latitude, longitude FROM places"
  );
  const { rows: pending } = await db.query(
    "SELECT id, name, address, city, latitude, longitude FROM place_submissions WHERE status = 'pending'"
  );

  const input = {
    name,
    address,
    city,
    latitude: latitude !== null && latitude !== undefined && latitude !== "" ? Number(latitude) : null,
    longitude: longitude !== null && longitude !== undefined && longitude !== "" ? Number(longitude) : null
  };

  const duplicates = [];

  for (const p of places) {
    const match = evaluateCandidate(input, p, "place");
    if (match) duplicates.push(match);
  }

  for (const s of pending) {
    const match = evaluateCandidate(input, s, "pending_submission");
    if (match) duplicates.push(match);
  }

  return duplicates;
}
