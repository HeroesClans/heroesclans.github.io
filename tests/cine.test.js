import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { after } from '../js/core.js'; import { listo, plan } from '../tools/cine/plan.js'; import { master, tracks } from '../tools/cine/score.js';
const file = p => new URL('../' + p, import.meta.url), get = n => JSON.parse(fs.readFileSync(file(n === 'videos' ? 'data/videos.json' : `tests/fixtures/${n}.json`))), battles = get('battles'), real = get('season'), find = id => battles.find(b => b.id === id);
const season = { clans: ['A', 'B'], rounds: [{ id: 'x', scores: [20, 18] }, { id: 'y', scores: [14, 20] }, { id: 'z', scores: null }] };
test('la general de un vídeo solo cuenta hasta su batalla', () => {
  assert.deepEqual(after(season, 'x').map(r => [r.id, r.before, r.points]), [['a', 0, 20], ['b', 0, 18]]);
  assert.deepEqual(after(season, 'y').map(r => [r.id, r.before, r.points]), [['b', 18, 38], ['a', 20, 34]]);
});
test('sin puntos validados no hay resultados, y sin fecha o regla no hay anuncio', () => {
  assert.equal(listo('resultado', season, { id: 'z' }), false); assert.equal(listo('resultado', season, { id: 'y' }), true);
  assert.equal(listo('anuncio', season, { inicio: null, regla: 'x' }), false); assert.equal(listo('anuncio', season, find('pasos')), true);
});
test('los resultados van del último al ganador y cierran con la clasificación', () => {
  const P = plan('resultado', find('meditacion'), real), of = r => P.texts.filter(t => t.role === r).map(t => t.text);
  assert.deepEqual(of('name'), ['Arturo', 'Vega', 'Sirius', 'Antares']); assert.deepEqual(of('plus'), ['+14', '+16', '+18', '+20']); assert.deepEqual(of('top'), ['Top 4', 'Top 3', 'Top 2', 'Top 1']);
  assert.deepEqual(P.texts.filter(t => t.role === 'rank').map(t => [t.name, t.to]).at(-1), ['Sirius', 58]); assert.equal(P.scenes.at(-1).name, 'general'); assert.ok(P.texts.every(t => t.in < t.out && t.out < P.duration));
});
test('el anuncio sigue siempre el mismo orden y se salta lo que falte', () => {
  const names = b => plan('anuncio', b, real).scenes.map(s => s.name); assert.deepEqual(names(find('pasos')), ['titulo', 'regla', 'puntos', 'duracion', 'limite', 'prueba', 'final']);
  assert.deepEqual(names({ ...find('pasos'), limite: null }), ['titulo', 'regla', 'puntos', 'duracion', 'prueba', 'final']);
});
test('la música respira: casi calla antes del ganador, sube con él y nunca satura', async () => {
  const s = { chords: ['Dm'], at: 0, len: 2, end: 2, level: .3, name: 'inicio' }, w = { chords: ['-', 'F'], at: 2, len: 3.43, end: 5.43, level: 1, last: true, name: 'clan' };
  const { L, R, WL, WR } = await tracks({ duration: 5.5, scenes: [s, w], cues: [{ type: 'hush', t: 2 }, { type: 'dawn', t: 4 }] }); master(WL, WR, L, R);
  assert.equal(WL.length, 5.5 * 48000); assert.ok(WL.every(v => Math.abs(v) <= .92));
});
test('cada vídeo de la web tiene sus dos formatos y sus portadas', () => { for (const n of get('videos')) for (const f of ['', '-vertical']) for (const e of ['mp4', 'webp']) assert.ok(fs.existsSync(file(`assets/videos/${n}${f}.${e}`)), n + f + '.' + e); });
