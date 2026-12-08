// Database layer: SQLite (built into Node.js 22+, no extra install needed)
const { DatabaseSync } = require("node:sqlite");
const fs = require("fs");
const path = require("path");

const DATA_DIR = path.join(__dirname, "data");
const UPLOADS_DIR = path.join(__dirname, "uploads");
const SEED_DIR = path.join(__dirname, "seed");
const DB_FILE = path.join(DATA_DIR, "albania.db");

const LANGS = ["en", "sq", "es", "de"]; // en = default
const TEXT_FIELDS = ["tagline", "region", "summary", "history", "culture", "best_time",
  "day_morning", "day_lunch", "day_afternoon", "day_evening"];

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// ---------- upgrade from version 1 (single language) ----------
// If an old database exists, keep a backup and remember its photos so they are not lost.
let oldPhotos = [];
if (fs.existsSync(DB_FILE)) {
  const old = new DatabaseSync(DB_FILE);
  const cols = old.prepare("PRAGMA table_info(cities)").all().map((c) => c.name);
  if (cols.includes("tagline")) {
    oldPhotos = old.prepare(`SELECT c.slug, p.file_name, p.caption, p.is_cover, p.position
      FROM photos p JOIN cities c ON c.id = p.city_id`).all();
    old.close();
    fs.renameSync(DB_FILE, path.join(DATA_DIR, `albania-v1-backup-${Date.now()}.db`));
    console.log("Old database found: backed up and upgraded to the multilingual version.");
  } else {
    old.close();
  }
}

const db = new DatabaseSync(DB_FILE);
db.exec("PRAGMA foreign_keys = ON;");

// ---------- SCHEMA ----------
db.exec(`
CREATE TABLE IF NOT EXISTS cities (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  slug     TEXT NOT NULL UNIQUE,
  position INTEGER NOT NULL DEFAULT 0,
  name     TEXT NOT NULL,
  lat      REAL,
  lng      REAL
);

CREATE TABLE IF NOT EXISTS city_translations (
  city_id       INTEGER NOT NULL REFERENCES cities(id) ON DELETE CASCADE,
  lang          TEXT NOT NULL,
  tagline       TEXT,
  region        TEXT,
  summary       TEXT,
  history       TEXT,
  culture       TEXT,
  best_time     TEXT,
  day_morning   TEXT,
  day_lunch     TEXT,
  day_afternoon TEXT,
  day_evening   TEXT,
  PRIMARY KEY (city_id, lang)
);

CREATE TABLE IF NOT EXISTS attractions (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  city_id  INTEGER NOT NULL REFERENCES cities(id) ON DELETE CASCADE,
  position INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS attraction_translations (
  attraction_id INTEGER NOT NULL REFERENCES attractions(id) ON DELETE CASCADE,
  lang          TEXT NOT NULL,
  name          TEXT,
  description   TEXT,
  PRIMARY KEY (attraction_id, lang)
);

CREATE TABLE IF NOT EXISTS foods (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  city_id  INTEGER NOT NULL REFERENCES cities(id) ON DELETE CASCADE,
  position INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS food_translations (
  food_id INTEGER NOT NULL REFERENCES foods(id) ON DELETE CASCADE,
  lang    TEXT NOT NULL,
  name    TEXT,
  PRIMARY KEY (food_id, lang)
);

CREATE TABLE IF NOT EXISTS photos (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  city_id   INTEGER NOT NULL REFERENCES cities(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  caption   TEXT,
  is_cover  INTEGER NOT NULL DEFAULT 0,
  position  INTEGER NOT NULL DEFAULT 0
);
`);

// ---------- SEED (runs only when the DB is empty) ----------
function readJson(file) {
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : null;
}

