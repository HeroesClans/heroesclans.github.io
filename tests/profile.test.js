import test from 'node:test'; import assert from 'node:assert/strict'; import { DatabaseSync } from 'node:sqlite'; import fs from 'node:fs';
import worker from '../worker/src/index.js'; import { dayIn } from '../js/core.js'; import { addDays, reduce, create } from '../js/habits.js';
const hash = async s => Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))).toString('hex'), today = dayIn('UTC'), ALL = [0, 1, 2, 3, 4, 5, 6];
function d1() {
  const db = new DatabaseSync(':memory:'); db.exec(fs.readFileSync(new URL('../worker/schema.sql', import.meta.url), 'utf8'));
  const fit = (sql, a) => /\?1/.test(sql) ? [Object.fromEntries(a.map((v, i) => ['?' + (i + 1), v]))] : a;
  const prepare = (sql, args = []) => ({ bind: (...a) => prepare(sql, a), first: async () => db.prepare(sql).get(...fit(sql, args)) ?? null, run: async () => db.prepare(sql).run(...fit(sql, args)) });
  return { raw: db, prepare };
}
const txt = s => [{ plain_text: s }], reg = (who, battle, n, ok = true) => ({ who, battle, n, ok });
async function world() {
  const env = { ALLOWED_ORIGIN: 'https://web.test', NOTION_API_KEY: 'x', GOOGLE_CLIENT_ID: 'c', CONFIG_URL: 'https://web.test/data/config.json', DB: d1() }, real = globalThis.fetch, log = console.error; console.error = () => {};
  const w = { env, battles: [], down: false, calls: 0, people: [['p1', 'Nova', 'Vega'], ['p2', 'Luna', 'Vega'], ['p3', 'Atlas', 'Sirius'], ['p4', 'Sin Clan', null]], left: {}, regs: [reg('p1', 'n1', 50), reg('p2', 'n1', 100), reg('p3', 'n1', 200), reg('p1', 'n2', 70), reg('p2', 'n2', 9, false)] };
  globalThis.fetch = async (u, i = {}) => {
    u = String(u); if (u === 'https://web.test/data/season.json') return Response.json({ season: 12, rounds: [{ id: 'uno', scores: [1, 2, 3, 4] }, { id: 'dos' }] }); if (u === 'https://web.test/data/battles.json') return Response.json([{ id: 'dos', orden: 2 }, { id: 'uno', orden: 1 }]);
    if (u === env.CONFIG_URL) return Response.json({ proofs: { battles: w.battles } });
    w.calls++; if (w.down) return new Response('', { status: 503 }); const b = JSON.parse(i.body || '{}'), f = JSON.stringify(b.filter ?? {}), list = l => Response.json({ results: l, has_more: false });
    if (u.includes('7a6eaaf0')) return list([['n1', 'uno'], ['n2', 'dos'], ['n9', 'vieja']].map(([id, web]) => ({ id, properties: { 'ID web': { rich_text: txt(web) } } })));
    if (u.includes('9bac9d1196') || u.includes('9f27')) { assert.ok(f.includes('Prueba válida')); return list(w.regs.filter(r => r.ok && (f.includes('Héroe') ? f.includes(`"${r.who}"`) : f.includes(`"${r.battle}"`))).map(r => ({ properties: { 'Héroe': { relation: [{ id: r.who }] }, Batalla: { relation: [{ id: r.battle }] }, Resultado: { number: r.n } } }))); }
    if (u.includes('77b528e6')) return list([['Vega', 'https://chat.whatsapp.com/VEGA1'], ['Sirius', 'https://chat.whatsapp.com/SIRIUS1'], ['Arturo', 'https://otra.test/x']].map(([c, url]) => ({ properties: { Clan: { title: txt(c) }, WhatsApp: { url } } })));
    return list(w.people.map(([id, name, clan]) => ({ id, properties: { 'Nombre Skool': { title: txt(name) }, Alias: { rich_text: [] }, Clan: { select: clan && { name: clan } }, 'Salió el': { date: w.left[id] ? { start: w.left[id] } : null }, 'Código': { formula: { string: 'SECRETO' + id } }, 'Líder de clan': { checkbox: w.leader === id } } })));
  };
  for (const [id, name, clan] of w.people) { env.DB.raw.prepare('INSERT INTO people (id, google_sub, page, code_hash, name, clan, checked, created) VALUES (?,?,?,?,?,?,?,0)').run('u-' + id, 'g' + id, id, 'h', name, clan, Date.now() + 9e8); env.DB.raw.prepare('INSERT INTO sessions VALUES (?,?,?)').run(await hash(id.padEnd(43, 'a')), 'u-' + id, Date.now() + 9e8); }
  w.call = async (who, path, body) => { const r = await worker.fetch(new Request('https://w.test' + path, { method: body ? 'POST' : 'GET', headers: { Origin: 'https://web.test', ...(who && { Authorization: 'Bearer ' + who.padEnd(43, 'a') }) }, body: body && JSON.stringify(body) }), env); return { status: r.status, ...await r.json() }; };
  w.save = (who, ...ops) => w.call(who, '/perfil', { ops, tz: 'America/Bogota' }); w.end = () => { globalThis.fetch = real; console.error = log; }; return w;
}
const scene = (name, fn) => test('Perfil: ' + name, async () => { const w = await world(); try { await fn(w); } finally { w.end(); } });
const habit = (id, name = 'Leer') => ({ t: 'habit', id, name, days: ALL, on: today }), mark = (id, done = true) => ({ t: 'mark', id, date: today, done, on: today });

