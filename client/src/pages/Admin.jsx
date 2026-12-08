import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, getAdminKey, setAdminKey } from "../api.js";
import { useApp } from "../AppContext.jsx";
import { LANGS } from "../i18n.js";

const CODES = LANGS.map((l) => l.code);
const TEXTS = ["tagline", "region", "summary", "history", "culture", "bestTime", "dayMorning", "dayLunch", "dayAfternoon", "dayEvening"];
const emptyTexts = () => Object.fromEntries(TEXTS.map((k) => [k, ""]));
const perLang = (make) => Object.fromEntries(CODES.map((c) => [c, make()]));

const EMPTY = () => ({ name: "", lat: "", lng: "", i18n: perLang(emptyTexts), attractions: [], foods: [], photos: [] });

export default function Admin() {
  const [authed, setAuthed] = useState(!!getAdminKey());
  if (!authed) return <Login onDone={() => setAuthed(true)} />;
  return <Dashboard onLogout={() => { setAdminKey(null); setAuthed(false); }} />;
}

function Login({ onDone }) {
  const { t } = useApp();
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const submit = async (e) => {
    e.preventDefault();
    try {
      await api.login(pw);
      setAdminKey(pw);
      onDone();
    } catch { setErr(t("admin.wrong")); }
  };
  return (
    <div className="admin-login">
      <form onSubmit={submit} className="box">
        <div className="label">Admin</div>
        <h2>{t("admin.title")}</h2>
        <p>{t("admin.loginText")}</p>
        <input type="password" placeholder={t("admin.password")} value={pw} onChange={(e) => setPw(e.target.value)} autoFocus />
        {err && <p className="error">{err}</p>}
        <button className="btn btn--red">{t("admin.login")}</button>
      </form>
    </div>
  );
}

