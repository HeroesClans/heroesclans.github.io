// Cloudflare Worker de la web: acceso de los miembros (access.js) y entrega de pruebas.
// Una prueba crea la fila en la base de Notion de esa batalla. Quién la envía sale de la sesión, nunca del formulario.
// La batalla no la elige quien envía: es la que esté abierta hoy según data/config.json de la web.
// Las reglas de validación son las mismas que usa la web.
import { validateProof, parseResult, openBattle } from '../../js/core.js';
import { notion, post } from './notion.js'; import { access, whoIs, Denied } from './access.js';
const BATTLES = {
  'c1t1-b1': '43fa8b71-bcb6-8152-8fc6-000b0029649d', 'c1t1-b2': '43fa8b71-bcb6-8121-8343-000b0c8d3cd9',
  'c1t1-b3': '43fa8b71-bcb6-8189-a808-000b3ddca0a2', 'c1t1-b4': '43fa8b71-bcb6-81bc-afcd-000bbb826217'
};
// Al guardar una prueba se apunta también en Registros, sin validar: la marca «Prueba válida» la pone una persona.
const REGISTROS = '443a8b71-bcb6-81a2-9f27-000bac9d1196';
const PAGES = {
  'c1t1-b1': '443a8b71-bcb6-8142-b73b-db30ad6f7618', 'c1t1-b2': '443a8b71-bcb6-81dd-a25e-d4713d0c7f27',
  'c1t1-b3': '443a8b71-bcb6-81a6-ac16-dd862c133709', 'c1t1-b4': '443a8b71-bcb6-81e0-b2ce-eb694f9e3e28'
};
const text = (v, max) => String(v ?? '').trim().slice(0, max);
const rich = v => ({ rich_text: v ? [{ text: { content: v } }] : [] });

const register = (v, person, env) => post('/pages', env, { parent: { type: 'data_source_id', data_source_id: REGISTROS }, properties: { Registro: { title: [{ text: { content: `${v.batalla} · ${person.name}` } }] }, 'Héroe': { relation: [{ id: person.page }] }, Batalla: { relation: [{ id: PAGES[v.batalla] }] }, Resultado: { number: parseResult(v.resultado) } } });
async function upload(file, env, i) {
  const name = `captura-${i + 1}.${file.type.split('/')[1]}`, { id } = await post('/file_uploads', env, { mode: 'single_part', filename: name, content_type: file.type });
  const body = new FormData(); body.append('file', file, name); await notion(`/file_uploads/${id}/send`, env, { body });
  return { type: 'file_upload', file_upload: { id }, name };
}
export default {
  async fetch(request, env) {
    const origin = env.ALLOWED_ORIGIN || 'null', headers = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Max-Age': '86400', Vary: 'Origin' };
    const json = (body, status) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers } });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.headers.get('Origin') !== origin) return json({ error: 'Origen no permitido.' }, 403);
    const path = new URL(request.url).pathname, fail = e => { if (e instanceof Denied) return json({ error: e.message, codigo: e.code }, e.status); console.error(e.message); return json({ error: 'Ahora mismo no se puede comprobar tu acceso. Prueba en unos minutos.', codigo: 'servicio' }, 503); };
    if (path !== '/') try { return json(await access(path, request, env), 200); } catch (e) { return fail(e); }
    if (request.method !== 'POST') return json({ error: 'Método no permitido.' }, 405);
    let person; try { person = await whoIs(request, env); } catch (e) { return fail(e); }
    let form; try { form = await request.formData(); } catch { return json({ error: 'Formulario no válido.' }, 400); }
    if (form.get('web')) return json({ ok: true }, 200); // campo trampa: solo lo rellenan los robots
    const v = Object.fromEntries([...form].filter(e => typeof e[1] === 'string')), files = form.getAll('captura').filter(f => typeof f !== 'string' && f.size);
    let active; try { const r = await fetch(env.CONFIG_URL, { cf: { cacheTtl: 60 } }); if (!r.ok) throw Error('config ' + r.status); active = openBattle((await r.json()).proofs.battles); } catch (e) { console.error(e.message); return json({ error: 'No se pudo comprobar la batalla abierta.' }, 503); }
    if (!active || !Object.hasOwn(BATTLES, active.id)) return json({ error: 'Ahora mismo no hay ninguna entrega abierta.' }, 409);
    if (!person.clan) return json({ error: 'Todavía no tienes clan. Pídelo antes de enviar tu prueba.' }, 409);
    Object.assign(v, { batalla: active.id, nombre: person.name, clan: person.clan });
    const errors = validateProof(v, files);
    if (Object.keys(errors).length) return json({ error: Object.values(errors)[0], campos: errors }, 422);
    try {
      const shots = await Promise.all(files.map((f, i) => upload(f, env, i)));
      await post('/pages', env, { parent: { type: 'data_source_id', data_source_id: BATTLES[v.batalla] }, properties: {
        'Nombre Skool': { title: [{ text: { content: text(v.nombre, 80) } }] }, Clan: { select: { name: v.clan } }, 'Resultado del reto': { number: parseResult(v.resultado) },
        'Diversión en esta batalla (1–10)': { number: +v.diversion }, 'Experiencia en HeroesClans (1–10)': { number: +v.experiencia },
        'Agradece a alguien de la comunidad 🙂': rich(text(v.agradece, 1000)), '¿Qué mejorarías de HeroesClans?': rich(text(v.mejoras, 1000)), 'Pruebas de la batalla': { files: shots } } });
      // La prueba ya está guardada: si falla el registro no se pide otro envío, que la duplicaría.
      try { await register(v, person, env); } catch (e) { console.error('Registro: ' + e.message); }
      return json({ ok: true }, 201);
    } catch (e) { console.error(e.message); return json({ error: 'No se pudo guardar.' }, 502); }
  }
};