scene('guarda los hábitos en la cuenta y los devuelve en otro dispositivo', async w => {
  await w.save('p1', habit('h1'), mark('h1')); const { status, perfil } = await w.save('p1');
  assert.equal(status, 200); assert.deepEqual(perfil.done[today], ['h1']); assert.equal(perfil.habits[0].name, 'Leer'); assert.equal(perfil.tz, 'America/Bogota'); assert.deepEqual([perfil.name, perfil.clan, perfil.season], ['Nova', 'vega', 12]);
});
scene('dos dispositivos a la vez no se pisan y repetir un envío no duplica', async w => {
  await w.save('p1', ...Array.from({ length: 5 }, (_, i) => habit('h' + i)));
  await Promise.all([0, 1, 2, 3, 4].map(i => w.save('p1', mark('h' + i)))); await w.save('p1', mark('h0'), habit('h0'));
  const { perfil } = await w.save('p1'); assert.equal(perfil.done[today].length, 5); assert.equal(perfil.habits.length, 5);
});
scene('cada persona solo ve y cambia lo suyo, y sin sesión o sin clan no hay perfil', async w => {
  await w.save('p1', habit('h1'), mark('h1')); const b = await w.save('p2', mark('h1')); assert.deepEqual([b.perfil.habits, b.perfil.done], [[], {}]);
  assert.equal((await w.save(null)).status, 401); assert.equal((await w.call(null, '/clan')).status, 401); assert.equal((await w.save('p4')).codigo, 'clan'); assert.equal((await w.call('p4', '/clan')).codigo, 'clan');
});
scene('no acepta trampas ni datos mal formados', async w => {
  await w.save('p1', habit('h1')); const r = await w.save('p1', { t: 'battle', season: 12, battle: 'dos', on: today }, { t: 'clan', clan: 'sirius' }, { t: 'alias', alias: 'Otro' }, { t: 'season', season: 99 }, { t: 'mark', id: 'h1', date: addDays(today, -30), done: true, on: addDays(today, -30) }, { t: 'mark', id: 'h1', date: '2027-13-45', done: true, on: today }, { t: 'habit', id: 'h2', name: 'x', days: [9], on: today }, { t: 'tz', tz: 'Luna/Base' }, { t: 'show', id: 'inventada', on_: true }, null, 7);
  const p = r.perfil; assert.deepEqual([p.clan, p.alias, p.season, p.habits.length, p.done, p.tz, p.show], ['vega', 'Nova', 12, 1, {}, 'America/Bogota', []]);
  assert.equal((await w.call('p1', '/perfil', { ops: 'x' })).status, 400); assert.equal((await w.call('p1', '/perfil', { ops: Array(201).fill(1) })).status, 400); assert.equal((await w.call('p1', '/perfil', { ops: [{ name: 'x'.repeat(2e5) }] })).status, 400);
});
scene('las batallas salen de las pruebas validadas y una corrección las quita', async w => {
  let { perfil } = await w.save('p1'); assert.deepEqual(Object.keys(perfil.battles), ['t12:uno', 't12:dos']); assert.equal(perfil.battles['t12:uno'].clan, 'vega');
  assert.deepEqual(Object.keys((await w.save('p2')).perfil.battles), ['t12:uno']);
  w.regs[3].ok = false; const n = w.calls; await w.save('p1'); assert.equal(w.calls, n, 'no pregunta a Notion en cada cambio');
  w.env.DB.raw.exec('UPDATE profiles SET battles = 0'); assert.deepEqual(Object.keys((await w.save('p1')).perfil.battles), ['t12:uno']);
});
scene('si Notion se cae, los hábitos se guardan y las batallas no se pierden', async w => {
  await w.save('p1', habit('h1')); w.down = true; w.env.DB.raw.exec('UPDATE profiles SET battles = 0'); const { status, perfil } = await w.save('p1', mark('h1'));
  assert.equal(status, 200); assert.deepEqual(perfil.done[today], ['h1']); assert.equal(Object.keys(perfil.battles).length, 2);
});
scene('la clasificación es solo del propio clan y no adelanta resultados sin publicar', async w => {
  const r = await w.call('p1', '/clan'); assert.deepEqual(r.batallas, ['uno', 'dos']); assert.equal(r.clan, 'Vega');
  assert.deepEqual(r.heroes.map(h => [h.alias, h.results, h.points, h.yo]), [['Nova', [50, null], [25, null], true], ['Luna', [100, null], [50, null], false]]);
  assert.ok(!/Atlas|SECRETO|"p\d"/.test(JSON.stringify(r))); assert.deepEqual((await w.call('p3', '/clan')).heroes.map(h => h.alias), ['Atlas']);
});
scene('quien administra ve los cuatro clanes, pero solo sus propios hábitos', async w => {
  w.env.DB.raw.exec("UPDATE people SET admin = 1 WHERE id = 'u-p4'"); await w.save('p1', habit('h1'));
  const r = await w.call('p4', '/clan'); assert.equal(r.todos, true); assert.deepEqual(r.heroes.map(h => [h.alias, h.clan]), [['Nova', 'Vega'], ['Luna', 'Vega'], ['Atlas', 'Sirius']]); assert.equal((await w.call('p1', '/clan')).todos, undefined);
  const { status, perfil } = await w.save('p4', habit('a1')); assert.equal(status, 200); assert.deepEqual([perfil.clan, perfil.habits.map(h => h.id)], ['sirius', ['a1']]);
});
scene('quien lidera ve quién de su clan ha entregado, sin cifras sin publicar', async w => {
  w.env.DB.raw.exec("UPDATE people SET leader = 1, led = '[11,12]' WHERE id = 'u-p1'"); w.leader = 'p1'; const r = await w.call('p1', '/clan');
  assert.deepEqual(r.equipo.map(h => [h.alias, h.hecho, !!h.lider]), [['Nova', [true, true], true], ['Luna', [true, false], false]]); assert.ok(!/70|Atlas|"p\d"/.test(JSON.stringify(r)));
  const b = await w.call('p2', '/clan'); assert.equal(b.equipo, undefined); assert.equal(b.heroes[0].lider, true); const { persona } = await w.call('p1', '/yo'); assert.deepEqual([persona.lider, persona.temporadas], [true, [11, 12]]); assert.equal((await w.call('p2', '/yo')).persona.lider, undefined);
});
scene('la invitación de WhatsApp solo llega a su clan', async w => {
  const a = await w.call('p1', '/clan'); assert.deepEqual(a.invitaciones, { Vega: 'https://chat.whatsapp.com/VEGA1' }); assert.ok(!/SIRIUS1/.test(JSON.stringify(a)));
  assert.equal((await w.call(null, '/clan')).invitaciones, undefined); w.env.DB.raw.exec("UPDATE people SET admin = 1 WHERE id = 'u-p4'");
  assert.deepEqual(Object.keys((await w.call('p4', '/clan')).invitaciones), ['Vega', 'Sirius'], 'un enlace que no es de WhatsApp no sale');
});
scene('«Participo» apunta una vez, se puede quitar y solo vale para la batalla que toca', async w => {
  assert.deepEqual((await w.call('p1', '/apuntar', {})).batalla, null);
  w.battles = [{ id: 'vieja', inicio: '2020-01-01', fin: '2020-01-02', entrega: '2999-01-01' }, { id: 'b2', inicio: '2998-01-01', fin: '2998-01-02' }, { id: 'b1', inicio: addDays(today, 3), fin: addDays(today, 5) }];
  assert.deepEqual(await w.call('p1', '/apuntar', {}), { status: 200, batalla: 'b1', total: 0, yo: false });
  await w.call('p1', '/apuntar', { si: true, batalla: 'b1' }); await w.call('p1', '/apuntar', { si: true, batalla: 'b1' });
  assert.deepEqual(await w.call('p2', '/apuntar', { si: true, batalla: 'b1' }), { status: 200, batalla: 'b1', total: 2, yo: true });
  assert.deepEqual(await w.call('p1', '/apuntar', { si: false, batalla: 'b1' }), { status: 200, batalla: 'b1', total: 1, yo: false });
  assert.equal((await w.call('p1', '/apuntar', { si: true, batalla: 'b2' })).status, 409); assert.equal((await w.call('p4', '/apuntar', { si: true, batalla: 'b1' })).codigo, 'clan'); assert.equal((await w.call(null, '/apuntar', { si: true, batalla: 'b1' })).status, 401);
  assert.deepEqual(await w.call(null, '/apuntados'), { status: 200, batalla: 'b1', total: 1 }); assert.equal((await w.call(null, '/apuntados?batalla=b2')).total, 0); assert.equal((await w.call(null, '/apuntados?batalla=' + encodeURIComponent("x' OR 1"))).status, 400);
});
scene('la clasificación se guarda un rato, aguanta una caída y no enseña a quien se fue', async w => {
  await w.call('p1', '/clan'); const n = w.calls; await w.call('p2', '/clan'); assert.equal(w.calls, n);
  w.env.DB.raw.exec('UPDATE cache SET at = 0'); w.down = true; assert.equal((await w.call('p1', '/clan')).heroes.length, 2);
  w.down = false; w.left.p2 = addDays(today, -20); assert.deepEqual((await w.call('p1', '/clan')).heroes.map(h => h.alias), ['Nova']);
});

