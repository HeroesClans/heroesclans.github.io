// «Participo»: cada persona se apunta a la batalla que toca y puede quitarse hasta que termine.
// La batalla la decide el servidor con las fechas de la web. Sin sesión solo se da el total, sin nombres ni clanes.
import { joinBattle } from '../../js/core.js'; import { Denied } from './access.js';
const total = async (env, battle) => (await env.DB.prepare('SELECT COUNT(*) AS n FROM joins j JOIN people p ON p.id = j.person WHERE j.battle = ? AND p.gone = 0').bind(battle).first()).n;
async function battle(env) { const r = await fetch(env.CONFIG_URL, { cf: { cacheTtl: 60 } }); if (!r.ok) throw Error('config ' + r.status); return joinBattle((await r.json()).proofs.battles)?.id ?? null; }

export async function count(url, env) {
  const id = new URL(url).searchParams.get('batalla') || await battle(env);
  if (id && !/^[\w-]{1,40}$/.test(id)) throw new Denied(400, 'datos', 'Petición no válida.');
  return { batalla: id, total: id ? await total(env, id) : 0 };
}
export async function join(person, body, env) {
  const id = await battle(env); if (!id) return { batalla: null, total: 0, yo: false };
  if (typeof body.si === 'boolean') {
    if (!person.clan) throw new Denied(409, 'clan', 'Todavía no tienes clan.');
    if (body.batalla !== id) throw new Denied(409, 'batalla', 'Esa batalla ya no admite cambios. Recarga la página.');
    if (body.si) await env.DB.prepare('INSERT INTO joins (battle, person, at) VALUES (?, ?, ?) ON CONFLICT(battle, person) DO NOTHING').bind(id, person.id, Date.now()).run();
    else await env.DB.prepare('DELETE FROM joins WHERE battle = ? AND person = ?').bind(id, person.id).run();
  }
  return { batalla: id, total: await total(env, id), yo: !!await env.DB.prepare('SELECT 1 AS x FROM joins WHERE battle = ? AND person = ?').bind(id, person.id).first() };
}
