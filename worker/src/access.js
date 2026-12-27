// Acceso: Google dice quién es la cuenta y el código personal, solo la primera vez, qué miembro de Heroes Academy es.
// La lista de miembros es la base «Héroes» de Notion. Quien se va conserva el acceso GRACE días y nunca pierde su historial.
import { dayIn } from '../../js/core.js';
import { notion, post, HEROES } from './notion.js'; import { sync, clan } from './profile.js';
import { count, join } from './join.js';
export const GRACE = 14;
const DAY = 864e5, SESSION = 60 * DAY, FRESH = 15 * 6e4, WINDOW = 15 * 6e4, MAX_TRIES = 5, MAX_IP = 60;
export class Denied extends Error { constructor(status, code, message) { super(message); this.status = status; this.code = code; } }

const b64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const hash = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
export const cleanCode = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export const cleanName = s => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export const lastDay = left => { if (!left) return null; const d = new Date(left + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + GRACE - 1); return d.toISOString().slice(0, 10); };
// Quien administra se marca en Notion («Administrador»). Conserva siempre el acceso y puede no tener clan
export const active = p => !p.gone && (!!p.admin || !p.left_on || dayIn('Europe/Madrid') <= lastDay(p.left_on));

// Firma, destinatario, emisor y caducidad del token de Google
let keys = null, keysAt = 0;
async function googleKey(kid) {
  const age = Date.now() - keysAt;
  if (!keys || age > 36e5 || (!keys.some(k => k.kid === kid) && age > 6e4)) { const r = await fetch('https://www.googleapis.com/oauth2/v3/certs'); if (!r.ok) throw Error('Google ' + r.status); keys = (await r.json()).keys; keysAt = Date.now(); }
  return keys.find(k => k.kid === kid);
}
export async function verifyGoogle(token, env) {
  const no = () => new Denied(401, 'google', 'No se pudo comprobar tu cuenta de Google. Vuelve a entrar.');
  const part = String(token ?? '').split('.'); if (part.length !== 3 || token.length > 4096) throw no();
  let head, body, sig; try { [head, body] = part.slice(0, 2).map(p => JSON.parse(new TextDecoder().decode(b64(p)))); sig = b64(part[2]); } catch { throw no(); }
  if (head?.alg !== 'RS256' || !env.GOOGLE_CLIENT_ID) throw no();
  const jwk = await googleKey(head.kid); if (!jwk) throw no();
  const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, sig, new TextEncoder().encode(part[0] + '.' + part[1]))) throw no();
  if (body.aud !== env.GOOGLE_CLIENT_ID || !['accounts.google.com', 'https://accounts.google.com'].includes(body.iss) || !(body.exp * 1000 > Date.now()) || !body.sub) throw no();
  return String(body.sub);
}

// Una fila de «Héroes»
export const plain = p => (p?.title ?? p?.rich_text ?? []).map(t => t.plain_text ?? '').join('').trim();
// Temporadas como líder: «T9», «T12»… quedan en números y en orden
const seasons = p => (p?.multi_select ?? []).map(o => +/\d+/.exec(o.name)?.[0]).filter(Boolean).sort((a, b) => a - b);
export const member = page => { const p = page.properties; return { page: page.id, name: plain(p['Nombre Skool']), alias: plain(p.Alias) || null, clan: p.Clan?.select?.name ?? null, left_on: p['Salió el']?.date?.start?.slice(0, 10) ?? null, code: cleanCode(p['Código']?.formula?.string), admin: p.Administrador?.checkbox ? 1 : 0, leader: p['Líder de clan']?.checkbox && p.Clan?.select ? 1 : 0, led: JSON.stringify(seasons(p['Temporadas de líder'])), gone: page.in_trash || page.archived ? 1 : 0 }; };

// Se cuenta antes de comprobar, para que varios intentos a la vez no se salten el límite
async function spend(env, key, max) {
  const now = Date.now(), r = await env.DB.prepare('INSERT INTO tries (key, n, since) VALUES (?1, 1, ?2) ON CONFLICT(key) DO UPDATE SET n = CASE WHEN since < ?3 THEN 1 ELSE n + 1 END, since = CASE WHEN since < ?3 THEN ?2 ELSE since END RETURNING n').bind(key, now, now - WINDOW).first();
  if (r.n > max) throw new Denied(429, 'espera', 'Demasiados intentos. Espera 15 minutos y vuelve a probar.');
}
const closed = () => new Denied(403, 'fuera', 'Tu acceso a Heroes Academy ha terminado. Tu historial sigue guardado por si vuelves.');
const recode = () => new Denied(403, 'codigo', 'Hace falta tu código personal.');

