import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api.js";
import { useApp } from "../AppContext.jsx";
import Cover from "../components/Cover.jsx";

export default function City() {
  const { slug } = useParams();
  const { t, lang } = useApp();
  const [city, setCity] = useState(null);
  const [all, setAll] = useState([]);
  const [error, setError] = useState("");
  const [lightbox, setLightbox] = useState(null); // index of open photo

  useEffect(() => {
    setError("");
    api.city(slug, lang).then(setCity).catch((e) => setError(e.message));
    api.cities(lang).then(setAll).catch(() => {});
  }, [slug, lang]);

  useEffect(() => {
    if (lightbox === null || !city) return;
    const n = city.photos.length;
    const onKey = (e) => {
      if (e.key === "Escape") setLightbox(null);
      if (e.key === "ArrowRight") setLightbox((i) => (i + 1) % n);
      if (e.key === "ArrowLeft") setLightbox((i) => (i - 1 + n) % n);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox, city]);

  if (error) return <div className="empty-page">{error} · <Link to="/">{t("city.backHome")}</Link></div>;
  if (!city || city.slug !== slug) return <div className="empty-page">{t("city.loading")}</div>;

  const idx = all.findIndex((c) => c.slug === slug);
  const prev = idx > 0 ? all[idx - 1] : all[all.length - 1];
  const next = idx >= 0 ? all[(idx + 1) % all.length] : null;
  const num = String(city.position).padStart(2, "0");
  const name = { city: city.name };

  return (
    <div className="city-page">
      <header className="city-hero">
        <Cover src={city.cover} name={city.name} className="city-hero-bg" />
        <Link to="/#cities" className="back">{t("city.back")}</Link>
        <div className="city-hero-text">
          <div className="label">{num} · {city.tagline}{city.region ? ` · ${city.region}` : ""}</div>
          <h1>{city.name}</h1>
          <p>{city.summary}</p>
        </div>
      </header>

      <main className="city-content">
        <section className="box">
          <div className="label">{t("city.history")}</div>
          <h2>{t("city.historyTitle", name)}</h2>
          <p>{city.history}</p>
        </section>

        <section className="box dark">
          <div className="label">{t("city.culture")}</div>
          <h2>{t("city.cultureTitle")}</h2>
          <p>{city.culture}</p>
        </section>

        <section className="box full">
          <div className="label">{t("city.mustSee")}</div>
          <h2>{t("city.attractions")}</h2>
          <ol className="attractions">
            {city.attractions.map((a, i) => (
              <li key={i}>
                <span className="attr-num">{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <strong>{a.name}</strong>
                  {a.description && <p>{a.description}</p>}
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="box">
          <div className="label">{t("city.food")}</div>
          <h2>{t("city.taste")}</h2>
          <div className="food-list">
            {city.foods.map((f) => <span key={f} className="food">{f}</span>)}
          </div>
        </section>

        <section className="box red-box">
          <div className="label label--light">{t("city.best")}</div>
          <h2>{t("city.plan")}</h2>
          <p>{city.bestTime}</p>
        </section>

        <section className="box gold full">
          <div className="label">{t("city.dayGuide")}</div>
          <h2>{t("city.dayTitle", name)}</h2>
          <div className="timeline">
            {[
              ["morning", "☀", city.day.morning],
              ["lunch", "🍽", city.day.lunch],
              ["afternoon", "⛰", city.day.afternoon],
              ["evening", "☾", city.day.evening],
            ].filter(([, , text]) => text).map(([key, icon, text]) => (
              <div key={key} className="step">
                <div className="step-icon">{icon}</div>
                <b>{t(`city.${key}`)}</b>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </section>

        {city.photos.length > 0 && (
          <section className="box full">
            <div className="label">{t("city.gallery")}</div>
            <h2>{t("city.galleryTitle", name)}</h2>
            <div className="gallery">
              {city.photos.map((p, i) => (
                <button key={p.id} className="gallery-item" onClick={() => setLightbox(i)}>
                  <img src={p.url} alt={p.caption || city.name} loading="lazy" />
                  {p.caption && <span>{p.caption}</span>}
                </button>
              ))}
            </div>
          </section>
        )}
      </main>

      {next && all.length > 1 && (
        <div className="city-pager">
          <Link to={`/city/${prev.slug}`}>← {prev.name}</Link>
          <Link to={`/city/${next.slug}`}>{t("city.next")} <b>{next.name}</b> →</Link>
        </div>
      )}

      {lightbox !== null && (
        <div className="lightbox" onClick={() => setLightbox(null)}>
          <img src={city.photos[lightbox].url} alt="" onClick={(e) => e.stopPropagation()} />
          {city.photos[lightbox].caption && <p>{city.photos[lightbox].caption}</p>}
          <button className="lightbox-close" aria-label="Close">×</button>
        </div>
      )}
    </div>
  );
}
