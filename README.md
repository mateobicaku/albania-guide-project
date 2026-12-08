# 🇦🇱 AlbaniaGuide: The Land of Eagles

A city guide to 8 Albanian cities. Final school project.

**Stack:** React (Vite) · Node.js + Express · SQLite database

- 🌍 4 languages: English (default), Shqip, Español, Deutsch
- 🌙 Light and dark mode
- 🗺 Interactive map of Albania
- 🔍 Search bar for cities (works without accents too: "korce" finds Korçë)
- 🍽 Top dishes ranking, calculated from the database
- 🖼 Photo gallery for every city
- 🔐 Admin page to edit everything (texts in every language, dishes, attractions, photos)

All city info and photos are stored in the database (`server/data/albania.db`). Nothing is hardcoded in the pages.

---

## ▶ How to run (VS Code)

Requirement: **Node.js 22.13 or newer** → https://nodejs.org (choose LTS)

Open the folder in VS Code → **Terminal → New Terminal** (use **Command Prompt** if PowerShell blocks scripts) and run:

```bash
npm run setup     # only the first time (installs + builds)
npm start         # starts the website
```

Open **http://localhost:3000** 🎉

> Admin: http://localhost:3000/admin, password: **Admin123@**
> (to change it, edit `ADMIN_PASSWORD` at the top of `server/server.js`)

---

## 📸 Photos

Every city starts with an illustrated cover so the site never looks empty. Real photos replace it as the cover automatically.

**Option A: Admin page.** Admin → choose a city → drag & drop photos. The first real photo becomes the cover. You can change the cover and add captions.

**Option B: Automatically at first start.** Put photos in `server/seed/images/` named after the city:
`tirana.jpg`, `tirana-2.jpg`, `berat.jpg`, `gjirokaster.jpg`, `shkoder.jpg`, `korce.jpg`, `vlore.jpg`, `sarande.jpg`, `kruje.jpg`
then run `npm run reset-db` and `npm start`.

Free photos: Unsplash or Wikimedia Commons (credit the photographer in the caption when asked).

---

---

## 🌐 Online version (Render)

- Build command: `npm run setup`
- Start command: `npm start`
- The database (`server/data`) and photos (`server/uploads`) are part of the repository, so the site always starts with all content.
- Changes made in the online Admin page are temporary (the free plan resets files when the site sleeps). Make changes locally, then upload them to GitHub again.

## 🗄 Database

| Table                     | Content                                                            |
|---------------------------|--------------------------------------------------------------------|
| `cities`                  | name, slug, order, latitude, longitude                            |
| `city_translations`       | per language: tagline, region, summary, history, culture, best time, one-day guide |
| `attractions`             | must-see places of a city (1 → many)                               |
| `attraction_translations` | per language: name + description                                  |
| `foods`                   | dishes of a city (1 → many)                                        |
| `food_translations`       | per language: dish name                                           |
| `photos`                  | file name, caption, cover flag (1 → many)                          |

If a text is missing in a language, the English text is shown instead.

Photo files are saved in `server/uploads/`, and the DB stores their file names.
On first start, the DB is created and filled from `server/seed/cities.json` (English) and `server/seed/i18n/*.json` (other languages).

`npm run reset-db` → deletes the database so it is recreated from the seed.

## 🔌 API

| Method | URL | |
|---|---|---|
| GET | `/api/cities?lang=sq` | list of cities |
| GET | `/api/cities/:slug?lang=de` | one city with food, attractions, photos |
| GET | `/api/dishes?lang=es` | top dishes (found in the most cities) |
| GET | `/api/stats` | counters for the home page |
| GET | `/api/admin/cities/:slug` | city with all languages (admin) |
| POST/PUT/DELETE | `/api/cities[/:id]` | create / edit / delete (admin) |
| POST | `/api/cities/:id/photos` | upload photos (admin) |
| PUT/DELETE | `/api/photos/:id` | caption / cover / delete (admin) |

## 🛠 Development mode (live reload)

Two terminals:
```bash
npm run dev:server     # API on :3000
npm run dev:client     # React on :5173
```

## 📁 Structure
```
server/   server.js (API) · db.js (schema + seed) · seed/ · data/ · uploads/
client/   src/pages (Home, City, Admin) · src/components (Nav, Footer, AlbaniaMap, Cover)
          src/i18n.js (interface texts) · src/AppContext.jsx (language + theme) · src/index.css
```

Map outline: Natural Earth (public domain).
