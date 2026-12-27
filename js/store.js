// Guardado del perfil. Sin cuentas vive solo en este navegador. Con cuentas manda el servidor: aquí queda una copia
// para verlo al momento y una cola con lo que falta por enviar, que aguanta sin conexión.
// Cada cambio parte siempre de lo último guardado, así dos pestañas no se pisan.
import { reduce } from './habits.js';
let KEY = 'heroesclans.perfil.v1', mem = null, send = null, busy = null, again = false, timer = null, off = false; const subs = new Set(), QUEUE = '.cola';
const read = () => { if (!KEY) return null; try { const t = localStorage.getItem(KEY); return t ? JSON.parse(t) : null; } catch { return mem; } };
const write = s => { if (!KEY) return false; mem = s; try { s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY); return true; } catch { return false; } };
let queued = []; // copia de la cola por si el navegador no deja guardar
const queue = (key = KEY) => { try { return JSON.parse(localStorage.getItem(key + QUEUE)) ?? []; } catch { return queued; } };
const keep = (l, key = KEY) => { queued = l; try { l.length ? localStorage.setItem(key + QUEUE, JSON.stringify(l)) : localStorage.removeItem(key + QUEUE); } catch {} };
const tell = () => subs.forEach(f => f());
mem = read();
export const get = () => mem;
export const start = s => { write(s); tell(); };
export const apply = op => { const s = read() || mem; if (!s) return; write(reduce(s, op)); if (send && KEY) { keep([...queue(), { ...op, u: crypto.randomUUID() }]); clearTimeout(timer); timer = setTimeout(sync, 600); } tell(); };
export const patch = p => { write({ ...(read() || mem), ...p }); tell(); };
export const leave = () => { write(null); tell(); };
// Con cuentas, cada persona tiene su propio guardado. Sin sesión (null) no hay perfil, pero lo guardado no se borra.
export const use = key => { if (key === KEY) return; KEY = key; mem = read(); off = false; };
export const refresh = tell;
export const watch = f => subs.add(f);
// «sender» manda las operaciones y devuelve el perfil del servidor
export const remote = sender => { send = sender; };
export const offline = () => off && queue().length > 0;
// Cada operación lleva su clave: si dos pestañas envían lo mismo, solo se quita de la cola lo que ha llegado
export function sync() {
  clearTimeout(timer); if (!send || !KEY) return Promise.resolve(); if (busy) { again = true; return busy; }
  const key = KEY, ops = queue().slice(0, 100), was = off;
  busy = (async () => {
    try {
      const s = await send(ops.map(({ u, ...op }) => op), mem?.tz), sent = new Set(ops.map(o => o.u)), rest = queue(key).filter(o => !sent.has(o.u)); keep(rest, key); if (KEY !== key) return;
      off = false; const next = rest.reduce(reduce, s), same = x => JSON.stringify({ ...x, rev: 0 }), changed = same(next) !== same(read()); write(next); if (changed || was) tell(); if (rest.length) again = true;
    } catch { if (KEY === key) { off = true; if (!was) tell(); } }
  })().finally(() => { busy = null; if (again) { again = false; if (!off) return sync(); } });
  return busy;
}
// Al cerrar sesión no queda copia en este navegador, salvo lo que aún no ha llegado al servidor
export const forget = () => { if (KEY && !queue().length) { try { localStorage.removeItem(KEY); } catch {} mem = null; } };
addEventListener('storage', e => { if (KEY && e.key === KEY || e.key === null) { mem = read(); tell(); } });
addEventListener('online', sync); addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
