import test from 'node:test'; import assert from 'node:assert/strict'; import { DatabaseSync } from 'node:sqlite'; import fs from 'node:fs';
import worker from '../worker/src/index.js'; import { lastDay } from '../worker/src/access.js'; import { dayIn } from '../js/core.js'; import { account } from '../js/account.js';
// Base de datos real en memoria con la misma forma que D1
function d1() {
  const db = new DatabaseSync(':memory:'); db.exec(fs.readFileSync(new URL('../worker/schema.sql', import.meta.url), 'utf8'));
  const prepare = (sql, args = []) => ({ bind: (...a) => prepare(sql, a), first: async () => db.prepare(sql).get(...fit(sql, args)) ?? null, run: async () => db.prepare(sql).run(...fit(sql, args)) });
  const fit = (sql, a) => /\?1/.test(sql) ? [Object.fromEntries(a.map((v, i) => ['?' + (i + 1), v]))] : a;
  return { raw: db, prepare, batch: async l => { for (const s of l) await s.run(); } };
}
const RSA = { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' };
const good = await crypto.subtle.generateKey(RSA, true, ['sign', 'verify']), evil = await crypto.subtle.generateKey(RSA, true, ['sign', 'verify']);
const jwk = { ...await crypto.subtle.exportKey('jwk', good.publicKey), kid: 'k1' }, enc = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
async function token(sub, extra = {}, { key = good, head = {} } = {}) {
  const t = enc({ alg: 'RS256', kid: 'k1', ...head }) + '.' + enc({ iss: 'https://accounts.google.com', aud: 'cliente', sub, exp: Date.now() / 1000 + 3600, email: 'nadie@example.com', ...extra });
  return t + '.' + Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key.privateKey, new TextEncoder().encode(t))).toString('base64url');
}
const ago = n => { const d = new Date(dayIn('Europe/Madrid') + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
function world() {
  const env = { ALLOWED_ORIGIN: 'https://web.test', NOTION_API_KEY: 'x', GOOGLE_CLIENT_ID: 'cliente', CONFIG_URL: 'https://web.test/c', DB: d1() }, real = globalThis.fetch, log = console.error; console.error = () => {};
  const w = { env, down: false, sent: [], heroes: [{ id: 'p1', name: 'Nova Íñiguez', code: 'ABCD123456', clan: 'Vega', left: null }, { id: 'p2', name: 'Otra Persona', code: 'ZZZZ999999', clan: null, left: null }] };
  const page = h => ({ id: h.id, in_trash: !!h.trash, properties: { 'Nombre Skool': { title: [{ plain_text: h.name }] }, Alias: { rich_text: [] }, Clan: { select: h.clan && { name: h.clan } }, 'Salió el': { date: h.left && { start: h.left } }, Administrador: { checkbox: !!h.admin }, 'Líder de clan': { checkbox: !!h.leader }, 'Temporadas de líder': { multi_select: (h.led ?? []).map(name => ({ name })) }, 'Código': { formula: { type: 'string', string: h.code } } } });
  globalThis.fetch = async (u, i = {}) => {
    if (/certs$/.test(u)) return Response.json({ keys: [jwk] }); if (u === env.CONFIG_URL) return Response.json({ proofs: { battles: [{ id: 'c1t1-b1', inicio: '2020-01-01', fin: '2999-01-01' }] } });
    if (w.down) return new Response('', { status: 503 }); const path = new URL(u).pathname.replace('/v1', '');
    if (/query$/.test(path)) { const f = JSON.parse(i.body).filter; return Response.json({ results: w.heroes.filter(h => h.code === f.formula.string.equals).map(page) }); }
    if (i.method === 'GET') { const h = w.heroes.find(h => '/pages/' + h.id === path); return h ? Response.json(page(h)) : new Response('', { status: 404 }); }
    w.sent.push([path, i.body]); return Response.json({ id: 'n' + w.sent.length });
  };
  w.call = async (path, body, { bearer, origin = env.ALLOWED_ORIGIN, method = body ? 'POST' : 'GET' } = {}) => { const r = await worker.fetch(new Request('https://w.test' + path, { method, headers: { Origin: origin, ...(bearer ? { Authorization: 'Bearer ' + bearer } : {}) }, body: body instanceof FormData ? body : body && JSON.stringify(body) }), env); return { status: r.status, ...await r.json() }; };
  w.link = async (sub, nombre = 'Nova Íñiguez', codigo = 'ABCD123456') => w.call('/vincular', { google: await token(sub), nombre, codigo });
  w.stale = () => env.DB.raw.exec('UPDATE people SET checked = 0'); w.end = () => { globalThis.fetch = real; console.error = log; }; return w;
}
const scene = (name, fn) => test('Acceso: ' + name, async () => { const w = world(); try { await fn(w); } finally { w.end(); } });

scene('la primera vez pide código y después entra solo con Google', async w => {
  let r = await w.call('/entrar', { google: await token('g1') }); assert.deepEqual([r.status, r.codigo], [403, 'codigo']);
  r = await w.link('g1', '  nova iniguez ', 'abcd-123 456'); assert.equal(r.status, 200); assert.equal(r.persona.nombre, 'Nova Íñiguez'); assert.equal(r.persona.clan, 'Vega');
  r = await w.call('/entrar', { google: await token('g1') }); assert.equal(r.status, 200);
  assert.equal((await w.call('/yo', null, { bearer: r.token })).persona.nombre, 'Nova Íñiguez');
  const all = JSON.stringify(['people', 'sessions'].map(t => w.env.DB.raw.prepare('SELECT * FROM ' + t).all())); for (const secret of [r.token, 'ABCD123456', 'example.com']) assert.ok(!all.includes(secret));
});
scene('rechaza tokens de Google falsos, ajenos o caducados', async w => {
  const bad = [await token('g1', {}, { key: evil }), await token('g1', { aud: 'otra-web' }), await token('g1', { iss: 'https://malo.test' }), await token('g1', { exp: 1 }), await token('g1', { exp: undefined }), await token('g1', {}, { head: { alg: 'none' } }), await token('g1', {}, { head: { kid: 'k9' } }), 'a.b.c', '', null];
  for (const google of bad) { assert.equal((await w.call('/entrar', { google })).status, 401); assert.equal((await w.call('/vincular', { google, nombre: 'Nova Íñiguez', codigo: 'ABCD123456' })).status, 401); }
  w.env.GOOGLE_CLIENT_ID = ''; assert.equal((await w.call('/entrar', { google: await token('g1', { aud: '' }) })).status, 401);
});
scene('un código usado no sirve para otra cuenta, ni una cuenta para dos personas', async w => {
  await w.link('g1'); assert.equal((await w.link('g2')).codigo, 'usado'); assert.equal((await w.link('g1', 'Otra Persona', 'ZZZZ999999')).codigo, 'unida');
});
scene('el nombre y el código tienen que ser de la misma persona', async w => {
  const a = await w.link('g1', 'Otra Persona'), b = await w.link('g2', 'Nova Íñiguez', 'NOEXISTE99'); assert.equal(a.status, 422); assert.equal(a.error, b.error);
  w.heroes[1].code = '1234'; assert.equal((await w.link('g3', 'Otra Persona', '1234')).status, 422);
});
scene('corta tras cinco fallos, también si llegan a la vez', async w => {
  const r = await Promise.all(Array.from({ length: 9 }, () => w.link('g1', 'Nova Íñiguez', 'MALMALMAL'))); assert.equal(r.filter(x => x.status === 422).length, 5); assert.equal(r.filter(x => x.status === 429).length, 4);
  assert.equal((await w.link('g1')).status, 429); w.env.DB.raw.exec('UPDATE tries SET since = 0'); assert.equal((await w.link('g1')).status, 200);
});
scene('quien se va conserva 14 días, luego pierde el acceso, y al volver recupera su cuenta', async w => {
  const { token: t, persona } = await w.link('g1'), yo = () => { w.stale(); return w.call('/yo', null, { bearer: t }); };
  assert.equal(lastDay('2027-01-01'), '2027-01-14');
  w.heroes[0].left = ago(13); let r = await yo(); assert.equal(r.status, 200); assert.equal(r.persona.hasta, dayIn('Europe/Madrid'));
  w.heroes[0].left = ago(14); r = await yo(); assert.deepEqual([r.status, r.codigo], [403, 'fuera']); assert.equal((await w.call('/entrar', { google: await token('g1') })).codigo, 'fuera');
  assert.equal(w.env.DB.raw.prepare('SELECT count(*) n FROM people').get().n, 1);
  w.heroes[0].left = null; r = await yo(); assert.equal(r.status, 200); assert.equal(r.persona.id, persona.id); assert.equal(r.persona.hasta, null);
});
scene('el plazo se cumple aunque Notion esté caído, y una caída no echa a nadie', async w => {
  const { token: t } = await w.link('g1'); w.down = true; w.stale(); assert.equal((await w.call('/yo', null, { bearer: t })).status, 200);
  w.env.DB.raw.prepare('UPDATE people SET left_on = ?').run(ago(14)); assert.equal((await w.call('/yo', null, { bearer: t })).codigo, 'fuera'); assert.equal((await w.link('g5')).status, 503);
});
scene('quien administra conserva el acceso, no cuenta para un clan y deja de serlo al desmarcarlo', async w => {
  const h = w.heroes[1]; h.admin = true; h.left = ago(60); let r = await w.link('g9', 'Otra Persona', 'ZZZZ999999'); const { token: t } = r; assert.deepEqual([r.status, r.persona.admin, r.persona.neutral, r.persona.hasta], [200, true, true, null]);
  assert.equal(w.env.DB.raw.prepare('SELECT clan FROM people').get().clan, null); const f = new FormData(); f.set('resultado', '5'); assert.equal((await w.call('/', f, { bearer: t })).status, 409);
  h.left = null; h.admin = false; w.stale(); r = await w.call('/yo', null, { bearer: t }); assert.deepEqual([r.persona.admin, r.persona.clan], [undefined, null]);
  h.admin = true; w.stale(); assert.equal((await w.call('/yo', null, { bearer: t })).persona.admin, true); h.trash = true; w.stale(); assert.equal((await w.call('/yo', null, { bearer: t })).codigo, 'fuera');
  assert.equal((await w.link('g1')).persona.admin, undefined);
  Object.assign(w.heroes[0], { leader: true, led: ['T12', 'T9'] }); r = await w.link('g1'); assert.deepEqual([r.persona.lider, r.persona.temporadas], [true, [9, 12]]);
  w.heroes[0].leader = false; w.stale(); r = await w.call('/yo', null, { bearer: r.token }); assert.deepEqual([r.persona.lider, r.persona.temporadas], [undefined, [9, 12]], 'deja de liderar y conserva sus temporadas');
});
scene('borrar la fila quita el acceso', async w => { const { token: t } = await w.link('g1'); w.heroes[0].trash = true; w.stale(); assert.equal((await w.call('/yo', null, { bearer: t })).codigo, 'fuera'); w.heroes.shift(); w.stale(); assert.equal((await w.call('/yo', null, { bearer: t })).codigo, 'fuera'); });
scene('cambiar el código cierra la cuenta anterior y permite unir otra', async w => {
  const { token: t, persona } = await w.link('g1'); w.heroes[0].code = 'NUEVO12345'; w.stale(); assert.equal((await w.call('/yo', null, { bearer: t })).codigo, 'codigo'); assert.equal((await w.call('/entrar', { google: await token('g1') })).codigo, 'codigo');
  const r = await w.link('g2', 'Nova Íñiguez', 'NUEVO12345'); assert.equal(r.status, 200); assert.equal(r.persona.id, persona.id); assert.equal((await w.link('g1', 'Nova Íñiguez', 'NUEVO12345')).codigo, 'usado');
});
scene('cerrar sesión, sesiones caducadas y otros orígenes', async w => {
  const { token: t } = await w.link('g1'); assert.equal((await w.call('/yo', null, { bearer: t, origin: 'https://malo.test' })).status, 403);
  await w.call('/salir', {}, { bearer: t }); assert.equal((await w.call('/yo', null, { bearer: t })).status, 401);
  const b = await w.call('/entrar', { google: await token('g1') }); w.env.DB.raw.exec('UPDATE sessions SET expires = 1'); assert.equal((await w.call('/yo', null, { bearer: b.token })).status, 401);
});
scene('las pruebas usan la identidad de la sesión, no la del formulario', async w => {
  const send = bearer => { const f = new FormData(); for (const [k, v] of Object.entries({ nombre: 'Otra Persona', clan: 'Sirius', resultado: '15.000', diversion: '8', experiencia: '9', confirmo: 'on' })) f.set(k, v); f.append('captura', new File(['x'], 'a.png', { type: 'image/png' })); return w.call('/', f, { bearer }); };
  assert.equal((await send()).status, 401); assert.equal(w.sent.length, 0);
  const { token: t } = await w.link('g1'); assert.equal((await send(t)).status, 201);
  const [proof, reg] = w.sent.filter(s => s[0] === '/pages').map(s => JSON.parse(s[1]).properties); assert.equal(proof['Nombre Skool'].title[0].text.content, 'Nova Íñiguez'); assert.equal(proof.Clan.select.name, 'Vega');
  assert.equal(reg['Héroe'].relation[0].id, 'p1'); assert.ok(!('Prueba válida' in reg));
  const o = await w.link('g2', 'Otra Persona', 'ZZZZ999999'); assert.equal((await send(o.token)).status, 409);
});
test('Entrada en la web: apagada sin configurar y sin perder la sesión si no hay conexión', async () => {
  const mem = new Map(), storage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: k => mem.delete(k) }, cfg = { url: 'https://w.test/', google: 'c' }; let answer;
  assert.equal(account(null, { storage }).on, false); assert.equal(account({ url: 'x' }, { storage }).on, false);
  const a = account(cfg, { storage, fetcher: async (u, i) => answer(u, i) }), bad = (codigo, status = 403) => () => Response.json({ error: 'No', codigo }, { status });
  answer = bad('codigo'); await a.google('t'); assert.equal(a.state().pending, true);
  answer = bad('datos', 422); await a.link('Nova', 'X'); assert.deepEqual([a.state().pending, a.state().note], [true, 'No']);
  answer = () => Response.json({ token: 'T', persona: { id: '1', nombre: 'Nova' } }); await a.link('Nova', 'Y'); assert.equal(a.person().nombre, 'Nova'); assert.equal(a.auth().Authorization, 'Bearer T');
  answer = () => { throw Error('red'); }; await a.check(); assert.ok(a.person()); answer = bad('servicio', 503); await a.check(); assert.ok(a.person());
  answer = bad('fuera'); await a.check(); assert.equal(a.person(), null); assert.equal(mem.size, 0);
});
