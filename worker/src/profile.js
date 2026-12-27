// Hábitos y progreso de cada persona, y la clasificación interna de su clan.
// La web manda operaciones y el servidor las aplica con las mismas reglas (js/habits.js) sobre lo último guardado,
// así dos dispositivos pueden marcar a la vez. Nombre, alias, clan y batallas nunca se aceptan de la web.
import { dayIn } from '../../js/core.js'; import { create, reduce, addDays } from '../../js/habits.js';
import { HEROES } from './notion.js'; import { rows, season } from './site.js'; import { Denied, member, active, seat, plain } from './access.js';
const CLANES = '443a8b71-bcb6-810e-b32d-000b77b528e6', INVITE = /^https:\/\/chat\.whatsapp\.com\/[\w-]+\/?(\?.*)?$/;
export const REGISTROS = '443a8b71-bcb6-81a2-9f27-000bac9d1196';
const FRESH = 15 * 6e4, MAX_HABITS = 100, BADGES = ['primer-habito', 'semana-plan', 'lectura-20', 'temporada-completa'];
const isDay = d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;
const isTz = z => { try { return typeof z === 'string' && z.length < 60 && !!Intl.DateTimeFormat('es', { timeZone: z }); } catch { return false; } };

// Solo pasan las operaciones conocidas y con la forma correcta. Sin conexión se puede guardar hasta una semana.
export function clean(op, s) {
  if (!op || typeof op !== 'object') return null;
  const { t, id, on } = op, today = dayIn('UTC'), dated = isDay(on) && on >= addDays(today, -7) && on <= addDays(today, 1), known = typeof id === 'string' && /^[\w-]{1,64}$/.test(id);
  const name = typeof op.name === 'string' && op.name.trim() ? op.name.trim().slice(0, 40) : null, days = Array.isArray(op.days) && op.days.every(d => Number.isInteger(d) && d >= 0 && d < 7) ? [...new Set(op.days)] : null;
  if (t === 'habit') return known && dated && name && days?.length && s.habits.length < MAX_HABITS ? { t, id, on, name, days } : null;
  if (t === 'name') return known && name ? { t, id, name } : null;
  if (t === 'plan') return known && dated && days ? { t, id, on, days } : null;
  if (t === 'archive') return known && dated ? { t, id, on } : null;
  if (t === 'mark') return known && dated && isDay(op.date) && typeof op.done === 'boolean' ? { t, id, on, date: op.date, done: op.done } : null;
  if (t === 'show') return BADGES.includes(id) && typeof op.on_ === 'boolean' ? { t, id, on_: op.on_ } : null;
  if (t === 'tz') return isTz(op.tz) ? { t, tz: op.tz } : null;
  return null;
}

const rel = p => (p?.relation ?? []).map(r => r.id), valid = { property: 'Prueba válida', checkbox: { equals: true } };
// Las batallas salen de los registros validados en Notion. Si Notion no responde, valen las que ya había.
async function battlesOf(person, env) {
  const S = await season(env), mine = await rows(REGISTROS, env, { and: [valid, { property: 'Héroe', relation: { contains: person.page } }] }), pages = mine.flatMap(r => rel(r.properties.Batalla));
  return { number: S.number, ids: S.battles.map(b => [b.id, !!b.page && pages.includes(b.page)]) };
}
export async function sync(person, { ops, tz }, env) {
  if (!seat(person)) throw new Denied(409, 'clan', 'Todavía no tienes clan.');
  if (ops !== undefined && !Array.isArray(ops) || ops?.length > 200) throw new Denied(400, 'datos', 'Petición no válida.');
  const read = () => env.DB.prepare('SELECT state, rev, battles FROM profiles WHERE person = ?').bind(person.id).first();
  let row = await read(), fresh = null; const now = Date.now(), clan = seat(person).toLowerCase();
  if (!row || now - row.battles > FRESH) try { fresh = await battlesOf(person, env); } catch (e) { console.error('Batallas: ' + e.message); }
  for (let i = 0; i < 6; i++, row = await read()) {
    const who = { name: person.name, alias: person.alias || person.name, clan }, today = dayIn('Europe/Madrid');
    let s = row ? { ...JSON.parse(row.state), ...who } : { ...create({ id: person.id, name: person.name, clan, tz: isTz(tz) ? tz : 'Europe/Madrid', season: fresh?.number ?? 0 }), ...who };
    if (fresh) { s.season = fresh.number; for (const [battle, ok] of fresh.ids) if (ok !== !!s.battles[`t${s.season}:${battle}`]) s = reduce(s, { t: 'battle', season: s.season, battle, valid: ok, on: today }); }
    for (const raw of ops ?? []) { const op = clean(raw, s); if (op) s = reduce(s, op); }
    const state = JSON.stringify(s); if (state.length > 1e6) throw new Denied(413, 'datos', 'Tu perfil ha llegado al tamaño máximo.');
    if (row && state === row.state && !fresh) return { perfil: s };
    const done = row
      ? await env.DB.prepare('UPDATE profiles SET state = ?, rev = rev + 1, battles = ?, updated = ? WHERE person = ? AND rev = ? RETURNING rev').bind(state, fresh ? now : row.battles, now, person.id, row.rev).first()
      : await env.DB.prepare('INSERT INTO profiles (person, state, rev, battles, updated) VALUES (?, ?, 1, ?, ?) ON CONFLICT(person) DO NOTHING RETURNING rev').bind(person.id, state, fresh ? now : 0, now).first();
    if (done) return { perfil: s };
  }
  throw Error('Perfil ocupado');
}

