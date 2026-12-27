import test from 'node:test'; import assert from 'node:assert/strict';
globalThis.matchMedia ??= () => ({ matches: false }); globalThis.IntersectionObserver ??= class { observe() {} };
const { draw, END } = await import('../js/intro.js');
test('Intro: dibuja todos los fotogramas de todos los clanes, con imágenes y sin ellas', () => {
  const bad = []; const num = (n, a) => { for (const x of a) if (typeof x === 'number' && !Number.isFinite(x)) bad.push(n); };
  const g = new Proxy({}, { get: (o, k) => o[k] ?? ((...a) => { num(k, a); if (k === 'createRadialGradient') return { addColorStop: (p, c) => { if (/NaN|undefined/.test(c)) bad.push(c); } }; }), set: (o, k, v) => { num(k, [v]); if (/NaN|undefined/.test(String(v))) bad.push(k); o[k] = v; return true; } });
  const im = { naturalWidth: 2400 };
  for (const clan of ['sirius', 'antares', 'arturo', 'vega', 'heroes']) for (const [w, h] of [[1700, 900], [375, 812]]) for (let t = 0; t <= END; t += .05) { draw(g, w, h, t, clan, Array(19).fill(im), clan === 'heroes' ? null : im); draw(g, w, h, t, clan, [], null); }
  assert.deepEqual([...new Set(bad)], []);
});
