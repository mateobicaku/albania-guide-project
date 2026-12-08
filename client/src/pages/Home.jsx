import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { useApp } from "../AppContext.jsx";
import Cover from "../components/Cover.jsx";
import AlbaniaMap from "../components/AlbaniaMap.jsx";

// "Gjirokastër" matches "gjirokaster", "Korçë" matches "korce"
const plain = (s = "") => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export default function Home() {
  const { t, lang } = useApp();
  const [cities, setCities] = useState([]);
  const [stats, setStats] = useState(null);
  const [dishes, setDishes] = useState([]);
  const [region, setRegion] = useState("");
  const [query, setQuery] = useState("");
  const [hover, setHover] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    setRegion("");
    Promise.all([api.cities(lang), api.stats(), api.dishes(lang)])
      .then(([c, s, d]) => { setCities(c); setStats(s); setDishes(d); setError(false); })
      .catch(() => setError(true));
  }, [lang]);

  const regions = useMemo(() => [...new Set(cities.map((c) => c.region).filter(Boolean))], [cities]);

  const shown = cities.filter((c) => {
    if (region && c.region !== region) return false;
    if (!query.trim()) return true;
    return plain(`${c.name} ${c.tagline} ${c.region} ${c.summary}`).includes(plain(query.trim()));
  });

  const heroImg = cities.find((c) => c.cover)?.cover;
  const introImg = [...cities].reverse().find((c) => c.cover)?.cover;
  const n = cities.length || 8;

  return (
    <>
      {/* HERO */}
      <header className="hero" style={heroImg ? { "--hero-img": `url(${heroImg})` } : undefined}>
        <div className="hero-content">
          <div className="label">{t("hero.label")}</div>
          <h1>Albania<br /><span>Guide.</span></h1>
          <p>{t("hero.text")}</p>
          <div className="hero-buttons">
            <a href="#cities" className="btn btn--red">{t("hero.explore")}</a>
            <a href="#about" className="btn btn--ghost">{t("hero.discover")}</a>
          </div>
        </div>
        <a href="#about" className="scroll-hint" aria-label="Scroll down">↓</a>
      </header>

      {/* ABOUT */}
      <section className="intro" id="about">
        <div className="intro-grid">
          <div>
            <div className="label">{t("about.label")}</div>
            <h2>{t("about.title1")}<br /><span className="red italic">{t("about.title2")}</span></h2>
            <p><b>AlbaniaGuide</b> {t("about.p1", { n })}</p>
            <p>{t("about.p2")}</p>
          </div>
          <div className="intro-image">
            <Cover src={introImg} name="Albania" />
          </div>
        </div>
      </section>

      {/* STATS (from DB) */}
      <section className="fact-bar">
        <Fact value={stats?.cities ?? "..."} label={t("facts.cities")} />
        <Fact value={stats?.attractions ?? "..."} label={t("facts.places")} />
        <Fact value={stats?.dishes ?? "..."} label={t("facts.dishes")} />
        <Fact value="2" label={t("facts.seas")} />
      </section>

      {/* CITIES */}
      <section className="cities" id="cities">
        <div className="section-heading">
          <div className="label">{t("cities.label")}</div>
          <h2>{t("cities.title1")} <span className="red italic">{t("cities.title2")}</span></h2>
          <p>{t("cities.text", { n })}</p>
        </div>

        <div className="search">
          <span className="search-icon" aria-hidden="true">⌕</span>
          <input type="search" value={query} placeholder={t("cities.search")} onChange={(e) => setQuery(e.target.value)} />
          {query && <button className="search-clear" onClick={() => setQuery("")} aria-label="Clear">×</button>}
        </div>

        <div className="chips">
          <button className={`chip ${!region ? "chip--on" : ""}`} onClick={() => setRegion("")}>{t("cities.all")}</button>
          {regions.map((r) => (
            <button key={r} className={`chip ${r === region ? "chip--on" : ""}`} onClick={() => setRegion(r)}>{r}</button>
          ))}
        </div>

        {error && <p className="error">{t("cities.error")}</p>}
        {!error && cities.length > 0 && shown.length === 0 && <p className="no-results">{t("cities.none")}</p>}

        <div className="city-grid">
          {shown.map((c) => (
            <Link key={c.id} to={`/city/${c.slug}`} className="city-card">
              <Cover src={c.cover} name={c.name} />
              <div className="city-overlay" />
              <div className="city-number">{String(c.position).padStart(2, "0")}</div>
              <div className="city-info">
                <small>{c.tagline}</small>
                <h3>{c.name}</h3>
                <span>{t("cities.explore")}</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* MAP */}
      <section className="map-section" id="map">
        <div className="map-grid">
          <div className="map-wrap">
            <AlbaniaMap cities={cities} active={hover} onHover={setHover} />
          </div>
          <div>
            <div className="section-heading">
              <div className="label">{t("map.label")}</div>
              <h2>{t("map.title1")} <span className="red italic">{t("map.title2")}</span></h2>
              <p>{t("map.text")}</p>
            </div>
            <div className="map-list">
              {cities.map((c) => (
                <Link key={c.slug} to={`/city/${c.slug}`} className={`map-item ${hover === c.slug ? "on" : ""}`}
                  onMouseEnter={() => setHover(c.slug)} onMouseLeave={() => setHover(null)}>
                  <span className="map-thumb"><Cover src={c.cover} name={c.name} /></span>
                  <span>
                    <b>{c.name}</b>
                    <small>{c.tagline} · {c.region}</small>
                  </span>
                  <span className="map-arrow">→</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* TOP DISHES (from DB) */}
      {dishes.length > 0 && (
        <section className="dishes">
          <div className="section-heading">
            <div className="label">{t("dishes.label")}</div>
            <h2>{t("dishes.title1")} <span className="red italic">{t("dishes.title2")}</span></h2>
            <p>{t("dishes.text")}</p>
          </div>
          <div className="dish-grid">
            {dishes.map((d, i) => (
              <div key={d.name} className="dish-card">
                <span className="dish-rank">{String(i + 1).padStart(2, "0")}</span>
                <h3>{d.name}</h3>
                <small>{d.cities.length === 1 ? t("dishes.one") : t("dishes.many", { n: d.cities.length })}</small>
                <div className="dish-cities">
                  {d.cities.map((c) => <Link key={c.slug} to={`/city/${c.slug}`}>{c.name}</Link>)}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

function Fact({ value, label }) {
  return (
    <div className="fact">
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}
