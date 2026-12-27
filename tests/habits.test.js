import test from 'node:test'; import assert from 'node:assert/strict'; import * as H from '../js/habits.js';
const all = [0, 1, 2, 3, 4, 5, 6], MON = '2027-01-04'; // lunes
const make = (days = all, n = 1, on = MON) => { let s = H.create({ id: 'u', name: 'Nova', clan: 'vega', tz: 'Europe/Madrid', season: 13 }); for (let i = 0; i < n; i++) s = H.reduce(s, { t: 'habit', id: 'h' + i, name: i ? 'Hábito ' + i : 'Leer', days, on }); return s; };
const mark = (s, date, id = 'h0', done = true, on = date) => H.reduce(s, { t: 'mark', id, date, done, on });

test('recorrido completo: crear, marcar, recargar, XP e insignia', () => {
  let s = mark(make(), MON); s = JSON.parse(JSON.stringify(s)); // recarga
  assert.equal(H.totalXp(s, MON), 5 + 10 + 10); assert.equal(H.badges(s, MON)[0].times, 1); assert.equal(H.streak(s, MON), 1);
});
test('doble clic, desmarcar y volver a marcar no duplican XP', () => {
  let s = mark(mark(make(), MON), MON); assert.equal(H.totalXp(s, MON), 25); s = mark(s, MON, 'h0', false); assert.equal(H.totalXp(s, MON), 0); s = mark(s, MON); assert.equal(H.totalXp(s, MON), 25);
  const k = H.ledger(s, MON).map(r => r.key); assert.equal(new Set(k).size, k.length);
});
test('dos dispositivos: las operaciones se suman en cualquier orden', () => {
  const b = make(all, 2), x = mark(mark(b, MON, 'h0'), MON, 'h1'), y = mark(mark(b, MON, 'h1'), MON, 'h0'); assert.equal(H.totalXp(x, MON), H.totalXp(y, MON)); assert.equal(H.complete(y, MON), true);
});
test('solo se marca hoy o ayer', () => { const s = make(); assert.equal(mark(s, MON, 'h0', true, '2027-01-05').done[MON].length, 1); assert.deepEqual(mark(s, MON, 'h0', true, '2027-01-06').done, {}); assert.deepEqual(mark(s, '2027-01-05', 'h0', true, MON).done, {}); });
test('los descansos respetan la racha y faltar la corta sin restar XP', () => {
  let s = make([0, 2, 4]); for (const d of ['2027-01-04', '2027-01-06', '2027-01-08']) s = mark(s, d); assert.equal(H.streak(s, '2027-01-10'), 3); assert.equal(H.ledger(s, '2027-01-10').filter(r => r.key.startsWith('semana')).length, 1);
  const xp = H.totalXp(s, '2027-01-10'); assert.equal(H.streak(s, '2027-01-11'), 3); assert.equal(H.streak(s, '2027-01-12'), 0); assert.equal(H.totalXp(s, '2027-01-12'), xp);
});
test('cambiar los días no reescribe el historial ni completa hoy', () => {
  let s = mark(make(), MON), t = '2027-01-05'; s = H.reduce(s, { t: 'plan', id: 'h0', days: [], on: t }); assert.equal(H.planned(s, t).length, 1); assert.equal(H.planned(s, '2027-01-06').length, 0); assert.equal(H.complete(s, MON), true);
  s = H.reduce(s, { t: 'archive', id: 'h0', on: t }); assert.equal(H.totalXp(s, '2027-02-01'), 25);
});
test('tope diario de XP por hábitos', () => { let s = make(all, 9); for (let i = 0; i < 9; i++) s = mark(s, MON, 'h' + i); assert.equal(H.totalXp(s, MON), 6 * 5 + 10 + 10); });
test('batallas: sin duplicados, correcciones, cambio de clan y temporada', () => {
  let s = make(); for (const b of ['a', 'a', 'b', 'c', 'd']) s = H.reduce(s, { t: 'battle', season: 13, battle: b, on: MON }); assert.equal(H.totalXp(s, MON), 4 * 30 + 50);
  s = H.reduce(H.reduce(s, { t: 'clan', clan: 'sirius' }), { t: 'season', season: 14 }); assert.equal(H.totalXp(s, MON), 170); assert.equal(H.seasonBattles(s).length, 0); assert.equal(s.battles['t13:a'].clan, 'vega');
  s = H.reduce(s, { t: 'battle', season: 13, battle: 'd', valid: false }); assert.equal(H.totalXp(s, MON), 90);
});
test('curva de niveles', () => { assert.deepEqual([0, 99, 100, 250, 700, 2700].map(x => H.level(x).n), [1, 1, 2, 3, 5, 10]); });
test('fragmentos: hacen falta clan ganador y dos batallas', () => { assert.equal(H.eligible(2, 1, 0).ok, true); assert.equal(H.eligible(1, 1, 0).ok, false); assert.equal(H.eligible(4, 2, 0).ok, false); assert.equal(H.eligible(2, 1, 1).ok, false); });
test('cambio de hora: los días no se saltan', () => { assert.equal(H.addDays('2027-03-27', 1), '2027-03-28'); assert.equal(H.addDays('2027-03-28', 1), '2027-03-29'); assert.equal(H.addDays('2027-10-31', 1), '2027-11-01'); });
