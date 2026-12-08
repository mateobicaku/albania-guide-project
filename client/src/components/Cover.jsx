// Shows a city photo, or a styled placeholder when the city has no photos yet.
export default function Cover({ src, name, className = "", lazy = false }) {
  if (src) return <img className={`cover ${className}`} src={src} alt={name} loading={lazy ? "lazy" : "eager"} />;
  return (
    <div className={`cover cover--empty ${className}`} aria-label={name}>
      <span>{name?.slice(0, 2)}</span>
    </div>
  );
}
