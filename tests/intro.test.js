import test from 'node:test'; import assert from 'node:assert/strict';
globalThis.matchMedia ??= () => ({ matches: false }); globalThis.IntersectionObserver ??= class { observe() {} };
const { draw, END } = await import('../js/intro.js'), { shards, field } = await import('../js/crystal.js');
test('Cristal: los fragmentos encajan y el relieve distingue dentro y fuera', () => {
  const v = shards(); assert.equal(v.length % 16, 0); assert.ok(v.length / 192 > 100); assert.ok(v.every(Number.isFinite)); let r = 0; for (let i = 0; i < v.length; i += 16) r = Math.max(r, Math.hypot(v[i], v[i + 1])); assert.ok(Math.abs(r - 1) < 1e-5);
  const n = 48, a = new Uint8Array(n * n); for (let y = 12; y < 36; y++) for (let x = 12; x < 36; x++) a[y * n + x] = 1; const f = field(a, n); assert.ok(f[24 * n + 24] < -.3 && f[0] > .3);
});
test('Intro: dibuja todos los fotogramas de todos los clanes, con imágenes y sin ellas', () => {
  const bad = []; const num = (n, a) => { for (const x of a) if (typeof x === 'number' && !Number.isFinite(x)) bad.push(n); };
  const g = new Proxy({}, { get: (o, k) => o[k] ?? ((...a) => { num(k, a); if (k === 'createRadialGradient') return { addColorStop: (p, c) => { if (/NaN|undefined/.test(c)) bad.push(c); } }; }), set: (o, k, v) => { num(k, [v]); if (/NaN|undefined/.test(String(v))) bad.push(k); o[k] = v; return true; } });
  const im = { naturalWidth: 2400 }, gem = { draw: (size, zoom, a, b) => { num('gema', [size, zoom, ...Object.values(a), ...Object.values(b || {})]); return im; } };
  for (const clan of ['sirius', 'antares', 'arturo', 'vega', 'heroes']) for (const [w, h] of [[1700, 900], [375, 812]]) for (let t = 0; t <= END; t += .05) { draw(g, w, h, t, clan, null, { shards: Array(19).fill(im), sheet: clan === 'heroes' ? null : im }); draw(g, w, h, t, clan, null, { shards: [], sheet: null }); draw(g, w, h, t, clan, gem); } draw(g, 800, 600, -1, 'vega');
  assert.deepEqual([...new Set(bad)], []);
});
