// Script data awal (seeder) database PostgreSQL SuaraRuang
import bcrypt from "bcryptjs";
import db from "../src/config/db.js";

const CATEGORIES = [
  { name: "Kafe", slug: "kafe", description: "Kedai kopi dan kafe untuk belajar, bekerja, atau bersantai." },
  { name: "Coworking Space", slug: "coworking-space", description: "Ruang kerja bersama dengan fasilitas produktivitas." },
  { name: "Perpustakaan", slug: "perpustakaan", description: "Ruang baca dan belajar dengan suasana tenang." },
  { name: "Ruang Publik", slug: "ruang-publik", description: "Taman, ruang komunitas, dan area terbuka umum." }
];

const FACILITIES = [
  { name: "Wi-Fi", slug: "wifi", icon: "wifi" },
  { name: "Stopkontak", slug: "stopkontak", icon: "plug" },
  { name: "AC", slug: "ac", icon: "wind" },
  { name: "Toilet", slug: "toilet", icon: "bath" },
  { name: "Area Indoor", slug: "indoor", icon: "home" },
  { name: "Area Outdoor", slug: "outdoor", icon: "trees" },
  { name: "Parkir", slug: "parkir", icon: "car" },
  { name: "Makanan & Minuman", slug: "makanan-minuman", icon: "coffee" }
];

const INITIAL_PLACES = [
  {
    name: "Kopi Sudut",
    categorySlug: "kafe",
    description: "Kafe nyaman dengan pencahayaan hangat dan area duduk khusus laptop.",
    address: "Jl. Contoh No. 1, Padang",
    city: "Padang",
    district: "Padang Barat",
    latitude: -0.947083,
    longitude: 100.354278,
    operatingHours: "08:00 - 22:00",
    priceRange: "budget",
    facilitySlugs: ["wifi", "stopkontak", "indoor", "makanan-minuman"],
    photoUrl: "/images/places/kopi-sudut.jpg"
  },
  {
    name: "Ruang Fokus Coworking",
    categorySlug: "coworking-space",
    description: "Ruang kerja bersama dengan meja ergonomis dan ruang diskusi terpisah.",
    address: "Jl. Contoh No. 2, Padang",
    city: "Padang",
    district: "Padang Timur",
    latitude: -0.93821,
    longitude: 100.36945,
    operatingHours: "09:00 - 21:00",
    priceRange: "moderate",
    facilitySlugs: ["wifi", "stopkontak", "ac", "toilet", "indoor"],
    photoUrl: "/images/places/ruang-fokus-coworking.jpg"
  },
  {
    name: "Taman Baca Senja",
    categorySlug: "perpustakaan",
    description: "Perpustakaan komunitas dengan koleksi buku bacaan dan taman terbuka.",
    address: "Jl. Contoh No. 3, Padang",
    city: "Padang",
    district: "Padang Utara",
    latitude: -0.91542,
    longitude: 100.35118,
    operatingHours: "10:00 - 20:00",
    priceRange: "free",
    facilitySlugs: ["wifi", "outdoor", "toilet"],
    photoUrl: "/images/places/taman-baca-senja.jpg"
  },
  {
    name: "Warung Kopi Riuh",
    categorySlug: "kafe",
    description: "Tempat nongkrong santai dengan area outdoor luas untuk berdiskusi kelompok.",
    address: "Jl. Contoh No. 4, Padang",
    city: "Padang",
    district: "Padang Selatan",
    latitude: -0.95891,
    longitude: 100.36012,
    operatingHours: "11:00 - 24:00",
    priceRange: "budget",
    facilitySlugs: ["wifi", "outdoor", "parkir", "makanan-minuman"],
    photoUrl: "/images/places/warung-kopi-riuh.jpg"
  }
];

async function runSeed() {
  const client = await db.connect();

  try {
    await client.query("BEGIN");

    // 1. Seed categories
    for (const cat of CATEGORIES) {
      await client.query(
        `INSERT INTO place_categories (name, slug, description)
         VALUES ($1, $2, $3)
         ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description`,
        [cat.name, cat.slug, cat.description]
      );
    }

    // 2. Seed facilities
    for (const fac of FACILITIES) {
      await client.query(
        `INSERT INTO facilities (name, slug, icon)
         VALUES ($1, $2, $3)
         ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, icon = EXCLUDED.icon`,
        [fac.name, fac.slug, fac.icon]
      );
    }

    // 3. Seed demo users (admin & regular user)
    const adminPasswordHash = await bcrypt.hash("Admin123!", 10);
    const userPasswordHash = await bcrypt.hash("User123!", 10);

    await client.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'admin')
       ON CONFLICT (email) DO NOTHING`,
      ["Admin SuaraRuang", "admin@suararuang.id", adminPasswordHash]
    );

    const { rows: adminRows } = await client.query(
      "SELECT id FROM users WHERE email = $1",
      ["admin@suararuang.id"]
    );
    const adminId = adminRows[0].id;

    await client.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'user')
       ON CONFLICT (email) DO NOTHING`,
      ["Pengguna Demo", "user@suararuang.id", userPasswordHash]
    );

    // 4. Seed 4 initial places (hanya jika tabel places masih kosong)
    const { rows: placeCountRows } = await client.query("SELECT COUNT(*)::int AS cnt FROM places");
    if (placeCountRows[0].cnt === 0) {
      const { rows: catRows } = await client.query("SELECT id, slug FROM place_categories");
      const catMap = Object.fromEntries(catRows.map((c) => [c.slug, c.id]));

      const { rows: facRows } = await client.query("SELECT id, slug FROM facilities");
      const facMap = Object.fromEntries(facRows.map((f) => [f.slug, f.id]));

      for (const p of INITIAL_PLACES) {
        const { rows: inserted } = await client.query(
          `INSERT INTO places
            (name, category_id, description, address, city, district, latitude, longitude, operating_hours, price_range, created_by)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
           RETURNING id`,
          [
            p.name,
            catMap[p.categorySlug],
            p.description,
            p.address,
            p.city,
            p.district,
            p.latitude,
            p.longitude,
            p.operatingHours,
            p.priceRange,
            adminId
          ]
        );

        const placeId = inserted[0].id;
        for (const fSlug of p.facilitySlugs) {
          if (facMap[fSlug]) {
            await client.query(
              `INSERT INTO place_facilities (place_id, facility_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
              [placeId, facMap[fSlug]]
            );
          }
        }

        if (p.photoUrl) {
          await client.query(
            `INSERT INTO place_photos (place_id, photo_url, caption, is_primary, uploaded_by)
             VALUES ($1, $2, $3, TRUE, $4)`,
            [placeId, p.photoUrl, p.name, adminId]
          );
        }
      }
    }

    await client.query("COMMIT");
    console.log("Seed database berhasil dijalankan.");
    console.log("Akun demo:");
    console.log("- Admin : admin@suararuang.id / Admin123!");
    console.log("- User  : user@suararuang.id / User123!");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
    await db.end();
  }
}

runSeed().catch((err) => {
  console.error("Seed gagal:", err.message);
  process.exit(1);
});
