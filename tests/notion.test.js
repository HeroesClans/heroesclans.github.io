import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { build, simplify } from '../scripts/sync-notion.js'; import { headline, standings, rankPeople } from '../js/core.js';
const read = p => JSON.parse(fs.readFileSync(new URL(p, import.meta.url)));
// Las filas de la página NUEVA WEB del 27/12/2026, tal y como están en Notion.
const make = f => { const s = read('./fixtures/notion.json'); f?.(s); return s; }, old = Object.fromEntries(['season', 'clans', 'config'].map(n => [n, read(`./fixtures/${n}.json`)]));
const run = f => build(make(f), old), bat = (s, n, t = 0) => s.batallas.find(b => b['Número'] === n && (b['ID web'] || '').startsWith('c1t1') === !!t);

test('Notion: las filas reales dan la clasificación oficial', () => {
  const { data, warn } = run(); assert.deepEqual(warn, []);
  assert.deepEqual(data.battles.map(b => b.id), ['gratitud', 'deep-work', 'meditacion', 'pasos']); assert.deepEqual(data.season.rounds.map(r => r.scores), [[20, 18, 15, 15], [20, 18, 16, 14], [18, 20, 14, 16], null]);
  assert.deepEqual(data.season.rounds[2].averages, [30, 30, 18, 22.5]); assert.equal(data.battles[3].entrega, '2026-12-25'); assert.equal(headline(standings(data.season), 1), 'Sirius lidera por 2 puntos'); assert.deepEqual(data.calendar[0], { title: 'Resultados de Pasos', start: '2026-12-26', battle: 'pasos' });
});
test('Notion: una batalla sin publicar no deja ver ni su tema ni sus fechas', () => {
  const { data } = run(s => Object.assign(bat(s, 1, 1), { Batalla: 'SECRETO', Tema: 'lectura', Regla: 'SECRETO', Fechas: { start: '2027-02-10', end: null } }));
  assert.ok(!/SECRETO|lectura|2027/.test(JSON.stringify(data))); assert.deepEqual(data.config.proofs.battles[0], { id: 'c1t1-b1', name: 'Batalla 1', fondo: null, inicio: null, fin: null, entrega: null });
});
test('Notion: al publicarla abre sola la entrega', () => {
  const { data } = run(s => Object.assign(bat(s, 1, 1), { Batalla: 'Lectura', Tema: 'lectura', Fechas: { start: '2027-02-10', end: '2027-02-12' }, 'Entrega hasta': { start: '2027-02-14', end: null }, 'Publicar batalla': true }));
  assert.deepEqual(data.config.proofs.battles[0], { id: 'c1t1-b1', name: 'Lectura', fondo: 'lectura', inicio: '2027-02-10', fin: '2027-02-12', entrega: '2027-02-14' });
});
test('Notion: los resultados solo salen con los cuatro clanes y marcados', () => {
  const pts = (s, p) => { bat(s, 4)['Publicar resultados'] = true; s.resultados.slice(-4).forEach((r, i) => { r.Puntos = p[i]; }); };
  let r = run(s => pts(s, [14, 16, 20, null])); assert.equal(r.data.season.rounds[3].scores, null); assert.equal(r.warn.length, 1);
  r = run(s => pts(s, [14, 16, 20, 18])); assert.deepEqual(r.data.season.rounds[3].scores, [14, 16, 20, 18]); assert.deepEqual(r.warn, []);
  r = run(s => pts(s, [14, 16, 20, 81])); assert.match(r.warn[0], /suman 131/);
  r = run(s => { pts(s, [14, 16, 20, 18]); s.resultados.push({ ...s.resultados.at(-1) }); }); assert.equal(r.data.season.rounds[3].scores, null);
  r = run(s => { pts(s, [14, 16, 20, 18]); bat(s, 4)['Publicar resultados'] = false; }); assert.equal(r.data.season.rounds[3].scores, null);
});
test('Notion: lo imposible para todo sin tocar la web', () => {
  assert.throws(() => run(s => { s.temporadas[0]['Mostrar en web'] = true; }), /una sola/); assert.throws(() => run(s => { s.batallas = []; }), /ninguna batalla/); assert.throws(() => run(s => { bat(s, 4).Tema = null; }), /tema/);
  assert.throws(() => run(s => { bat(s, 4)['Número'] = 3; }), /mismo número/); assert.throws(() => run(s => { bat(s, 4)['Entrega hasta'].start = '2026-12-20'; }), /antes/); assert.throws(() => run(s => { s.clanes.pop(); }), /Antares/);
});
test('Notion: solo salen invitaciones de WhatsApp', () => {
  const r = run(s => { s.clanes[0].WhatsApp = 'https://chat.whatsapp.com/AbC123'; s.clanes[1].WhatsApp = 'https://ejemplo.test/x'; });
  assert.equal(r.data.clans.find(c => c.id === 'sirius').url, 'https://chat.whatsapp.com/AbC123'); assert.equal(r.data.clans.find(c => c.id === 'arturo').url, null); assert.equal(r.warn.length, 1);
});
test('Notion: estrenar temporada empieza de cero', () => {
  const { data } = run(s => { s.temporadas[1]['Mostrar en web'] = false; s.temporadas[0]['Mostrar en web'] = true; Object.assign(bat(s, 1, 1), { Batalla: 'Lectura', Tema: 'lectura', 'Publicar batalla': true }); });
  assert.equal(data.season.season, 13); assert.equal(data.battles.length, 1); assert.equal(data.season.rounds.length, 4); assert.equal(headline(standings(data.season), 4), 'Los cuatro empiezan de cero');
});
test('Notion: lee el formato de su API', () => assert.deepEqual(simplify({ id: 'x', properties: { A: { type: 'title', title: [{ plain_text: 'Deep ' }, { plain_text: 'work' }] }, B: { type: 'rich_text', rich_text: [] }, C: { type: 'date', date: { start: '2027-02-10T09:00:00.000+01:00', end: null } }, D: { type: 'relation', relation: [{ id: 'y' }] }, E: { type: 'checkbox', checkbox: true }, F: { type: 'number', number: 0 }, G: { type: 'select', select: null }, H: { type: 'url', url: null } } }), { key: 'x', A: 'Deep work', B: null, C: { start: '2027-02-10', end: null }, D: ['y'], E: true, F: 0, G: null, H: null }));
test('Notion: las temporadas de quien lidera salen de su ficha, sin su nombre', () => {
  const r = run(s => { s.heroes = [{ key: 'a', 'Nombre Skool': 'REAL', Clan: 'Vega', 'Líder de clan': true, 'Temporadas de líder': ['T12', 'T9'] }]; }); const vega = r.data.clans.find(c => c.id === 'vega');
  assert.deepEqual(vega.led, [9, 12]); assert.equal(r.data.clans[0].led, undefined); assert.ok(!/REAL/.test(JSON.stringify(r)));
});
test('Notion: en la clasificación interna solo sale quien lo acepta, con su alias', () => {
  const add = (s, extra = []) => {
    const m = bat(s, 3).key, p = bat(s, 4).key; const h = (key, x) => ({ key, 'Nombre Skool': 'REAL ' + key, Clan: 'Vega', Alias: 'Nova', 'Mostrar en web': true, ...x }), r = (hero, b, n, ok = true) => ({ 'Héroe': [hero], Batalla: [b], Resultado: n, 'Prueba válida': ok });
    s.heroes = [h('a'), h('b', { Alias: 'Oculto', 'Mostrar en web': false }), h('c', { Alias: null })]; s.registros = [r('a', m, 30), r('b', m, 60), r('a', p, 9000), r('c', m, 10), ...extra.map(e => r(...e))];
  };
  let r = run(s => add(s)); assert.deepEqual(r.data.heroes, [{ alias: 'Nova', clan: 'Vega', results: [null, null, 30, null], points: [null, null, 50, null] }]); assert.ok(!/REAL|Oculto/.test(JSON.stringify(r))); assert.equal(r.warn.length, 1);
  r = run(s => add(s, [['a', bat(s, 3).key, 40]])); assert.deepEqual(r.data.heroes, []); assert.match(r.warn.at(-1), /dos pruebas/); assert.ok(!/REAL|Nova/.test(r.warn.join()));
  r = run(s => add(s, [['a', bat(s, 1).key, 5, false]])); assert.equal(r.data.heroes[0].results[0], null);
  assert.equal(rankPeople(r.data.heroes, -1, 4)[0].score, 50);
  assert.equal(rankPeople([{ alias: 'Nova', results: [1], lider: true }], -1, 1)[0].lider, true);
});
