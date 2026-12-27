// Guion de los vídeos: qué se ve, en qué orden y en qué segundo. Lo leen la imagen y la música.
import { after, dateRange, roundTable } from '../../js/core.js';
export const BEAT = 60 / 70, U = BEAT * 2; // 70 pulsos por minuto; los tiempos se cuentan de dos en dos pulsos

export const listo = (kind, season, b) => kind === 'anuncio' ? !!(b.inicio && b.regla) : !!season.rounds.find(r => r.id === b.id)?.scores;
const num = v => v.toLocaleString('es-ES'), cap = s => s[0].toUpperCase() + s.slice(1);

export function plan(kind, b, season) {
  const scenes = [], cues = [], texts = []; let at = 0;
  const scene = (name, len, o = {}) => { const s = { name, at: at * U, len: len * U, end: (at + len) * U, ...o }; at += len; scenes.push(s); return s; };
  // Un texto entra a los `v` tiempos de su escena y sale un poco antes de que acabe
  const say = (s, v, t) => { const x = { in: s.at + v * U, out: s.end - .75, ...t }; texts.push(x); return x; }, cue = (type, s, v, o = {}) => cues.push({ type, t: s.at + v * U, ...o });
  if (kind === 'resultado') {
    const round = season.rounds.find(r => r.id === b.id), rows = roundTable(season, round).reverse(), gen = after(season, b.id), avg = r => round.averages?.[season.clans.indexOf(r.name)];
    const s0 = scene('inicio', 4, { chords: ['Dm', 'Dm', 'Bb', 'Bb'], level: .15 }); say(s0, 1.1, { role: 'title', text: 'Resultados' }); say(s0, 2, { role: 'sub', text: `Batalla ${b.orden}, ${b.batalla}` }); cue('thud', s0, 1.1, { power: .7 });
    rows.forEach((r, i) => {
      const last = i === rows.length - 1, g = gen.find(o => o.id === r.id), off = last ? 1.7 : 0;
      const s = scene('clan', last ? 7 : 5, { clan: r.id, i, last, level: last ? 1 : .3 + i * .14, chords: last ? ['-', '-', 'F', 'C', 'Dm', 'Bb', 'C'] : [['Dm', 'Dm', 'Bb', 'Bb', 'C'], ['F', 'F', 'C', 'C', 'Gm'], ['Bb', 'Bb', 'F', 'Gm', 'A']][i % 3], sweep: [off + .3, off + 1.5] });
      cue(last ? 'dawn' : 'glow', s, off + .3); if (last) cue('hush', s, 0);
      say(s, off + .5, { role: 'top', text: 'Top ' + r.place, clan: r.id }); say(s, off + 1.1, { role: 'name', text: r.name, clan: r.id }); cue('thud', s, off + 1.1, { power: last ? 1 : .6 });
      say(s, off + 1.8, { role: 'total', from: g.before, to: g.points, count: [s.at + (off + 2.7) * U, s.at + (off + 3.2) * U], clan: r.id }); say(s, off + 2.5, { role: 'plus', text: '+' + r.points, clan: r.id }); cue('drop', s, off + 2.5);
      if (avg(r) != null) { say(s, off + 3.4, { role: 'avg', text: `${num(avg(r))} ${round.unit || 'de media'}`, clan: r.id }); cue('soft', s, off + 3.4); }
    });
    const f = scene('general', 6, { chords: ['Bb', 'C', 'F', 'F', 'F', '-'], level: .55, gen }); say(f, .5, { role: 'head', text: 'Clasificación' });
    [...gen].reverse().forEach((r, i) => { say(f, 1 + i * .5, { role: 'rank', clan: r.id, name: r.name, place: r.place, to: r.points }); cue('soft', f, 1 + i * .5); }); cue('thud', f, 1 + (gen.length - 1) * .5, { power: .8 });
  } else {
    const dm = d => +d.slice(8) + '/' + +d.slice(5, 7), days = b.duracion || (n => n + (n === 1 ? ' día' : ' días'))(Math.round((Date.parse(b.fin || b.inicio) - Date.parse(b.inicio)) / 864e5) + 1);
    const a = scene('titulo', 5, { chords: ['Dm', 'Dm', 'Bb', 'Bb', 'C'], level: .15 }); say(a, 1, { role: 'kicker', text: 'Batalla ' + b.orden }); say(a, 2, { role: 'title', text: b.batalla }); cue('thud', a, 2, { power: .8 }); cue('glow', a, .4);
    const card = (name, chords, level, small, big, tail) => { const s = scene(name, 3, { chords, level }); if (small) say(s, .25, { role: 'kicker', text: small }); say(s, .6, { role: small ? 'big' : 'line', text: big }); if (tail) say(s, 1.15, { role: 'tail', text: tail }); cue('thud', s, .6, { power: .5 }); };
    if (b.regla) card('regla', ['F', 'F', 'C'], .3, null, b.regla.replace(/\.$/, ''));
    const p = scene('puntos', 5, { chords: ['Dm', 'Bb', 'F', 'C', 'C'], level: .45 }); say(p, .2, { role: 'kicker', text: 'Puntos' }); season.points.forEach((v, i) => { say(p, .8 + i * .6, { role: 'point', i, text: String(v), sub: `${i + 1}.º` }); cue('step', p, .8 + i * .6, { i }); });
    card('duracion', ['Bb', 'Bb', 'F'], .5, 'Duración', b.fin && b.fin !== b.inicio ? `${dm(b.inicio)} – ${dm(b.fin)}` : dm(b.inicio), days);
    if (b.limite) { const [x, y] = b.limite.split(', '); card('limite', ['Gm', 'Gm', 'Dm'], .58, 'Límite', x, y); }
    if (b.prueba) { const w = b.prueba.split(' '); card('prueba', ['Bb', 'C', 'A'], .68, 'Prueba', w[0], w.slice(1).join(' ') + (b.entrega ? `. Entrega hasta el ${dateRange(b.entrega)}` : '')); }
    const e = scene('final', 7, { chords: ['Dm', 'Bb', 'F', 'C', 'F', 'F', '-'], level: 1 }); season.clans.forEach((_, i) => cue('soft', e, .3 + i * .4)); cue('dawn', e, 0); cue('thud', e, 2, { power: .9 });
    say(e, 2.3, { role: 'line', text: 'Escribe tu clan en los comentarios', out: e.at + 4.9 * U });
  }
  const last = scenes.at(-1); texts.push({ role: 'logo', in: last.end - 2.1 * U, out: last.end - .9 });
  return { kind, battle: b, scenes, cues: cues.sort((x, y) => x.t - y.t), texts, duration: last.end, title: cap(kind) };
}
