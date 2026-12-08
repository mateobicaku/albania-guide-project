import { Link } from "react-router-dom";
import { useApp } from "../AppContext.jsx";

export default function Footer() {
  const { t } = useApp();
  return (
    <footer className="footer">
      <strong className="footer-logo">
        ALBANIA<span className="red">GUIDE</span>
      </strong>
      <p>{t("footer.tag")} 🇦🇱</p>
      <p className="footer-small">
        {t("footer.project")} · <Link to="/admin">{t("footer.manage")}</Link>
      </p>
    </footer>
  );
}
