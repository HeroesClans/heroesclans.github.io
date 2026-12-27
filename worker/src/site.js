// Lo que el servidor necesita saber de las batallas: las que enseña la web y qué fila de Notion es cada una.
import { post } from './notion.js';
const BATALLAS = '443a8b71-bcb6-8177-b756-000b7a6eaaf0', KEEP = 5 * 6e4;
// Todas las filas de una consulta. El tope evita pasar del límite de llamadas del plan gratuito.
export async function rows(source, env, filter, max = 12) {
  const out = []; let start_cursor;
  for (let i = 0; i < max; i++) { const r = await post(`/data_sources/${source}/query`, env, { page_size: 100, ...(filter && { filter }), ...(start_cursor && { start_cursor }) }); out.push(...r.results); if (!r.has_more) return out; start_cursor = r.next_cursor; }
  throw Error('Demasiadas filas en Notion');
}
let memo = null;
export async function season(env) {
  if (memo?.env === env && Date.now() - memo.at < KEEP) return memo.data;
  const file = async n => { const r = await fetch(new URL(n + '.json', env.CONFIG_URL), { cf: { cacheTtl: 60 } }); if (!r.ok) throw Error(n + ' ' + r.status); return r.json(); };
  const [S, B, pages] = await Promise.all([file('season'), file('battles'), rows(BATALLAS, env)]);
  const page = id => pages.find(p => p.properties['ID web']?.rich_text?.map(t => t.plain_text).join('').trim() === id)?.id ?? null;
  // «published»: sus resultados ya son públicos. Hasta entonces no se enseña ninguna cifra individual.
  const battles = B.sort((a, b) => a.orden - b.orden).map(b => ({ id: b.id, page: page(b.id), published: !!S.rounds.find(r => r.id === b.id)?.scores }));
  memo = { env, at: Date.now(), data: { number: S.season, battles } }; return memo.data;
}
