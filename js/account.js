// Entrada de los miembros: Google y, la primera vez, nombre de Skool y código personal.
// Está apagada mientras data/config.json no tenga "access": { "url": servidor, "google": identificador de cliente }.
import { esc } from './core.js';
const KEY = 'heroesclans.sesion', GSI = 'https://accounts.google.com/gsi/client';
export function account(cfg, { onChange, onEnter, fetcher = (...a) => fetch(...a), storage = globalThis.localStorage } = {}) {
  const on = !!(cfg?.url && cfg?.google); let saved = null, pending = null, note = '', busy = false, box = null, kept = {};
  if (on) try { saved = JSON.parse(storage.getItem(KEY)); } catch {}
  const save = s => { saved = s; try { s ? storage.setItem(KEY, JSON.stringify(s)) : storage.removeItem(KEY); } catch {} onChange?.(person()); };
  const person = () => saved?.persona ?? null, auth = () => saved ? { Authorization: 'Bearer ' + saved.token } : {};
  async function call(path, body) {
    let r; try { r = await fetcher(cfg.url.replace(/\/$/, '') + path, { method: body ? 'POST' : 'GET', headers: { ...auth(), ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) }); } catch { throw Object.assign(Error('No hay conexión. Vuelve a probar.'), { code: 'red' }); }
    const d = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(Error(d.error || 'No se ha podido entrar. Vuelve a probar.'), { code: d.codigo }); return d;
  }
  // Solo se cierra la sesión si el servidor lo dice; sin conexión se sigue dentro
  async function check() { const token = saved?.token; if (!token) return; try { const d = await call('/yo'); if (saved?.token === token) save({ token, persona: d.persona }); } catch (e) { if (saved?.token === token && ['sesion', 'fuera', 'codigo'].includes(e.code)) { note = e.message; save(null); } } }
  // Peticiones con la sesión. Si el servidor dice que ya no vale, se comprueba y se cierra
  async function api(path, body) { try { return await call(path, body); } catch (e) { if (['sesion', 'fuera', 'codigo'].includes(e.code)) check(); throw e; } }
  async function google(credential) {
    if (busy) return; busy = true; note = ''; paint();
    try { const d = await call('/entrar', { google: credential }); pending = null; busy = false; save(d); onEnter?.(person()); }
    catch (e) { busy = false; if (e.code === 'codigo') pending = credential; else note = e.message; paint(); }
  }
  async function link(nombre, codigo) {
    if (busy) return; busy = true; note = ''; kept = { nombre, codigo }; paint();
    try { const d = await call('/vincular', { google: pending, nombre, codigo }); pending = null; kept = {}; busy = false; save(d); onEnter?.(person()); }
    catch (e) { busy = false; note = e.message; if (e.code === 'google') pending = null; paint(); }
  }
  async function leave() { const out = saved && call('/salir', {}).catch(() => {}); note = ''; globalThis.google?.accounts?.id.disableAutoSelect(); save(null); await out; }

  const html = () => saved
    ? `<h2>Hola, ${esc(saved.persona.nombre)}</h2><p class="hint">Todavía no tienes clan. En cuanto se te asigne, aquí saldrá tu perfil.</p><button type="button" class="btn soft" data-out>Cerrar sesión</button>`
    : pending
    ? `<h2>Confirma que eres tú</h2><p class="hint">Solo se pide la primera vez.</p><div class="field"><label for="a-name">Nombre en Skool</label><input id="a-name" maxlength="80" autocomplete="off" value="${esc(kept.nombre)}"></div><div class="field"><label for="a-code">Código personal</label><input id="a-code" maxlength="40" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(kept.codigo)}"></div><p class="err" role="alert">${esc(note)}</p><button class="btn wide" ${busy ? 'disabled' : ''}>${busy ? 'Comprobando…' : 'Entrar'}</button><button type="button" class="link quiet" data-back>Usar otra cuenta de Google</button>`
    : `<h2>Entra con Google</h2><p class="hint">Solo para miembros de Heroes Academy. La primera vez te pediremos tu código personal. <a class="link" href="privacidad.html">Privacidad</a></p><div data-google></div><p class="err" role="alert">${esc(note)}</p>${busy ? '<p class="hint" role="status">Comprobando…</p>' : ''}`;
  let script;
  const gsi = () => script ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = GSI; s.async = true; s.onload = ok; s.onerror = () => { s.remove(); script = null; no(); }; document.head.append(s); }).then(() => window.google.accounts.id.initialize({ client_id: cfg.google, callback: r => google(r.credential), auto_select: false }));
  function paint() {
    if (!box?.isConnected) return; box.innerHTML = html();
    const slot = box.querySelector('[data-google]'), back = box.querySelector('[data-back]'), out = box.querySelector('[data-out]'); if (out) out.onclick = leave;
    if (slot) gsi().then(() => { if (slot.isConnected) window.google.accounts.id.renderButton(slot, { theme: 'filled_black', size: 'large', shape: 'pill', text: 'continue_with', locale: 'es' }); }).catch(() => { box.querySelector('.err').textContent = 'No se ha podido cargar Google. Revisa la conexión o el bloqueador de anuncios.'; });
    if (back) back.onclick = () => { pending = null; note = ''; kept = {}; paint(); };
    if (pending && !busy) (note ? box.querySelector('#a-code') : box.querySelector('#a-name')).focus({ preventScroll: true });
  }
  const mount = el => { if (el === box) return; box = el; el.onsubmit = e => { e.preventDefault(); if (pending) link(el.querySelector('#a-name').value.trim(), el.querySelector('#a-code').value.trim()); }; paint(); };
  return { on, person, auth, api, check, google, link, leave, mount, state: () => ({ pending: !!pending, note, busy }) };
}
