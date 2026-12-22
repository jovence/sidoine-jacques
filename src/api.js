// With VITE_API_URL set, answers go to the server. Without it, the site runs as a preview and keeps them on the device.
const URL_ = import.meta.env.VITE_API_URL;
export const isDemo = !URL_;

export function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem('sj:' + key)) ?? fallback; } catch { return fallback; }
}
export function save(key, value) {
  try { localStorage.setItem('sj:' + key, JSON.stringify(value)); } catch { /* private mode */ }
}
export async function post(path, body) {
  if (isDemo) { await new Promise((r) => setTimeout(r, 500)); save(path, body); return body; }
  const r = await fetch(`${URL_}/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}
