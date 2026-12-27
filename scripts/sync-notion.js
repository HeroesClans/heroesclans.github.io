// Trae a data/ todo lo que se edita en la página «NUEVA WEB» de Notion. Solo lee. Necesita NOTION_API_KEY.
// Con --ver enseña qué cambiaría, sin guardar nada.
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const DATA = path.join(import.meta.dirname, '..', 'data');
export const SOURCES = {
  temporadas: '443a8b71-bcb6-81ea-9786-000ba774f9b5', batallas: '443a8b71-bcb6-8177-b756-000b7a6eaaf0', resultados: '443a8b71-bcb6-8124-a875-000bba9d4bd5',
  clanes: '443a8b71-bcb6-810e-b32d-000b77b528e6', calendario: '443a8b71-bcb6-81cd-8faa-000b625c5c9c',
  heroes: '443a8b71-bcb6-8124-b94d-000b9fa45cc7', registros: '443a8b71-bcb6-81a2-9f27-000bac9d1196'
};
const TEMAS = ['gratitud', 'deep-work', 'meditacion', 'pasos', 'lectura', 'journaling', 'agradecimientos'];

// Deja cada propiedad de Notion en un valor simple. Lo vacío es null.
export function plain(p) {
  if (!p) return null;
  if (p.type === 'title' || p.type === 'rich_text') return p[p.type].map(t => t.plain_text).join('').trim() || null;
  if (p.type === 'select') return p.select?.name ?? null;
  if (p.type === 'date') return p.date ? { start: p.date.start.slice(0, 10), end: p.date.end?.slice(0, 10) ?? null } : null;
  if (p.type === 'relation') return p.relation.map(r => r.id);
  if (p.type === 'checkbox') return p.checkbox;
  if (p.type === 'multi_select') return p.multi_select.map(o => o.name);
  return p[p.type] ?? null;
}
export const simplify = page => ({ key: page.id, ...Object.fromEntries(Object.entries(page.properties).map(([k, p]) => [k, plain(p)])) });
const full = o => Object.fromEntries(Object.entries(o).filter(e => e[1] != null));

