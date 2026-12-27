import test from 'node:test'; import assert from 'node:assert/strict'; import worker from '../worker/src/index.js';
const env = { ALLOWED_ORIGIN: 'https://web.test', NOTION_API_KEY: 'x', CONFIG_URL: 'https://web.test/data/config.json' };
const base = { batalla: 'c1t1-b1', nombre: 'Nova', clan: 'Vega', resultado: '15.000', diversion: '8', experiencia: '9', confirmo: 'on', mejoras: 'Más batallas' };
const send = (extra = {}, shots = 2, origin = env.ALLOWED_ORIGIN) => { const f = new FormData(); for (const [k, v] of Object.entries({ ...base, ...extra })) f.set(k, v); for (let i = 0; i < shots; i++) f.append('captura', new File(['x'], 'a.png', { type: 'image/png' })); return worker.fetch(new Request('https://w.test', { method: 'POST', body: f, headers: { Origin: origin } }), env); };
let open = 'c1t1-b1';
function fake(ok = true) { const calls = [], real = globalThis.fetch; globalThis.fetch = async (u, i) => { if (u === env.CONFIG_URL) return new Response(JSON.stringify({ proofs: { battles: [{ id: 'c1t1-b1' }, { id: 'c1t1-b2' }].map(b => ({ ...b, inicio: b.id === open ? '2020-01-01' : null, fin: '2999-01-01' })) } })); calls.push([u.replace('https://api.notion.com/v1', ''), i]); return new Response(JSON.stringify({ id: 'f' + calls.length }), { status: ok ? 200 : 500 }); }; return { calls, end: () => { globalThis.fetch = real; } }; }

test('Pruebas V2: sube las capturas y crea la fila en la base de la batalla', async () => {
  const n = fake(); const r = await send(); n.end(); assert.equal(r.status, 201); assert.equal(n.calls.length, 5);
  const page = JSON.parse(n.calls.find(c => c[0] === '/pages')[1].body); assert.equal(page.parent.data_source_id, '43fa8b71-bcb6-8152-8fc6-000b0029649d'); assert.equal(page.properties['Resultado del reto'].number, 15000); assert.equal(page.properties['Pruebas de la batalla'].files.length, 2);
});
test('Pruebas V2: rechaza lo que no toca sin llamar a Notion', async () => {
  const n = fake(); const codes = [await send({}, 0), await send({ clan: 'Orion' }), await send({}, 1, 'https://otra.test'), await send({ web: 'spam' })].map(r => r.status); n.end();
  assert.deepEqual(codes, [422, 422, 403, 200]); assert.equal(n.calls.length, 0);
});
test('Pruebas V2: si Notion falla, lo dice', async () => { const n = fake(false), log = console.error; console.error = () => {}; const r = await send(); console.error = log; n.end(); assert.equal(r.status, 502); });

test('Pruebas V2: la batalla la decide el servidor, no el formulario', async () => {
  open = 'c1t1-b2'; let n = fake(); await send({ batalla: 'c1t1-b1' }); n.end(); assert.equal(JSON.parse(n.calls.find(c => c[0] === '/pages')[1].body).parent.data_source_id, '43fa8b71-bcb6-8121-8343-000b0c8d3cd9');
  open = null; n = fake(); const r = await send(); n.end(); open = 'c1t1-b1'; assert.equal(r.status, 409); assert.equal(n.calls.length, 0);
});
