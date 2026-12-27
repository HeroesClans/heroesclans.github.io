// Guardado del perfil. Hoy vive en este navegador; cuando haya servidor, solo cambia este archivo.
// Cada cambio parte siempre de lo último guardado, así dos pestañas no se pisan.
import { reduce } from './habits.js';
let KEY = 'heroesclans.perfil.v1', mem = null; const subs = new Set();
const read = () => { if (!KEY) return null; try { const t = localStorage.getItem(KEY); return t ? JSON.parse(t) : null; } catch { return mem; } };
const write = s => { if (!KEY) return false; mem = s; try { s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY); return true; } catch { return false; } };
mem = read();
export const get = () => mem;
export const start = s => { write(s); subs.forEach(f => f()); };
export const apply = op => { const s = read() || mem; if (!s) return; write(reduce(s, op)); subs.forEach(f => f()); };
export const patch = p => { write({ ...(read() || mem), ...p }); subs.forEach(f => f()); };
export const leave = () => { write(null); subs.forEach(f => f()); };
// Con cuentas, cada persona tiene su propio guardado. Sin sesión (null) no hay perfil, pero lo guardado no se borra.
export const use = key => { KEY = key; mem = read(); };
export const refresh = () => subs.forEach(f => f());
export const watch = f => subs.add(f);
addEventListener('storage', e => { if (KEY && e.key === KEY || e.key === null) { mem = read(); subs.forEach(f => f()); } });
