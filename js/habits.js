// Reglas de hábitos, XP e insignias. Sin pantalla ni red: las comparten la web, los tests y el futuro servidor.
// La XP no se guarda: se recalcula desde los registros. Cada recompensa tiene una clave única, así que
// repetir, desmarcar o corregir nunca la duplica.
export const XP = { habito: 5, dia: 10, semana: 25, batalla: 30, reto: 50 };
export const MAX_HABITOS_XP = 6; // tope diario: 6 hábitos + día completo = 40 XP
export const MIN_BATALLAS = 2;
export const DIAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
export const IDEAS = [['Leer', 'lectura'], ['Dar las gracias', 'gratitud'], ['Meditar', 'meditacion'], ['Trabajo concentrado', 'deep-work']];

const utc = d => { const [y, m, n] = d.split('-').map(Number); return new Date(Date.UTC(y, m - 1, n)); };
export const addDays = (d, n) => { const x = utc(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
export const weekday = d => (utc(d).getUTCDay() + 6) % 7; // 0 es lunes
export const monday = d => addDays(d, -weekday(d));
export const kindOf = name => /^(le[ec]|lectura|libro)/i.test(name.trim()) ? 'lectura' : IDEAS.find(i => i[0].toLowerCase() === name.trim().toLowerCase())?.[1] || 'otro';

export const create = ({ id, name, clan, tz, season }) => ({ v: 1, rev: 0, id, name, alias: name, clan, tz, season, habits: [], done: {}, battles: {}, show: [] });

const live = (h, d) => h.created <= d && !(h.archived && h.archived <= d);
export const daysAt = (h, d) => [...h.plan].reverse().find(p => p.from <= d)?.days ?? [];
export const planned = (s, d) => s.habits.filter(h => live(h, d) && daysAt(h, d).includes(weekday(d)));
export const doneOn = (s, d) => { const p = planned(s, d).map(h => h.id); return (s.done[d] || []).filter(id => p.includes(id)); };
export const complete = (s, d) => { const p = planned(s, d); return p.length > 0 && doneOn(s, d).length === p.length; };

// Cada cambio es una operación que fija un valor. Aplicarla dos veces deja lo mismo que aplicarla una.
export function reduce(s, op) {
  const n = structuredClone(s), h = n.habits.find(x => x.id === op.id), tomorrow = op.on && addDays(op.on, 1);
  switch (op.t) {
    case 'habit': if (h || !op.name?.trim()) return s; n.habits.push({ id: op.id, name: op.name.trim().slice(0, 40), kind: kindOf(op.name), created: op.on, plan: [{ from: op.on, days: [...op.days].sort() }], archived: null }); break;
    case 'name': if (!h || !op.name?.trim()) return s; h.name = op.name.trim().slice(0, 40); break;
    // un cambio de días vale desde mañana, para no completar hoy quitando tareas; el historial no se toca
    case 'plan': { if (!h) return s; const from = h.created === op.on ? op.on : tomorrow; h.plan = [...h.plan.filter(p => p.from < from), { from, days: [...op.days].sort() }]; break; }
    case 'archive': if (!h) return s; if (h.created === op.on && !(n.done[op.on] || []).includes(h.id)) n.habits = n.habits.filter(x => x !== h); else h.archived = tomorrow; break;
    case 'mark': {
      if (op.date > op.on || op.date < addDays(op.on, -1) || !planned(n, op.date).some(x => x.id === op.id)) return s;
      const set = new Set(n.done[op.date]); op.done ? set.add(op.id) : set.delete(op.id); n.done[op.date] = [...set]; break;
    }
    case 'battle': { const k = `t${op.season}:${op.battle}`; if (op.valid === false) delete n.battles[k]; else n.battles[k] ??= { clan: n.clan, on: op.on }; break; }
    case 'clan': n.clan = op.clan; break;
    case 'season': n.season = op.season; break;
    case 'alias': if (!op.alias?.trim()) return s; n.alias = op.alias.trim().slice(0, 30); break;
    case 'tz': n.tz = op.tz; break;
    case 'show': n.show = op.on_ ? [...new Set([...n.show, op.id])] : n.show.filter(x => x !== op.id); break;
    default: return s;
  }
  n.rev++; return n;
}

export const seasonBattles = (s, season = s.season) => Object.keys(s.battles).filter(k => k.startsWith(`t${season}:`));

function weeks(s, today) {
  const out = [];
  for (const m of new Set(Object.keys(s.done).filter(d => d <= today).map(monday))) {
    const d = Array.from({ length: 7 }, (_, i) => addDays(m, i)).filter(x => planned(s, x).length);
    if (d.length >= 3 && d.every(x => complete(s, x))) out.push({ key: 'semana:' + m, on: d.at(-1) });
  }
  return out;
}

export function badges(s, today, perSeason = 4) {
  const days = Object.keys(s.done).filter(d => d <= today), marks = days.reduce((t, d) => t + doneOn(s, d).length, 0);
  const reads = days.reduce((t, d) => t + doneOn(s, d).filter(id => s.habits.find(h => h.id === id)?.kind === 'lectura').length, 0);
  const w = weeks(s, today), seasons = [...new Set(Object.keys(s.battles).map(k => k.split(':')[0]))], full = seasons.filter(t => Object.keys(s.battles).filter(k => k.startsWith(t + ':')).length >= perSeason);
  const start = monday(today), wd = Array.from({ length: 7 }, (_, i) => addDays(start, i)).filter(d => planned(s, d).length);
  return [
    { id: 'primer-habito', name: 'Primer paso', cond: 'Completa tu primer hábito', now: Math.min(marks, 1), goal: 1, times: marks ? 1 : 0, xp: 10, repeat: false },
    { id: 'semana-plan', name: 'Semana redonda', cond: 'Cumple todo lo previsto en una semana de tres días o más', now: w.length ? 1 : wd.filter(d => complete(s, d)).length, goal: w.length ? 1 : Math.max(3, wd.length), times: w.length, xp: 0, repeat: true },
    { id: 'lectura-20', name: 'Veinte lecturas', cond: 'Completa veinte sesiones de lectura', now: Math.min(reads, 20), goal: 20, times: reads >= 20 ? 1 : 0, xp: XP.reto, repeat: false },
    { id: 'temporada-completa', name: 'Temporada completa', cond: 'Participa en todas las batallas de una temporada', now: full.length ? perSeason : Math.min(seasonBattles(s).length, perSeason), goal: perSeason, times: full.length, xp: XP.reto, repeat: true, seasons: full }
  ];
}

// Lista completa de recompensas, cada una con su clave
export function ledger(s, today, perSeason = 4) {
  const L = [];
  for (const d of Object.keys(s.done).filter(d => d <= today).sort()) {
    doneOn(s, d).slice(0, MAX_HABITOS_XP).forEach(id => L.push({ key: `habito:${d}:${id}`, xp: XP.habito }));
    if (complete(s, d)) L.push({ key: 'dia:' + d, xp: XP.dia });
  }
  weeks(s, today).forEach(w => L.push({ key: w.key, xp: XP.semana }));
  Object.keys(s.battles).forEach(k => L.push({ key: 'batalla:' + k, xp: XP.batalla }));
  for (const b of badges(s, today, perSeason)) if (b.times && b.xp) (b.seasons || ['']).forEach(t => L.push({ key: `insignia:${b.id}${t && ':' + t}`, xp: b.xp }));
  return L;
}
export const totalXp = (s, today, n) => ledger(s, today, n).reduce((t, r) => t + r.xp, 0);

// Nivel 2 a los 100 XP, 3 a los 250, 5 a los 700, 10 a los 2.700
export const levelAt = n => 25 * (n - 1) * (n + 2);
export function level(xp) { let n = 1; while (levelAt(n + 1) <= xp) n++; return { n, from: levelAt(n), to: levelAt(n + 1), part: (xp - levelAt(n)) / (levelAt(n + 1) - levelAt(n)) }; }

// Días previstos y cumplidos seguidos. Un descanso no la corta y hoy no cuenta en contra.
export function streak(s, today) {
  const first = s.habits.map(h => h.created).sort()[0]; if (!first) return 0;
  let n = 0; for (let d = today; d >= first; d = addDays(d, -1)) { if (!planned(s, d).length) continue; if (complete(s, d)) n++; else if (d !== today) break; } return n;
}

// Fragmentos: gana el clan y la persona ha jugado al menos dos batallas de esa temporada
export function eligible(played, place, left) {
  const enough = played >= MIN_BATALLAS, first = place === 1;
  return { enough, first, ok: enough && first && !left, open: left > 0 };
}