// Clasificación interna: cada persona ve solo la de su clan, y quien administra las cuatro, y solo batallas con los resultados ya publicados.
// Quien lidera ve además quién de su clan ha entregado cada batalla, sin cifras hasta que se publican.
async function ranking(env) {
  const S = await season(env), every = S.battles.map(b => b.page), shown = S.battles.map(b => b.published ? b.page : null);
  const [people, groups, all] = await Promise.all([rows(HEROES, env), rows(CLANES, env), every.some(Boolean) ? rows(REGISTROS, env, { and: [valid, { or: every.filter(Boolean).map(contains => ({ property: 'Batalla', relation: { contains } })) }] }, 20) : []]);
  const R = all.map(r => ({ who: rel(r.properties['Héroe']), battle: rel(r.properties.Batalla), n: r.properties.Resultado?.number })).filter(r => r.who.length === 1 && r.battle.length === 1 && r.n > 0);
  // La invitación de WhatsApp solo se da a su clan: nunca va en los datos públicos de la web
  const links = Object.fromEntries(groups.map(g => [plain(g.properties.Clan), g.properties.WhatsApp?.url]).filter(([c, u]) => c && INVITE.test(u || '')));
  const best = shown.map(b => Math.max(...R.filter(r => r.battle[0] === b).map(r => r.n)));
  const members = people.map(member).filter(m => m.clan && m.name && active(m)), tag = m => ({ page: m.page, clan: m.clan, alias: m.alias || m.name, ...(m.leader && { lider: true }) });
  const team = members.map(m => ({ ...tag(m), hecho: every.map(b => !!b && R.some(r => r.who[0] === m.page && r.battle[0] === b)) }));
  const list = members.map(m => {
    // con dos pruebas válidas de la misma batalla no cuenta ninguna, igual que en la web pública
    const results = shown.map(b => { const mine = R.filter(r => r.who[0] === m.page && r.battle[0] === b); return b && mine.length === 1 ? mine[0].n : null; });
    return { ...tag(m), results, points: results.map((x, i) => x === null ? null : Math.round(x / best[i] * 10000) / 100) };
  }).filter(m => m.results.some(x => x !== null));
  return { batallas: S.battles.map(b => b.id), list, team, links };
}
export async function clan(person, env) {
  if (!seat(person)) throw new Denied(409, 'clan', 'Todavía no tienes clan.');
  const now = Date.now(), kept = await env.DB.prepare('SELECT json, at FROM cache WHERE key = ?').bind('clanes.v3').first(); let data = kept && JSON.parse(kept.json);
  if (!kept || now - kept.at > FRESH) try { data = await ranking(env); await env.DB.prepare('INSERT INTO cache (key, json, at) VALUES (?1, ?2, ?3) ON CONFLICT(key) DO UPDATE SET json = ?2, at = ?3').bind('clanes.v3', JSON.stringify(data), now).run(); } catch (e) { if (!data) throw e; console.error('Clasificación: ' + e.message); }
  const mine = l => l.filter(h => person.admin || h.clan === person.clan).map(({ page, ...h }) => ({ ...h, yo: page === person.page }));
  return { clan: seat(person), ...(person.admin && { todos: true }), batallas: data.batallas, invitaciones: Object.fromEntries(Object.entries(data.links).filter(([c]) => person.admin || c === person.clan)), heroes: mine(data.list), ...((person.admin || person.leader) && { equipo: mine(data.team) }) };
}
