// Lógica pura: la usan la web, los scripts de sincronización y los tests.
export const CLANS = ['Sirius', 'Vega', 'Arturo', 'Antares'];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const localDay = (d = new Date()) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
export const dayIn = (tz, d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
// La batalla que admite pruebas hoy, según sus fechas. Los plazos se cuentan con el día de Madrid.
export const openBattle = (list, today = dayIn('Europe/Madrid')) => list.find(b => b.inicio && b.inicio <= today && today <= (b.entrega || b.fin || b.inicio)) || null;
// Uno se puede apuntar desde que se publica la fecha hasta el último día de la batalla
export const joinBattle = (list, today = dayIn('Europe/Madrid')) => list.filter(b => b.inicio && today <= (b.fin || b.inicio)).sort((a, b) => a.inicio.localeCompare(b.inicio))[0] || null;
export const nextBattle = (list, today = dayIn('Europe/Madrid')) => list.filter(b => b.inicio > today).sort((a, b) => a.inicio.localeCompare(b.inicio))[0] || null;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const monthName = m => MONTHS[m];
export function dateRange(a, b) {
  if (!a) return 'Fechas por anunciar';
  const x = parse(a), y = parse(b || a), day = d => d.getDate() + ' de ' + MONTHS[d.getMonth()];
  if (+x === +y) return day(x);
  if (x.getMonth() !== y.getMonth()) return 'Del ' + day(x) + ' al ' + day(y);
  return 'Del ' + x.getDate() + ' al ' + day(y);
}

// Suma las batallas puntuadas. Los empates comparten puesto.
export function standings(season) {
  const rows = season.clans.map((name, i) => ({ name, id: name.toLowerCase(), points: season.rounds.reduce((t, r) => t + (r.scores ? r.scores[i] : 0), 0) }));
  rows.sort((a, b) => b.points - a.points);
  return rows.map(r => ({ ...r, place: rows.findIndex(o => o.points === r.points) + 1 }));
}
export function roundTable(season, round) {
  if (!round?.scores) return [];
  const rows = season.clans.map((name, i) => ({ name, id: name.toLowerCase(), points: round.scores[i], people: round.participants?.[i] ?? null }));
  rows.sort((a, b) => b.points - a.points);
  return rows.map(r => ({ ...r, place: rows.findIndex(o => o.points === r.points) + 1 }));
}

// El estado sale de las fechas y de si hay puntos, para que nunca se quede anticuado.
export function phase(battle, round, today = localDay()) {
  if (round?.scores) return 'Finalizada';
  if (!battle.inicio) return 'Por anunciar';
  if (today < battle.inicio) return 'Próxima';
  if (today <= (battle.fin || battle.inicio)) return 'En curso';
  if (battle.entrega && today <= battle.entrega) return 'Entrega abierta';
  return 'Resultados en revisión';
}

export function headline(rows, left) {
  const top = rows.filter(r => r.place === 1);
  if (!top[0].points) return 'Los cuatro empiezan de cero';
  if (top.length > 1) return top.map(r => r.name).join(' y ').replace(/ y (?=.* y )/g, ', ') + (left ? ' empatan arriba' : ' acaban empatados');
  const gap = top[0].points - rows[1].points;
  return top[0].name + (left ? ' lidera por ' : ' gana por ') + gap + (gap === 1 ? ' punto' : ' puntos');
}

// Fórmula provisional de la V7: el mejor resultado de cada batalla suma 100. Los puntos que llegan de Notion ya vienen calculados.
export function rankPeople(people, battle, total) {
  const max = Array.from({ length: total }, (_, i) => Math.max(0, ...people.map(p => p.results[i] ?? 0)));
  const rows = people.map(p => {
    const played = p.results.filter(r => r !== null && r !== undefined).length;
    const score = battle >= 0 ? p.results[battle] ?? null : Math.round(p.results.reduce((t, r, i) => t + (p.points ? p.points[i] ?? 0 : r && max[i] ? r / max[i] * 100 : 0), 0) * 100) / 100;
    return { alias: p.alias, ...(p.yo && { yo: true }), ...(p.lider && { lider: true }), played, score };
  }).filter(r => battle >= 0 ? r.score !== null : r.played > 0).sort((a, b) => b.score - a.score);
  return rows.map(r => ({ ...r, place: rows.findIndex(o => o.score === r.score) + 1 }));
}

export const FILE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
export const MAX_FILES = 5, MAX_BYTES = 5 * 1024 * 1024;
export function validateProof(v, files = []) {
  const e = {}, score = n => /^\d+$/.test(String(n)) && +n >= 1 && +n <= 10;
  const result = parseResult(v.resultado);
  if (!v.batalla) e.batalla = 'No hay ninguna entrega abierta.';
  if (!String(v.nombre ?? '').trim()) e.nombre = 'Escribe tu nombre tal y como sale en Skool.';
  if (!CLANS.includes(v.clan)) e.clan = 'Falta el clan de tu perfil.';
  if (result === null || result > 1e6) e.resultado = 'Escribe solo la cifra, por ejemplo 12.450.';
  if (!files.length) e.captura = 'Añade al menos una captura.';
  else if (files.length > MAX_FILES) e.captura = `Puedes adjuntar hasta ${MAX_FILES} capturas.`;
  else if (files.some(f => !FILE_TYPES.includes(f.type))) e.captura = 'Las capturas deben ser PNG, JPG o WebP.';
  else if (files.some(f => f.size > MAX_BYTES)) e.captura = 'Cada captura puede pesar 5 MB como máximo.';
  if (!score(v.diversion)) e.diversion = 'Puntúa la diversión del 1 al 10.';
  if (!score(v.experiencia)) e.experiencia = 'Puntúa la experiencia del 1 al 10.';
  if (!v.confirmo) e.confirmo = 'Confirma que el resultado es tuyo.';
  return e;
}
// "12.450" son doce mil; "12,5" son doce y medio.
export function parseResult(raw) {
  let s = String(raw ?? '').trim().replace(/\s/g, '');
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '');
  s = s.replace(',', '.');
  return /^\d+(\.\d+)?$/.test(s) ? Number(s) : null;
}

// Clasificación general justo después de una batalla, y la de antes
export function after(season, id) {
  const i = season.rounds.findIndex(r => r.id === id), cut = n => standings({ ...season, rounds: season.rounds.slice(0, n) });
  const old = cut(i); return cut(i + 1).map(r => ({ ...r, before: old.find(o => o.id === r.id).points }));
}
// «Líder en las temporadas 10, 11 y 12»
export const ledFor = l => (l.length === 1 ? 'Líder en la temporada ' : 'Líder en las temporadas ') + new Intl.ListFormat('es').format(l.map(String));
