// Global settings: language and light/dark theme (remembered in the browser)
import { createContext, useContext, useEffect, useState } from "react";
import { LANGS, STRINGS } from "./i18n.js";

const Ctx = createContext(null);

function load(key, fallback) {
  try { return localStorage.getItem(key) || fallback; } catch { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem(key, value); } catch { /* storage not available */ }
}

export function AppProvider({ children }) {
  const [lang, setLang] = useState(() => {
    const l = load("lang", "en");
    return LANGS.some((x) => x.code === l) ? l : "en";
  });
  const [theme, setTheme] = useState(() =>
    load("theme", window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light")
  );

  useEffect(() => { document.documentElement.lang = lang; save("lang", lang); }, [lang]);
  useEffect(() => { document.documentElement.dataset.theme = theme; save("theme", theme); }, [theme]);

  // t("key", { n: 8 }) -> translated text with {n} replaced
  const t = (key, vars = {}) => {
    let s = STRINGS[lang]?.[key] ?? STRINGS.en[key] ?? key;
    for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, v);
    return s;
  };

  return (
    <Ctx.Provider value={{ lang, setLang, theme, toggleTheme: () => setTheme((x) => (x === "dark" ? "light" : "dark")), t }}>
      {children}
    </Ctx.Provider>
  );
}

export const useApp = () => useContext(Ctx);
