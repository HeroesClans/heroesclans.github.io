import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as H from '../js/habits.js'; import * as C from '../js/core.js'; 
const read = n => JSON.parse(fs.readFileSync(new URL(`./fixtures/${n}.json`, import.meta.url))), season = read('season'), battles = read('battles');

test('clasificación con los datos oficiales y empate en el tercer puesto', () => {
  const t = C.standings(season); assert.deepEqual(t.map(r => [r.name, r.points, r.place]), [['Sirius', 58, 1], ['Antares', 56, 2], ['Arturo', 45, 3], ['Vega', 45, 3]]);
  assert.equal(C.headline(t, 1), 'Sirius lidera por 2 puntos');
});
test('titular con empate', () => assert.equal(C.headline([{ name: 'A', points: 5, place: 1 }, { name: 'B', points: 5, place: 1 }], 0), 'A y B acaban empatados'));
test('el estado sale de las fechas', () => {
  const p = battles.find(b => b.id === 'pasos'), at = d => C.phase(p, { scores: null }, d);
  assert.deepEqual(['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-25', '2026-12-26'].map(at), ['Próxima', 'En curso', 'En curso', 'Entrega abierta', 'Resultados en revisión']);
  assert.equal(C.phase(p, { scores: [1, 2, 3, 4] }, '2026-12-21'), 'Finalizada');
});
test('fechas en español', () => { assert.equal(C.dateRange('2026-11-30', '2026-12-02'), 'Del 30 de noviembre al 2 de diciembre'); assert.equal(C.dateRange('2026-12-21', '2026-12-22'), 'Del 21 al 22 de diciembre'); assert.equal(C.dateRange('2026-12-27'), '27 de diciembre'); });
test('cifras escritas a la española', () => assert.deepEqual(['15.000', '15000', '12,5', '1.234,5', '15', 'mil', '', '-3'].map(C.parseResult), [15000, 15000, 12.5, 1234.5, 15, null, null, null]));
test('validación de pruebas', () => {
  const ok = { batalla: 'c1t1-b1', nombre: 'Nova', clan: 'Vega', resultado: '30', diversion: '8', experiencia: '9', confirmo: true }, img = { type: 'image/png', size: 10 };
  assert.deepEqual(C.validateProof(ok, [img]), {}); assert.equal(Object.keys(C.validateProof({}, [])).length, 8);
  assert.ok(C.validateProof(ok, [{ type: 'application/pdf', size: 1 }]).captura); assert.ok(C.validateProof({ ...ok, diversion: '0' }, [img]).diversion);
});
test('ranking individual provisional', () => assert.deepEqual(C.rankPeople([{ alias: 'A', results: [10, null] }, { alias: 'B', results: [5, 10] }], -1, 2).map(r => [r.alias, r.score]), [['B', 150], ['A', 100]]));
test('todo recurso citado existe', () => { for (const b of JSON.parse(fs.readFileSync(new URL('../data/battles.json', import.meta.url)))) for (const p of ['b', 's']) assert.ok(fs.existsSync(new URL(`../assets/battles/${p}-${b.fondo}.webp`, import.meta.url))); assert.equal(fs.readdirSync(new URL('../assets/frames', import.meta.url)).length, 72); });

test('la batalla abierta sale de las fechas', () => {
  const L = [{ id: 'a', inicio: null }, { id: 'b', inicio: '2027-02-10', fin: '2027-02-12', entrega: '2027-02-14' }, { id: 'c', inicio: '2027-02-20', fin: '2027-02-21' }];
  assert.deepEqual(['2027-02-09', '2027-02-10', '2027-02-14', '2027-02-15', '2027-02-21', '2027-02-22'].map(d => C.openBattle(L, d)?.id), [undefined, 'b', 'b', undefined, 'c', undefined]); assert.equal(C.nextBattle(L, '2027-02-15').id, 'c'); assert.equal(C.nextBattle(L, '2027-03-01'), null);
  assert.equal(C.dayIn('America/Bogota', new Date('2027-01-02T03:00:00Z')), '2027-01-01'); assert.equal(C.dayIn('Europe/Madrid', new Date('2027-01-01T23:30:00Z')), '2027-01-02');
});
test('los datos publicados: los campeones del historial son los primeros de la clasificación', () => {
  const read = n => JSON.parse(fs.readFileSync(new URL(`../data/${n}.json`, import.meta.url))), s = read('season'), h = read('history').find(x => x.n === s.season);
  if (!h || s.rounds.some(r => !r.scores)) return;
  assert.deepEqual([h.winner ?? []].flat().sort(), C.standings(s).filter(r => r.place === 1).map(r => r.id).sort());
});
