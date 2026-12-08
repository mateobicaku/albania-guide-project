import { useEffect } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import Nav from "./components/Nav.jsx";
import Footer from "./components/Footer.jsx";
import Home from "./pages/Home.jsx";
import City from "./pages/City.jsx";
import Admin from "./pages/Admin.jsx";
import { useApp } from "./AppContext.jsx";

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      setTimeout(() => document.querySelector(hash)?.scrollIntoView({ behavior: "smooth" }), 80);
    } else {
      window.scrollTo(0, 0);
    }
  }, [pathname, hash]);
  return null;
}

export default function App() {
  const { t } = useApp();
  return (
    <>
      <ScrollToTop />
      <Nav />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/city/:slug" element={<City />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="*" element={<div className="empty-page">{t("notFound")}</div>} />
      </Routes>
      <Footer />
    </>
  );
}
