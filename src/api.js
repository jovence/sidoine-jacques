// With VITE_API_URL set (normally "/api"), answers go to the server in api/. Without it, the site runs as a preview and keeps them on the device.
const base = import.meta.env.VITE_API_URL;
export const isDemo = !base;

export function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem('sj:' + key)) ?? fallback; } catch { return fallback; }
}
export function save(key, value) {
  try { localStorage.setItem('sj:' + key, JSON.stringify(value)); } catch { /* private mode */ }
}

// Fails with an error that carries the HTTP status, or 0 when the network did not answer.
export async function call(method, path, body) {
  const r = await fetch(`${base}/${path}`, { method, headers: body && { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(20000) })
    .catch(() => { throw Object.assign(new Error('network'), { status: 0 }); });
  if (!r.ok) throw Object.assign(new Error(String(r.status)), { status: r.status });
  return r.status === 204 ? null : r.json();
}

const pause = () => new Promise((r) => setTimeout(r, 500));

export async function sendAnswer(answer) {
  if (isDemo) await pause(); else await call('POST', 'rsvp', answer);
  save(answerKey, answer);
}
// A preview answer never reached the couple, so it does not count as sent once the server is there.
const answerKey = isDemo ? 'rsvp' : 'rsvp-sent';
export const hasAnswered = () => !!load(answerKey, null);

// A random number for this browser, so that a heart counts once per phone.
export function device() {
  let id = load('device', null);
  if (!id) { const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128; id = [...b].map((x, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + x.toString(16).padStart(2, '0')).join(''); save('device', id); }
  return id;
}