// `src` son las filas de cada base y `old` lo que la web tiene ahora. Lo dudoso avisa y no sale; lo imposible para todo.
export function build(src, old) {
  const warn = [], shown = src.temporadas.filter(t => t['Mostrar en web']), open = src.temporadas.filter(t => t['Recibe pruebas']);
  if (shown.length !== 1) throw Error(`En Temporadas tiene que haber una sola con «Mostrar en web». Ahora hay ${shown.length}.`);
  if (open.length > 1) throw Error('En Temporadas solo puede haber una con «Recibe pruebas».');
  const T = shown[0]; if (!T['Número'] || !T.Temporada) throw Error('A la temporada de la web le falta el nombre o el número.');
  const season = t => src.batallas.filter(b => b.Temporada?.includes(t.key)).sort((a, b) => a['Número'] - b['Número']);
  const id = (t, b) => b['ID web'] || `t${t['Número']}-b${b['Número']}`, when = b => ({ inicio: b.Fechas?.start ?? null, fin: b.Fechas ? b.Fechas.end || b.Fechas.start : null, entrega: b['Entrega hasta']?.start ?? null });
  const check = (t, list) => {
    if (list.some(b => !Number.isInteger(b['Número']))) throw Error(`Hay una batalla sin número en «${t.Temporada}».`);
    const ids = list.map(b => id(t, b)); if (ids.some(x => !/^[a-z0-9-]+$/.test(x))) throw Error('«ID web» solo admite minúsculas, números y guiones.');
    if (new Set(ids).size < ids.length || new Set(list.map(b => b['Número'])).size < list.length) throw Error(`Hay dos batallas con el mismo número o «ID web» en «${t.Temporada}».`);
    for (const b of list) if (b['Publicar batalla']) {
      if (!b.Batalla || !TEMAS.includes(b.Tema)) throw Error(`A «${b.Batalla || 'Batalla ' + b['Número']}» le falta el nombre o el tema.`);
      const w = when(b); if (w.entrega && w.fin && w.entrega < w.fin) throw Error(`En «${b.Batalla}», la entrega termina antes que la batalla.`);
    }
    return list;
  };
  const list = check(T, season(T)), pub = list.filter(b => b['Publicar batalla']);
  if (!pub.length) throw Error(`«${T.Temporada}» no tiene ninguna batalla publicada.`);
  const battles = pub.map(b => { const w = when(b); return { id: id(T, b), batalla: b.Batalla, temporada: T['Número'], orden: b['Número'], fondo: b.Tema, descripcion: b['Descripción'], metrica: b['Métrica'], prueba: b.Prueba, limite: b['Límite'], ...full({ regla: b.Regla, duracion: b['Duración'] }), inicio: w.inicio, fin: w.fin, ...full({ entrega: w.entrega }) }; });

  // Una batalla solo puntúa si se marca y están los cuatro clanes, una vez cada uno.
  const clans = old.season.clans, points = old.season.points, total = points.reduce((a, b) => a + b, 0);
  const rounds = list.map(b => {
    const r = { id: id(T, b), scores: null }; if (!b['Publicar resultados']) return r;
    const name = b.Batalla || r.id, rows = src.resultados.filter(x => x.Batalla?.includes(b.key)), by = clans.map(c => rows.filter(x => x.Clan === c)), col = k => by.map(x => x[0]?.[k] ?? null), all = v => v.every(Number.isFinite);
    if (!b['Publicar batalla']) { warn.push(`${name}: no salen los resultados porque la batalla no está publicada.`); return r; }
    if (by.some(x => x.length !== 1) || !all(col('Puntos'))) { warn.push(`${name}: no salen los resultados. Hace falta una fila con puntos por clan.`); return r; }
    r.scores = col('Puntos'); const sum = r.scores.reduce((a, x) => a + x, 0); if (sum !== total) warn.push(`${name}: los puntos suman ${sum} y lo normal es ${total}. Revísalo.`);
    if (all(col('Participantes'))) r.participants = col('Participantes');
    if (all(col('Media'))) Object.assign(r, { averages: col('Media') }, full({ unit: b['Unidad de la media'] })); else if (col('Media').some(x => x != null)) warn.push(`${name}: falta la media de algún clan, así que no sale ninguna.`);
    const post = b['Post de resultados']; if (post && !/^https:\/\/www\.skool\.com\//.test(post)) warn.push(`${name}: el post de resultados no es de Skool y no se enlaza.`);
    return { ...r, ...full({ note: b['Nota del resultado'], source: /^https:\/\/www\.skool\.com\//.test(post || '') ? post : null }) };
  });

  const people = old.clans.map(c => {
    const rows = src.clanes.filter(x => x.Clan === c.name); if (rows.length !== 1) throw Error(`En Clanes tiene que haber una fila de ${c.name}. Ahora hay ${rows.length}.`);
    const url = rows[0].WhatsApp, ok = /^https:\/\/chat\.whatsapp\.com\/[\w-]+\/?(\?.*)?$/.test(url || ''); if (url && !ok) warn.push(`${c.name}: la invitación no es de WhatsApp y no se publica.`);
    // Las temporadas de quien lidera salen de su ficha en «Héroes»
    const heads = (src.heroes ?? []).filter(h => h['Líder de clan'] && h.Clan === c.name); if (heads.length > 1) warn.push(`${c.name}: hay ${heads.length} personas marcadas como líder y no salen sus temporadas.`);
    const led = heads.length === 1 ? (heads[0]['Temporadas de líder'] ?? []).map(t => +/\d+/.exec(t)?.[0]).filter(Boolean).sort((a, b) => a - b) : [], { led: _, ...rest } = c;
    return { ...rest, ...(led.length && { led }), leader: rows[0]['Líder']?.split(/\s+/)[0] ?? null, /* en la web, solo el nombre de pila */ url: ok ? url : null, members: rows[0].Miembros };
  });
  const calendar = src.calendario.filter(e => e.Publicar && (e.Evento && e.Fechas || void warn.push(`Calendario: «${e.Evento || 'sin nombre'}» no sale porque le falta el nombre o la fecha.`)))
    .map(e => { const b = pub.find(b => e.Batalla?.includes(b.key)); return { title: e.Evento, start: e.Fechas.start, ...full({ end: e.Fechas.end, battle: b && id(T, b) }) }; }).sort((a, b) => a.start.localeCompare(b.start));

  // Clasificación interna: solo quien tiene «Mostrar en web», con su alias, y solo batallas con los resultados publicados.
  // Los avisos no llevan nombres, porque en un repositorio público los puede leer cualquiera.
  const shows = pub.filter(b => b['Publicar resultados']), valid = (src.registros ?? []).filter(r => r['Prueba válida'] && r.Resultado > 0 && r['Héroe']?.length === 1 && r.Batalla?.length === 1);
  const best = b => Math.max(...valid.filter(r => r.Batalla[0] === b.key).map(r => r.Resultado)); let twice = 0, nameless = 0;
  const heroes = (src.heroes ?? []).filter(h => h['Mostrar en web']).flatMap(h => {
    if (!h.Alias || !clans.includes(h.Clan)) { nameless++; return []; }
    const results = pub.map(b => { const mine = valid.filter(r => r['Héroe'][0] === h.key && r.Batalla[0] === b.key); if (mine.length > 1) twice++; return shows.includes(b) && mine.length === 1 ? mine[0].Resultado : null; });
    return results.some(x => x !== null) ? [{ alias: h.Alias, clan: h.Clan, results, points: results.map((x, i) => x === null ? null : Math.round(x / best(pub[i]) * 10000) / 100) }] : [];
  }).sort((a, b) => a.alias.localeCompare(b.alias, 'es'));
  if (nameless) warn.push(`Héroes: ${nameless} con «Mostrar en web» no salen porque les falta el alias o el clan.`);
  if (twice) warn.push(`Registros: hay ${twice} casos con dos pruebas válidas de la misma persona y batalla. No cuentan hasta que quede una.`);

  // En Pruebas, una batalla sin publicar solo enseña su número.
  const config = structuredClone(old.config), O = open[0], form = (O || T)['Formulario de clan'];
  if (form && !/^https:\/\//.test(form)) warn.push('El formulario de clan tiene que empezar por https:// y no se enlaza.');
  config.clanForm = /^https:\/\//.test(form || '') ? form : null;
  if (O) Object.assign(config.proofs, { season: O['Nombre en Pruebas'] || `Temporada ${O['Número']}`, battles: check(O, season(O)).map(b => { const ok = b['Publicar batalla']; return { id: id(O, b), name: ok ? b.Batalla : 'Batalla ' + b['Número'], fondo: ok ? b.Tema : null, ...(ok ? when(b) : { inicio: null, fin: null, entrega: null }) }; }) });
  else config.proofs.battles = [];
  return { data: { season: { season: T['Número'], name: T.Temporada, chapter: T['Capítulo'] ?? 0, provisional: !!T['Clasificación provisional'], clans, points, rounds }, battles, clans: people, calendar, heroes, config }, warn };
}

async function rows(id, token) {
  const all = []; let cursor;
  do {
    let r; for (let i = 0; i < 4; i++) {
      r = await fetch(`https://api.notion.com/v1/data_sources/${id}/query`, { method: 'POST', signal: AbortSignal.timeout(30000), headers: { Authorization: 'Bearer ' + token, 'Notion-Version': '2025-09-03', 'Content-Type': 'application/json' }, body: JSON.stringify(cursor ? { start_cursor: cursor } : {}) });
      if (r.status !== 429 && r.status < 500) break; await new Promise(f => setTimeout(f, (+r.headers.get('retry-after') || 2 ** i) * 1000));
    }
    if (r.status === 401) throw Error('Notion no reconoce la clave NOTION_API_KEY.');
    if (r.status === 404) throw Error('Notion no deja leer las bases. Da acceso a la conexión desde la página NUEVA WEB.');
    if (!r.ok) throw Error('Notion respondió ' + r.status); const d = await r.json(); all.push(...d.results); cursor = d.has_more ? d.next_cursor : null;
  } while (cursor); return all.filter(p => !p.in_trash && !p.archived).map(simplify);
}
async function main() {
  const env = path.join(DATA, '..', '.env'); if (fs.existsSync(env)) process.loadEnvFile(env);
  const token = process.env.NOTION_API_KEY; if (!token) throw Error('Falta NOTION_API_KEY en el entorno o en .env.');
  const names = Object.keys(SOURCES), got = await Promise.all(names.map(n => rows(SOURCES[n], token)));
  const read = n => JSON.parse(fs.readFileSync(path.join(DATA, n + '.json'))), old = Object.fromEntries(['season', 'battles', 'clans', 'calendar', 'heroes', 'config'].map(n => [n, read(n)]));
  const { data, warn } = build(Object.fromEntries(names.map((n, i) => [n, got[i]])), old), changed = Object.keys(data).filter(n => JSON.stringify(data[n]) !== JSON.stringify(old[n]));
  for (const w of warn) console.log((process.env.GITHUB_ACTIONS ? '::warning::' : 'Aviso: ') + w);
  if (!process.argv.includes('--ver')) for (const n of changed) fs.writeFileSync(path.join(DATA, n + '.json'), JSON.stringify(data[n], null, 2) + '\n');
  console.log(changed.length ? 'Cambia: ' + changed.join(', ') + '.' : 'No hay cambios.');
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) main().catch(e => { console.error((process.env.GITHUB_ACTIONS ? '::error::' : '') + e.message); process.exitCode = 1; });