function seed() {
  if (db.prepare("SELECT COUNT(*) AS c FROM cities").get().c > 0) return;

  const cities = readJson(path.join(SEED_DIR, "cities.json")); // English + coordinates
  const tr = {};
  LANGS.filter((l) => l !== "en").forEach((l) => (tr[l] = readJson(path.join(SEED_DIR, "i18n", `${l}.json`)) || {}));

  const imgDir = path.join(SEED_DIR, "images");
  const seedImages = fs.existsSync(imgDir) ? fs.readdirSync(imgDir).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)) : [];

  const insCity = db.prepare("INSERT INTO cities (slug, position, name, lat, lng) VALUES (?,?,?,?,?)");
  const insCityTr = db.prepare(`INSERT INTO city_translations (city_id, lang, ${TEXT_FIELDS.join(",")})
    VALUES (?,?,${TEXT_FIELDS.map(() => "?").join(",")})`);
  const insAttr = db.prepare("INSERT INTO attractions (city_id, position) VALUES (?,?)");
  const insAttrTr = db.prepare("INSERT INTO attraction_translations (attraction_id, lang, name, description) VALUES (?,?,?,?)");
  const insFood = db.prepare("INSERT INTO foods (city_id, position) VALUES (?,?)");
  const insFoodTr = db.prepare("INSERT INTO food_translations (food_id, lang, name) VALUES (?,?,?)");
  const insPhoto = db.prepare("INSERT INTO photos (city_id, file_name, caption, is_cover, position) VALUES (?,?,?,?,?)");

  const texts = (src) => [src.tagline, src.region, src.summary, src.history, src.culture, src.bestTime,
    src.dayMorning, src.dayLunch, src.dayAfternoon, src.dayEvening];

  db.exec("BEGIN");
  cities.forEach((c, i) => {
    const { lastInsertRowid: id } = insCity.run(c.slug, i + 1, c.name, c.lat ?? null, c.lng ?? null);
    const byLang = { en: c };
    for (const l of Object.keys(tr)) if (tr[l][c.slug]) byLang[l] = tr[l][c.slug];

    for (const [l, src] of Object.entries(byLang)) insCityTr.run(id, l, ...texts(src));

    c.attractions.forEach((a, j) => {
      const { lastInsertRowid: aid } = insAttr.run(id, j);
      for (const [l, src] of Object.entries(byLang)) {
        const t = l === "en" ? a : src.attractions?.[j];
        if (t) insAttrTr.run(aid, l, t.name, t.description || "");
      }
    });

    c.foods.forEach((f, j) => {
      const { lastInsertRowid: fid } = insFood.run(id, j);
      for (const [l, src] of Object.entries(byLang)) {
        const name = l === "en" ? f : src.foods?.[j];
        if (name) insFoodTr.run(fid, l, name);
      }
    });

    // Photos from seed/images: real photos (e.g. tirana.jpg, tirana-2.jpg) come first,
    // the illustration (tirana-illustration.jpg) is only a fallback.
    const mine = seedImages
      .filter((f) => f.toLowerCase().startsWith(c.slug))
      .sort((a, b) => (a.includes("illustration") - b.includes("illustration")) || a.localeCompare(b));
    mine.forEach((f, j) => {
      const target = `${c.slug}-seed-${j}${path.extname(f).toLowerCase()}`;
      fs.copyFileSync(path.join(imgDir, f), path.join(UPLOADS_DIR, target));
      insPhoto.run(id, target, f.includes("illustration") ? `${c.name} (illustration)` : c.name, j === 0 ? 1 : 0, j);
    });
  });
  db.exec("COMMIT");
  console.log(`Database seeded with ${cities.length} cities in ${LANGS.length} languages.`);
}

seed();

// Put photos from the old database back (uploaded photos are placed before illustrations)
if (oldPhotos.length) {
  const find = db.prepare("SELECT id FROM cities WHERE slug = ?");
  const ins = db.prepare("INSERT INTO photos (city_id, file_name, caption, is_cover, position) VALUES (?,?,?,?,?)");
  for (const p of oldPhotos) {
    const c = find.get(p.slug);
    if (!c || !fs.existsSync(path.join(UPLOADS_DIR, p.file_name))) continue;
    if (p.is_cover) db.prepare("UPDATE photos SET is_cover = 0 WHERE city_id = ?").run(c.id);
    ins.run(c.id, p.file_name, p.caption, p.is_cover, p.position - 100);
  }
  console.log(`Restored ${oldPhotos.length} photo(s) from the old database.`);
}

module.exports = { db, UPLOADS_DIR, LANGS, TEXT_FIELDS };