// Trae los cambios de Notion como mucho cada 15 minutos. Si Notion no responde, vale lo último que se sabía.
async function refresh(p, env, force) {
  if (force || Date.now() - p.checked > FRESH) {
    let m = null;
    try { m = member(await notion('/pages/' + p.page, env, { method: 'GET' })); } catch (e) { if (e.status === 404) m = { ...p, gone: 1, code: null }; else console.error('Miembro: ' + e.message); }
    if (m) {
      const same = m.gone || await hash(m.code) === p.code_hash;
      p = { ...p, name: m.name || p.name, alias: m.alias, clan: m.clan, left_on: m.left_on, admin: m.admin, leader: m.leader ?? 0, led: m.led ?? '[]', gone: m.gone, checked: Date.now() };
      // con el código cambiado no se renueva «checked»: la próxima petición vuelve a comprobarlo
      if (!same) { await env.DB.prepare('DELETE FROM sessions WHERE person = ?').bind(p.id).run(); throw recode(); }
      await env.DB.prepare('UPDATE people SET name = ?, alias = ?, clan = ?, left_on = ?, admin = ?, leader = ?, led = ?, gone = ?, checked = ? WHERE id = ?').bind(p.name, p.alias, p.clan, p.left_on, p.admin, p.leader, p.led, p.gone, p.checked, p.id).run();
    }
  }
  if (!active(p)) throw closed();
  return p;
}
// Los perfiles necesitan un clan por dentro. Quien administra sin clan usa Sirius ahí, pero no cuenta para él: su ficha
// sigue sin clan y la web le pone el símbolo de HeroesClans («neutral»)
export const seat = p => p.clan || (p.admin ? 'Sirius' : null);
const show = p => ({ id: p.id, nombre: p.name, alias: p.alias || p.name, clan: seat(p), hasta: p.admin ? null : lastDay(p.left_on), ...(p.admin && { admin: true, neutral: !p.clan }), ...(p.leader && p.clan && { lider: true }), ...(p.led?.length > 2 && { temporadas: JSON.parse(p.led) }) });
async function open(p, env) {
  const token = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, ''), now = Date.now();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE expires < ?').bind(now), env.DB.prepare('DELETE FROM tries WHERE since < ?').bind(now - WINDOW),
    env.DB.prepare('INSERT INTO sessions (hash, person, expires) VALUES (?, ?, ?)').bind(await hash(token), p.id, now + SESSION)
  ]);
  return { token, persona: show(p) };
}
const bearer = request => /^Bearer ([\w-]{43})$/.exec(request.headers.get('Authorization') || '')?.[1];

export async function whoIs(request, env) {
  const token = bearer(request), p = token && await env.DB.prepare('SELECT p.* FROM sessions s JOIN people p ON p.id = s.person WHERE s.hash = ? AND s.expires > ?').bind(await hash(token), Date.now()).first();
  if (!p) throw new Denied(401, 'sesion', 'Entra en tu perfil para continuar.');
  return refresh(p, env);
}
async function enter({ google }, env) {
  const sub = await verifyGoogle(google, env), p = await env.DB.prepare('SELECT * FROM people WHERE google_sub = ?').bind(sub).first();
  if (!p) throw recode();
  return open(await refresh(p, env, true), env);
}
async function link({ google, nombre, codigo }, env, request) {
  const sub = await verifyGoogle(google, env), code = cleanCode(codigo).slice(0, 40), ip = 'ip:' + await hash(request.headers.get('CF-Connecting-IP') || '');
  await spend(env, ip, MAX_IP); await spend(env, 'g:' + sub, MAX_TRIES);
  const wrong = () => new Denied(422, 'datos', 'El nombre o el código no coinciden. Revísalos y vuelve a probar.');
  if (code.length < 8 || !cleanName(nombre)) throw wrong();
  const found = await post(`/data_sources/${HEROES}/query`, env, { page_size: 2, filter: { property: 'Código', formula: { string: { equals: code } } } });
  const m = found.results?.length === 1 && member(found.results[0]);
  if (!m || m.gone || m.code !== code || cleanName(m.name) !== cleanName(nombre)) throw wrong();
  if (!active(m)) throw closed();
  const h = await hash(code), mine = await env.DB.prepare('SELECT page FROM people WHERE google_sub = ?').bind(sub).first();
  if (mine && mine.page !== m.page) throw new Denied(409, 'unida', 'Esta cuenta de Google ya está unida a otra persona.');
  // Un código ya usado solo sirve a su dueño. Si se cambia en Notion, la persona puede unir otra cuenta y la anterior deja de valer.
  const now = Date.now(), p = await env.DB.prepare(`INSERT INTO people (id, google_sub, page, code_hash, name, alias, clan, left_on, gone, checked, created, admin, leader, led) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 0, ?9, ?9, ?10, ?11, ?12)
    ON CONFLICT(page) DO UPDATE SET google_sub = ?2, code_hash = ?4, name = ?5, alias = ?6, clan = ?7, left_on = ?8, gone = 0, checked = ?9, admin = ?10, leader = ?11, led = ?12 WHERE people.google_sub = ?2 OR people.code_hash <> ?4 RETURNING *`)
    .bind(crypto.randomUUID(), sub, m.page, h, m.name, m.alias, m.clan, m.left_on, now, m.admin, m.leader, m.led).first();
  if (!p) throw new Denied(409, 'usado', 'Ese código ya está unido a otra cuenta de Google. Pide uno nuevo.');
  await env.DB.batch([env.DB.prepare('DELETE FROM sessions WHERE person = ?').bind(p.id), env.DB.prepare('DELETE FROM tries WHERE key = ?').bind('g:' + sub)]);
  return open(p, env);
}
export async function access(path, request, env) {
  if (path === '/yo' && request.method === 'GET') return { persona: show(await whoIs(request, env)) };
  if (path === '/clan' && request.method === 'GET') return clan(await whoIs(request, env), env);
  if (path === '/apuntados' && request.method === 'GET') return count(request.url, env);
  if (request.method !== 'POST') throw new Denied(405, 'metodo', 'Método no permitido.');
  if (path === '/salir') { const t = bearer(request); if (t) await env.DB.prepare('DELETE FROM sessions WHERE hash = ?').bind(await hash(t)).run(); return { ok: true }; }
  let body; try { const t = await request.text(); if (t.length < 1e5) body = JSON.parse(t); } catch {} if (!body || typeof body !== 'object') throw new Denied(400, 'datos', 'Petición no válida.');
  if (path === '/perfil') return sync(await whoIs(request, env), body, env);
  if (path === '/apuntar') return join(await whoIs(request, env), body, env);
  if (path === '/entrar') return enter(body, env);
  if (path === '/vincular') return link(body, env, request);
  throw new Denied(404, 'ruta', 'No existe.');
}
