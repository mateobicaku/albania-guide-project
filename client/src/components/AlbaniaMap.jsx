// Interactive SVG map of Albania with a marker for every city in the database
import { useNavigate } from "react-router-dom";
import { ALBANIA_PATH, MAP_W, MAP_H, project } from "./albaniaShape.js";
import { useApp } from "../AppContext.jsx";

// Neighbours and seas (label positions as latitude / longitude)
const LABELS = [
  { key: "map.montenegro", lat: 42.63, lng: 19.28, anchor: "start" },
  { key: "map.kosovo", lat: 42.42, lng: 20.62, anchor: "start" },
  { key: "map.macedonia", lat: 41.25, vertical: true },
  { key: "map.greece", lat: 39.72, lng: 20.7, anchor: "start" },
];

export default function AlbaniaMap({ cities, active, onHover }) {
  const { t } = useApp();
  const navigate = useNavigate();

  return (
    <svg className="albania-map" viewBox={`0 0 ${MAP_W} ${MAP_H}`} role="img" aria-label="Map of Albania">
      <defs>
        <pattern id="waves" width="24" height="12" patternUnits="userSpaceOnUse">
          <path d="M0 6 Q6 2 12 6 T24 6" fill="none" className="map-wave" />
        </pattern>
      </defs>
      <rect x="0" y="0" width={MAP_W} height={MAP_H} fill="url(#waves)" className="map-sea" />

      <path d={ALBANIA_PATH} className="map-land" />

      <text className="map-sea-label" transform={`translate(16 ${MAP_H * 0.42}) rotate(-90)`} textAnchor="middle">
        {t("map.adriatic")}
      </text>
      <text className="map-sea-label" transform={`translate(16 ${MAP_H * 0.8}) rotate(-90)`} textAnchor="middle">
        {t("map.ionian")}
      </text>

      {LABELS.map((l) => {
        const [x, y] = project(l.lat, l.lng ?? 20);
        if (l.vertical)
          return (
            <text key={l.key} className="map-country" textAnchor="middle" transform={`translate(${MAP_W - 12} ${y}) rotate(90)`}>{t(l.key)}</text>
          );
        return (
          <text key={l.key} x={x} y={y} className="map-country" textAnchor={l.anchor}>{t(l.key)}</text>
        );
      })}

      {cities.filter((c) => c.lat != null && c.lng != null).map((c) => {
        const [x, y] = project(c.lat, c.lng);
        const on = active === c.slug;
        const left = x > MAP_W - 110; // labels near the right edge go on the left side
        return (
          <g key={c.slug} className={`map-city ${on ? "on" : ""}`} transform={`translate(${x} ${y})`}
            onMouseEnter={() => onHover?.(c.slug)} onMouseLeave={() => onHover?.(null)}
            onClick={() => navigate(`/city/${c.slug}`)} tabIndex={0}
            onKeyDown={(e) => e.key === "Enter" && navigate(`/city/${c.slug}`)}>
            <circle r="18" className="map-pulse" />
            <circle r="7" className="map-dot" />
            <text x={left ? -13 : 13} y="5" className="map-label" textAnchor={left ? "end" : "start"}>{c.name}</text>
          </g>
        );
      })}
    </svg>
  );
}
