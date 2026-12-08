// AlbaniaGuide API server
const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const { db, UPLOADS_DIR, LANGS, TEXT_FIELDS } = require("./db");

const PORT = process.env.PORT || 3000;
// Admin password (can also be set with the ADMIN_PASSWORD environment variable)
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "Admin123@";

const app = express();
app.use(express.json({ limit: "2mb" }));
app.use("/uploads", express.static(UPLOADS_DIR, { maxAge: "7d" }));

// ---------- helpers ----------
const photoUrl = (f) => `/uploads/${f}`;
const pickLang = (req) => (LANGS.includes(req.query.lang) ? req.query.lang : "en");
const camel = (f) => f.replace(/_([a-z])/g, (_, c) => c.toUpperCase()); // best_time -> bestTime

function slugify(s) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

// Texts for one city in one language, falling back to English when a field is empty
function cityTexts(cityId, lang) {
  const get = db.prepare("SELECT * FROM city_translations WHERE city_id = ? AND lang = ?");
  const t = get.get(cityId, lang) || {};
  const en = lang === "en" ? t : get.get(cityId, "en") || {};
  const out = {};
  for (const f of TEXT_FIELDS) out[f] = t[f] || en[f] || "";
  return {
    tagline: out.tagline, region: out.region, summary: out.summary, history: out.history,
    culture: out.culture, bestTime: out.best_time,
    day: { morning: out.day_morning, lunch: out.day_lunch, afternoon: out.day_afternoon, evening: out.day_evening },
  };
}

function coverOf(cityId) {
  const p = db.prepare("SELECT file_name FROM photos WHERE city_id = ? ORDER BY is_cover DESC, position, id LIMIT 1").get(cityId);
  return p ? photoUrl(p.file_name) : null;
}

function photosOf(cityId) {
  return db.prepare("SELECT * FROM photos WHERE city_id = ? ORDER BY is_cover DESC, position, id").all(cityId)
    .map((p) => ({ id: p.id, url: photoUrl(p.file_name), caption: p.caption, isCover: !!p.is_cover }));
}

function attractionsOf(cityId, lang) {
  return db.prepare(`SELECT a.id, t.name tn, t.description td, e.name en_n, e.description en_d
    FROM attractions a
    LEFT JOIN attraction_translations t ON t.attraction_id = a.id AND t.lang = ?
    LEFT JOIN attraction_translations e ON e.attraction_id = a.id AND e.lang = 'en'
    WHERE a.city_id = ? ORDER BY a.position, a.id`).all(lang, cityId)
    .map((r) => ({ name: r.tn || r.en_n || "", description: r.td || r.en_d || "" }));
}

function foodsOf(cityId, lang) {
  return db.prepare(`SELECT t.name tn, e.name en_n FROM foods f
    LEFT JOIN food_translations t ON t.food_id = f.id AND t.lang = ?
    LEFT JOIN food_translations e ON e.food_id = f.id AND e.lang = 'en'
    WHERE f.city_id = ? ORDER BY f.position, f.id`).all(lang, cityId)
    .map((r) => r.tn || r.en_n).filter(Boolean);
}

function publicCity(row, lang, full = false) {
  const city = { id: row.id, slug: row.slug, position: row.position, name: row.name, lat: row.lat, lng: row.lng,
    ...cityTexts(row.id, lang), cover: coverOf(row.id) };
  if (full) {
    city.attractions = attractionsOf(row.id, lang);
    city.foods = foodsOf(row.id, lang);
    city.photos = photosOf(row.id);
  } else {
    city.photoCount = db.prepare("SELECT COUNT(*) c FROM photos WHERE city_id = ?").get(row.id).c;
  }
  return city;
}

// All languages at once, for the admin editor
function adminCity(row) {
  const i18n = {};
  for (const l of LANGS) {
    const t = db.prepare("SELECT * FROM city_translations WHERE city_id = ? AND lang = ?").get(row.id, l) || {};
    i18n[l] = {};
    for (const f of TEXT_FIELDS) i18n[l][camel(f)] = t[f] || "";
  }
  const attractions = db.prepare("SELECT id FROM attractions WHERE city_id = ? ORDER BY position, id").all(row.id).map((a) => {
    const tr = {};
    for (const l of LANGS) {
      const t = db.prepare("SELECT name, description FROM attraction_translations WHERE attraction_id = ? AND lang = ?").get(a.id, l);
      tr[l] = { name: t?.name || "", description: t?.description || "" };
    }
    return { i18n: tr };
  });
  const foods = db.prepare("SELECT id FROM foods WHERE city_id = ? ORDER BY position, id").all(row.id).map((f) => {
    const tr = {};
    for (const l of LANGS) tr[l] = db.prepare("SELECT name FROM food_translations WHERE food_id = ? AND lang = ?").get(f.id, l)?.name || "";
    return { i18n: tr };
  });
  return { id: row.id, slug: row.slug, name: row.name, lat: row.lat, lng: row.lng, i18n, attractions, foods, photos: photosOf(row.id) };
}