test('Cola: guarda sin conexión, lo envía al volver y no pierde lo marcado mientras viaja', async () => {
  const mem = new Map(); globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: k => mem.delete(k) }; globalThis.addEventListener ??= () => {};
  const store = await import('../js/store.js'), blank = () => create({ id: 'u', name: 'Nova', clan: 'vega', tz: 'Europe/Madrid', season: 12 }); let server = blank(), down = true, gate = null, got = 0;
  store.remote(async ops => { if (down) throw Error('red'); got += ops.length; server = ops.reduce(reduce, server); const s = structuredClone(server); await gate; return s; });
  store.use('cuenta.u'); store.start(blank()); store.apply(habit('h1')); store.apply(mark('h1')); await store.sync(); assert.equal(store.offline(), true); assert.equal(store.get().habits.length, 1);
  store.forget(); assert.ok(store.get(), 'no borra lo que falta por enviar');
  down = false; let go; gate = new Promise(r => go = r); const trip = store.sync(); store.apply(habit('h2', 'Meditar')); go(); await trip; gate = null; await store.sync();
  assert.deepEqual(store.get().habits.map(h => h.id), ['h1', 'h2']); assert.deepEqual(server.habits.map(h => h.id), ['h1', 'h2']); assert.equal(got, 3); assert.equal(store.offline(), false);
  server = reduce(server, mark('h2')); await store.sync(); assert.deepEqual(store.get().done[today], ['h1', 'h2'], 'llega lo de otro dispositivo');
  store.forget(); assert.equal(store.get(), null); assert.equal([...mem.keys()].filter(k => k.startsWith('cuenta')).length, 0);
});
