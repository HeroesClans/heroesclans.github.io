import test from 'node:test'; import assert from 'node:assert/strict';
import { calcular } from '../scripts/resultados.mjs';
const base = { clanes: ['Sirius', 'Antares', 'Arturo', 'Vega'], puntos: [20, 18, 16, 14], limite: 30, entregaHasta: '2026-12-14' };
let i = 0; const envios = o => Object.entries(o).flatMap(([clan, v]) => v.map(resultado => ({ nombre: 'P' + i++, clan, resultado, hora: '2026-12-12T10:00:00Z', archivos: 1 })));
const puntos = r => Object.fromEntries(r.resumen[0][0].tabla.map(f => [f.clan, [f.puntos, f.media, f.participantes]]));
const b3 = { Sirius: [50, 40, 30], Antares: [30, 45, 30, 45, 35, 30], Arturo: [10, 5, 15, 30, 45], Vega: [15, 45] };
test('Meditación da los mismos puntos que los oficiales, con el desempate por participantes', () => {
  const r = calcular({ ...base, envios: envios(b3) }); assert.equal(r.firme, true);
  assert.deepEqual(puntos(r), { Antares: [20, 30, 6], Sirius: [18, 30, 3], Vega: [16, 22.5, 2], Arturo: [14, 18, 5] }); assert.deepEqual(r.pocos, [['Vega', 2]]);
});
test('un empate con los mismos participantes no reparte puntos', () => {
  const r = calcular({ ...base, envios: envios({ Sirius: [30], Antares: [30], Arturo: [20], Vega: [10] }) });
  assert.equal(r.firme, false); assert.deepEqual(r.resumen[0][0].tabla.map(f => f.puntos), [null, null, 16, 14]);
});
test('una cifra en otra unidad no se corrige sola: se enseñan las lecturas y decide Ale', () => {
  const e = envios({ Sirius: [12000, 12000], Antares: [11000], Arturo: [13000], Vega: [14000] }); e.push({ nombre: 'Rara', clan: 'Vega', resultado: 14, hora: '2026-12-12T10:00:00Z', archivos: 1 });
  const d = { ...base, limite: 15000, envios: e, lecturas: { Rara: [14000] } }, r = calcular(d); assert.deepEqual(r.pendientes, ['Rara']); assert.equal(r.firme, false);
  const s = calcular({ ...d, decisiones: { Rara: 14000 } }); assert.equal(s.firme, true); assert.deepEqual(puntos(s).Vega, [20, 14000, 2]); assert.deepEqual(puntos(calcular({ ...d, decisiones: { Rara: null } })).Vega, [20, 14000, 1]);
  assert.throws(() => calcular({ ...d, decisiones: { Nadie: 1 } }), /No hay ningún envío/);
});
test('avisa de duplicados, tardíos, sin prueba y de pocos participantes', () => {
  const e = envios(b3); e[1] = { ...e[1], nombre: ' p' + (e[0].nombre.slice(1)) + ' ', hora: '2026-12-15T10:00:00Z', archivos: 0 };
  const r = calcular({ ...base, envios: e, pideArchivo: true, apuntados: 40 }), t = r.avisos.map(a => a.tipo);
  for (const x of ['duplicado', 'plazo', 'prueba', 'límite']) assert.ok(t.includes(x), x); assert.equal(r.menosDeLaMitad, true);
  const m = calcular({ ...base, entregaHasta: '2026-12-25', envios: [{ nombre: 'X', clan: 'Vega', resultado: 5, hora: '2026-12-25T22:59:00Z' }, { nombre: 'Y', clan: 'Vega', resultado: 5, hora: '2026-12-25T23:01:00Z' }] });
  assert.deepEqual(m.avisos.filter(a => a.tipo === 'plazo').map(a => a.nombre), ['Y']);
});