function requireAdmin(req, res, next) {
  if (req.get("x-admin-key") === ADMIN_PASSWORD) return next();
  res.status(401).json({ error: "Unauthorized" });
}

// ---------- PUBLIC API ----------
app.get("/api/cities", (req, res) => {
  const lang = pickLang(req);
  res.json(db.prepare("SELECT * FROM cities ORDER BY position, id").all().map((r) => publicCity(r, lang)));
});

app.get("/api/cities/:slug", (req, res) => {
  const row = db.prepare("SELECT * FROM cities WHERE slug = ?").get(req.params.slug);
  if (!row) return res.status(404).json({ error: "City not found" });
  res.json(publicCity(row, pickLang(req), true));
});

app.get("/api/stats", (req, res) => {
  res.json({
    cities: db.prepare("SELECT COUNT(*) c FROM cities").get().c,
    attractions: db.prepare("SELECT COUNT(*) c FROM attractions").get().c,
    dishes: db.prepare("SELECT COUNT(DISTINCT lower(name)) c FROM food_translations WHERE lang = 'en'").get().c,
    photos: db.prepare("SELECT COUNT(*) c FROM photos").get().c,
  });
});

// Top dishes: dishes that appear in the most cities
app.get("/api/dishes", (req, res) => {
  const lang = pickLang(req);
  const rows = db.prepare(`SELECT COALESCE(NULLIF(t.name,''), e.name) AS name, e.name AS en_name, c.slug, c.name AS city
    FROM foods f
    JOIN cities c ON c.id = f.city_id
    LEFT JOIN food_translations t ON t.food_id = f.id AND t.lang = ?
    LEFT JOIN food_translations e ON e.food_id = f.id AND e.lang = 'en'
    ORDER BY c.position`).all(lang);
  const map = new Map();
  for (const r of rows) {
    if (!r.name) continue;
    const key = (r.en_name || r.name).toLowerCase();
    if (!map.has(key)) map.set(key, { name: r.name, cities: [] });
    const d = map.get(key);
    if (!d.cities.some((c) => c.slug === r.slug)) d.cities.push({ slug: r.slug, name: r.city });
  }
  const list = [...map.values()].sort((a, b) => b.cities.length - a.cities.length || a.name.localeCompare(b.name));
  res.json(list.slice(0, Number(req.query.limit) || 12));
});

// ---------- ADMIN API ----------
app.post("/api/login", (req, res) => {
  if (req.body?.password === ADMIN_PASSWORD) return res.json({ ok: true });
  res.status(401).json({ error: "Wrong password" });
});

app.get("/api/admin/cities/:slug", requireAdmin, (req, res) => {
  const row = db.prepare("SELECT * FROM cities WHERE slug = ?").get(req.params.slug);
  if (!row) return res.status(404).json({ error: "City not found" });
  res.json(adminCity(row));
});

function saveCity(id, b) {
  const insTr = db.prepare(`INSERT OR REPLACE INTO city_translations (city_id, lang, ${TEXT_FIELDS.join(",")})
    VALUES (?,?,${TEXT_FIELDS.map(() => "?").join(",")})`);
  for (const l of LANGS) {
    const t = b.i18n?.[l] || {};
    insTr.run(id, l, ...TEXT_FIELDS.map((f) => (t[camel(f)] || "").trim()));
  }

  db.prepare("DELETE FROM attractions WHERE city_id = ?").run(id);
  (b.attractions || []).forEach((a, i) => {
    if (!LANGS.some((l) => a.i18n?.[l]?.name)) return;
    const { lastInsertRowid: aid } = db.prepare("INSERT INTO attractions (city_id, position) VALUES (?,?)").run(id, i);
    for (const l of LANGS) {
      const t = a.i18n?.[l];
      if (t?.name) db.prepare("INSERT INTO attraction_translations VALUES (?,?,?,?)").run(aid, l, t.name.trim(), (t.description || "").trim());
    }
  });

  db.prepare("DELETE FROM foods WHERE city_id = ?").run(id);
  (b.foods || []).forEach((f, i) => {
    if (!LANGS.some((l) => f.i18n?.[l])) return;
    const { lastInsertRowid: fid } = db.prepare("INSERT INTO foods (city_id, position) VALUES (?,?)").run(id, i);
    for (const l of LANGS) if (f.i18n?.[l]) db.prepare("INSERT INTO food_translations VALUES (?,?,?)").run(fid, l, f.i18n[l].trim());
  });
}

const num = (v) => (v === "" || v === null || v === undefined || isNaN(Number(v)) ? null : Number(v));