function Dashboard({ onLogout }) {
  const { t, lang } = useApp();
  const [cities, setCities] = useState([]);
  const [selected, setSelected] = useState(null); // slug, or "new"
  const [form, setForm] = useState(null);
  const [edit, setEdit] = useState(lang); // language being edited
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const loadList = () => api.cities(lang).then(setCities);
  useEffect(() => { loadList(); }, [lang]); // eslint-disable-line react-hooks/exhaustive-deps

  const flash = (m) => { setMsg(m); setTimeout(() => setMsg(""), 2500); };

  const open = async (slug) => {
    setSelected(slug);
    if (slug === "new") return setForm(EMPTY());
    try { setForm(await api.adminCity(slug)); }
    catch { onLogout(); }
  };

  const set = (field, value) => setForm((f) => ({ ...f, [field]: value }));
  const setText = (key, value) => setForm((f) => ({ ...f, i18n: { ...f.i18n, [edit]: { ...f.i18n[edit], [key]: value } } }));

  // lists (attractions / foods) keep one entry per item with texts per language
  const setItem = (list, i, value) =>
    set(list, form[list].map((x, j) => (j === i ? { ...x, i18n: { ...x.i18n, [edit]: value } } : x)));
  const move = (list, i) => {
    const arr = [...form[list]];
    [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
    set(list, arr);
  };
  const remove = (list, i) => set(list, form[list].filter((_, j) => j !== i));

  const save = async () => {
    setBusy(true);
    try {
      const saved = form.id ? await api.updateCity(form.id, form) : await api.createCity(form);
      setForm(saved);
      setSelected(saved.slug);
      await loadList();
      flash(t("admin.saved"));
    } catch (e) { flash(`${t("admin.error")}: ${e.message}`); }
    setBusy(false);
  };

  const removeCity = async () => {
    if (!confirm(t("admin.confirmCity", { city: form.name }))) return;
    await api.deleteCity(form.id);
    setForm(null); setSelected(null);
    loadList();
  };

  const upload = async (files) => {
    if (!files.length) return;
    setBusy(true);
    try {
      const photos = await api.uploadPhotos(form.id, files);
      setForm((f) => ({ ...f, photos }));
      loadList();
      flash(t("admin.uploaded", { n: files.length }));
    } catch (e) { flash(`${t("admin.error")}: ${e.message}`); }
    setBusy(false);
  };

  const refreshPhotos = async () => {
    const c = await api.adminCity(form.slug);
    setForm((f) => ({ ...f, photos: c.photos }));
    loadList();
  };

  const tx = form?.i18n?.[edit] || emptyTexts();

  return (
    <div className="admin">
      <aside className="admin-side">
        <div className="label">{t("admin.inDb")}</div>
        {cities.map((c) => (
          <button key={c.id} className={`admin-city ${selected === c.slug ? "on" : ""}`} onClick={() => open(c.slug)}>
            {c.cover ? <img src={c.cover} alt="" /> : <span className="admin-thumb">{c.name.slice(0, 2)}</span>}
            <span>{c.name}<small>{t("admin.photos", { n: c.photoCount })}</small></span>
          </button>
        ))}
        <button className="btn btn--red btn--small" onClick={() => open("new")}>{t("admin.add")}</button>
        <button className="btn btn--outline btn--small" onClick={onLogout}>{t("admin.logout")}</button>
      </aside>

      <section className="admin-main">
        {!form && (
          <div className="admin-empty">
            <h2>{t("admin.welcome")}</h2>
            <p>{t("admin.welcomeText")}</p>
          </div>
        )}

        {form && (
          <>
            <div className="admin-head">
              <h2>{form.id ? form.name || "…" : t("admin.new")}</h2>
              <div className="admin-actions">
                {msg && <span className="flash">{msg}</span>}
                {form.slug && <Link to={`/city/${form.slug}`} className="btn btn--outline btn--small">{t("admin.view")}</Link>}
                {form.id && <button className="btn btn--outline btn--small danger" onClick={removeCity}>{t("admin.delete")}</button>}
                <button className="btn btn--red btn--small" onClick={save} disabled={busy}>{t("admin.save")}</button>
              </div>
            </div>

            <h3 className="admin-h3 first">{t("admin.shared")}</h3>
            <div className="form-grid three">
              <Field label={t("admin.name")} value={form.name} onChange={(v) => set("name", v)} />
              <Field label={t("admin.lat")} value={form.lat ?? ""} onChange={(v) => set("lat", v)} placeholder="41.3275" />
              <Field label={t("admin.lng")} value={form.lng ?? ""} onChange={(v) => set("lng", v)} placeholder="19.8187" />
            </div>
            <p className="hint">{t("admin.coordsHint")}</p>

            <div className="lang-tabs">
              <span>{t("admin.editing")}</span>
              {LANGS.map((l) => (
                <button key={l.code} className={l.code === edit ? "on" : ""} onClick={() => setEdit(l.code)}>
                  {l.name}
                  {isFilled(form, l.code) ? "" : " •"}
                </button>
              ))}
            </div>

            <div className="form-grid">
              <Field label={t("admin.tagline")} value={tx.tagline} onChange={(v) => setText("tagline", v)} />
              <Field label={t("admin.region")} value={tx.region} onChange={(v) => setText("region", v)} placeholder={t("admin.regionHint")} />
              <Field label={t("admin.bestTime")} value={tx.bestTime} onChange={(v) => setText("bestTime", v)} full />
              <Field label={t("admin.summary")} value={tx.summary} onChange={(v) => setText("summary", v)} area full />
              <Field label={t("admin.history")} value={tx.history} onChange={(v) => setText("history", v)} area full />
              <Field label={t("admin.culture")} value={tx.culture} onChange={(v) => setText("culture", v)} area full />
            </div>

            <h3 className="admin-h3">{t("admin.dayGuide")}</h3>
            <div className="form-grid">
              {["Morning", "Lunch", "Afternoon", "Evening"].map((p) => (
                <Field key={p} label={t(`city.${p.toLowerCase()}`)} value={tx[`day${p}`]} onChange={(v) => setText(`day${p}`, v)} area />
              ))}
            </div>

            <h3 className="admin-h3">{t("admin.food")}</h3>
            {form.foods.map((f, i) => (
              <div className="attr-row food-row" key={i}>
                <input value={f.i18n[edit] || ""} placeholder={f.i18n.en || t("admin.dish")}
                  onChange={(e) => setItem("foods", i, e.target.value)} />
                <button title={t("admin.up")} disabled={i === 0} onClick={() => move("foods", i)}>↑</button>
                <button title={t("admin.remove")} onClick={() => remove("foods", i)}>×</button>
              </div>
            ))}
            <button className="btn btn--outline btn--small"
              onClick={() => set("foods", [...form.foods, { i18n: perLang(() => "") }])}>{t("admin.addDish")}</button>

            <h3 className="admin-h3">{t("admin.attractions")}</h3>
            {form.attractions.map((a, i) => {
              const v = a.i18n[edit] || { name: "", description: "" };
              return (
                <div className="attr-row" key={i}>
                  <input value={v.name} placeholder={a.i18n.en?.name || t("admin.attrName")}
                    onChange={(e) => setItem("attractions", i, { ...v, name: e.target.value })} />
                  <input value={v.description} placeholder={a.i18n.en?.description || t("admin.attrDesc")}
                    onChange={(e) => setItem("attractions", i, { ...v, description: e.target.value })} />
                  <button title={t("admin.up")} disabled={i === 0} onClick={() => move("attractions", i)}>↑</button>
                  <button title={t("admin.remove")} onClick={() => remove("attractions", i)}>×</button>
                </div>
              );
            })}
            <button className="btn btn--outline btn--small"
              onClick={() => set("attractions", [...form.attractions, { i18n: perLang(() => ({ name: "", description: "" })) }])}>
              {t("admin.addAttr")}
            </button>

            <h3 className="admin-h3">{t("admin.photosTitle")}</h3>
            {!form.id ? (
              <p className="muted">{t("admin.saveFirst")}</p>
            ) : (
              <>
                <label className="dropzone"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => { e.preventDefault(); upload(e.dataTransfer.files); }}>
                  <input type="file" accept="image/*" multiple hidden onChange={(e) => upload(e.target.files)} />
                  <b>{t("admin.drop")}</b> {t("admin.dropText")}
                </label>
                <div className="photo-grid">
                  {form.photos.map((p) => (
                    <div key={p.id} className={`photo-card ${p.isCover ? "is-cover" : ""}`}>
                      <img src={p.url} alt="" />
                      {p.isCover && <span className="cover-badge">{t("admin.cover")}</span>}
                      <input defaultValue={p.caption || ""} placeholder={t("admin.caption")}
                        onBlur={(e) => api.updatePhoto(p.id, { caption: e.target.value }).then(() => flash(t("admin.captionSaved")))} />
                      <div className="photo-actions">
                        {!p.isCover && <button onClick={() => api.updatePhoto(p.id, { isCover: true }).then(refreshPhotos)}>{t("admin.setCover")}</button>}
                        <button className="danger" onClick={() => confirm(t("admin.confirmPhoto")) && api.deletePhoto(p.id).then(refreshPhotos)}>{t("admin.delete")}</button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </section>
    </div>
  );
}

// A small dot on a language tab means its main texts are still empty
const isFilled = (form, code) => !!(form.i18n?.[code]?.summary && form.i18n?.[code]?.history);

function Field({ label, value, onChange, area, full, placeholder }) {
  return (
    <label className={`field ${full ? "full" : ""}`}>
      <span>{label}</span>
      {area
        ? <textarea rows={full ? 4 : 2} value={value || ""} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
        : <input value={value || ""} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />}
    </label>
  );
}
