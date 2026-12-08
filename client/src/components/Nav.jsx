import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useApp } from "../AppContext.jsx";
import { LANGS } from "../i18n.js";

export default function Nav() {
  const { t, lang, setLang, theme, toggleTheme } = useApp();
  const [solid, setSolid] = useState(false);
  const { pathname } = useLocation();
  const overHero = pathname === "/" || pathname.startsWith("/city/");

  useEffect(() => {
    const onScroll = () => setSolid(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <nav className={`nav ${solid || !overHero ? "nav--solid" : ""}`}>
      <Link to="/" className="logo">
        <img className="logo-mark" src="/favicon.svg" alt="" />
        <span className="logo-text">
          <strong>ALBANIA<span className="red">GUIDE</span></strong>
          <small>{t("hero.label").split("·")[0].trim().toUpperCase()}</small>
        </span>
      </Link>

      <div className="nav-right">
        <div className="nav-links">
          <Link to="/#about">{t("nav.story")}</Link>
          <Link to="/#map">{t("nav.map")}</Link>
          <Link to="/#cities">{t("nav.destinations")}</Link>
          <NavLink to="/admin" className="nav-admin">{t("nav.admin")}</NavLink>
        </div>

        <div className="lang-switch" role="group" aria-label="Language">
          {LANGS.map((l) => (
            <button key={l.code} className={l.code === lang ? "on" : ""} title={l.name} onClick={() => setLang(l.code)}>
              {l.label}
            </button>
          ))}
        </div>

        <button className="theme-toggle" onClick={toggleTheme}
          title={theme === "dark" ? t("theme.toLight") : t("theme.toDark")}
          aria-label={theme === "dark" ? t("theme.toLight") : t("theme.toDark")}>
          {theme === "dark" ? "☀" : "☾"}
        </button>
      </div>
    </nav>
  );
}