app.post("/api/cities", requireAdmin, (req, res) => {
  const b = req.body;
  if (!b.name) return res.status(400).json({ error: "Name is required" });
  let slug = slugify(b.name) || "city";
  if (db.prepare("SELECT 1 FROM cities WHERE slug = ?").get(slug)) slug += "-" + Date.now().toString(36);
  const pos = db.prepare("SELECT COALESCE(MAX(position),0)+1 p FROM cities").get().p;
  db.exec("BEGIN");
  const { lastInsertRowid: id } = db.prepare("INSERT INTO cities (slug, position, name, lat, lng) VALUES (?,?,?,?,?)")
    .run(slug, pos, b.name.trim(), num(b.lat), num(b.lng));
  saveCity(id, b);
  db.exec("COMMIT");
  res.status(201).json(adminCity(db.prepare("SELECT * FROM cities WHERE id = ?").get(id)));
});

app.put("/api/cities/:id", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!db.prepare("SELECT 1 FROM cities WHERE id = ?").get(id)) return res.status(404).json({ error: "Not found" });
  if (!req.body.name) return res.status(400).json({ error: "Name is required" });
  db.exec("BEGIN");
  db.prepare("UPDATE cities SET name = ?, lat = ?, lng = ? WHERE id = ?").run(req.body.name.trim(), num(req.body.lat), num(req.body.lng), id);
  saveCity(id, req.body);
  db.exec("COMMIT");
  res.json(adminCity(db.prepare("SELECT * FROM cities WHERE id = ?").get(id)));
});

app.delete("/api/cities/:id", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const photos = db.prepare("SELECT file_name FROM photos WHERE city_id = ?").all(id);
  db.prepare("DELETE FROM cities WHERE id = ?").run(id);
  photos.forEach((p) => fs.rm(path.join(UPLOADS_DIR, p.file_name), { force: true }, () => {}));
  res.json({ ok: true });
});

// ----- photos -----
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOADS_DIR,
    filename: (req, file, cb) =>
      cb(null, `${Date.now()}-${crypto.randomBytes(4).toString("hex")}${path.extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, /^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)),
});

app.post("/api/cities/:id/photos", requireAdmin, upload.array("photos", 20), (req, res) => {
  const id = Number(req.params.id);
  if (!db.prepare("SELECT 1 FROM cities WHERE id = ?").get(id)) return res.status(404).json({ error: "Not found" });
  // A real photo replaces an illustration as cover automatically
  const cover = db.prepare("SELECT caption FROM photos WHERE city_id = ? AND is_cover = 1").get(id);
  const replaceCover = !cover || /\(illustration\)$/.test(cover.caption || "");
  let pos = db.prepare("SELECT COALESCE(MIN(position),0)-1 p FROM photos WHERE city_id = ?").get(id).p;
  (req.files || []).forEach((f, i) => {
    if (replaceCover && i === 0) db.prepare("UPDATE photos SET is_cover = 0 WHERE city_id = ?").run(id);
    db.prepare("INSERT INTO photos (city_id, file_name, caption, is_cover, position) VALUES (?,?,?,?,?)")
      .run(id, f.filename, req.body.caption || "", replaceCover && i === 0 ? 1 : 0, pos--);
  });
  res.json(photosOf(id));
});

app.put("/api/photos/:id", requireAdmin, (req, res) => {
  const photo = db.prepare("SELECT * FROM photos WHERE id = ?").get(Number(req.params.id));
  if (!photo) return res.status(404).json({ error: "Not found" });
  if (typeof req.body.caption === "string") db.prepare("UPDATE photos SET caption = ? WHERE id = ?").run(req.body.caption, photo.id);
  if (req.body.isCover) {
    db.prepare("UPDATE photos SET is_cover = 0 WHERE city_id = ?").run(photo.city_id);
    db.prepare("UPDATE photos SET is_cover = 1 WHERE id = ?").run(photo.id);
  }
  res.json({ ok: true });
});

app.delete("/api/photos/:id", requireAdmin, (req, res) => {
  const photo = db.prepare("SELECT * FROM photos WHERE id = ?").get(Number(req.params.id));
  if (!photo) return res.status(404).json({ error: "Not found" });
  db.prepare("DELETE FROM photos WHERE id = ?").run(photo.id);
  fs.rm(path.join(UPLOADS_DIR, photo.file_name), { force: true }, () => {});
  res.json({ ok: true });
});

// ---------- FRONTEND (built React app) ----------
const CLIENT_DIST = path.join(__dirname, "..", "client", "dist");
if (fs.existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST));
  app.get(/^\/(?!api|uploads).*/, (req, res) => res.sendFile(path.join(CLIENT_DIST, "index.html")));
}

app.listen(PORT, () => {
  console.log(`\n  🇦🇱  AlbaniaGuide is running → http://localhost:${PORT}\n`);
});
