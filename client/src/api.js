// All communication with the backend lives here.
const KEY = "admin-key";

export const getAdminKey = () => sessionStorage.getItem(KEY);
export const setAdminKey = (k) => (k ? sessionStorage.setItem(KEY, k) : sessionStorage.removeItem(KEY));

async function request(url, options = {}) {
  const headers = { ...(options.headers || {}) };
  const key = getAdminKey();
  if (key) headers["x-admin-key"] = key;
  if (options.body && !(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(options.body);
  }
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export const api = {
  cities: (lang) => request(`/api/cities?lang=${lang}`),
  city: (slug, lang) => request(`/api/cities/${slug}?lang=${lang}`),
  stats: () => request("/api/stats"),
  dishes: (lang) => request(`/api/dishes?lang=${lang}&limit=8`),

  login: (password) => request("/api/login", { method: "POST", body: { password } }),
  adminCity: (slug) => request(`/api/admin/cities/${slug}`),
  createCity: (city) => request("/api/cities", { method: "POST", body: city }),
  updateCity: (id, city) => request(`/api/cities/${id}`, { method: "PUT", body: city }),
  deleteCity: (id) => request(`/api/cities/${id}`, { method: "DELETE" }),

  uploadPhotos: (cityId, files) => {
    const fd = new FormData();
    [...files].forEach((f) => fd.append("photos", f));
    return request(`/api/cities/${cityId}/photos`, { method: "POST", body: fd });
  },
  updatePhoto: (id, data) => request(`/api/photos/${id}`, { method: "PUT", body: data }),
  deletePhoto: (id) => request(`/api/photos/${id}`, { method: "DELETE" }),
};
