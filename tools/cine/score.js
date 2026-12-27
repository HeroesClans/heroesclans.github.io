// Banda sonora: piano, cuerdas largas y un grave suave. Se calcula aquí, sin grabaciones ni licencias de terceros.
// Lee las mismas escenas y marcas que la imagen (plan.js). El tema es siempre el mismo: la sintonía de HeroesClans.
import { BEAT, U } from './plan.js';
const RATE = 48000, TAU = Math.PI * 2, N = m => 440 * 2 ** ((m - 69) / 12), { exp, sin, min, max } = Math, pause = () => new Promise(r => setTimeout(r));
const CH = { Dm: [38, 53, 57, 62, 69], Bb: [34, 53, 58, 62, 70], F: [41, 53, 60, 65, 69], C: [36, 55, 60, 64, 67], Gm: [31, 55, 58, 62, 70], A: [33, 52, 57, 61, 69] };
const THEME = [[69, 0, 2], [74, 2, 1], [77, 3, 1], [76, 4, 2], [74, 6, 3]], HOME = [[74, 0, 1], [77, 1, 1], [76, 2, 1], [79, 3, 1], [77, 4, 2], [81, 6, 4]]; // nota, pulso, duración

export async function tracks({ duration, scenes, cues, battle }) {
  const size = Math.ceil(duration * RATE), [L, R, WL, WR] = Array.from({ length: 4 }, () => new Float32Array(size)); let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 1073741823.5 - 1;
  const add = (t, len, f, { vol = 1, pan = 0, send = .4 } = {}) => { const a = max(0, Math.round(t * RATE)), z = min(size, a + Math.round(len * RATE)), l = min(1, 1 - pan) * vol, r = min(1, 1 + pan) * vol; for (let i = a; i < z; i++) { const v = f((i - a) / RATE, i); L[i] += v * l; R[i] += v * r; WL[i] += v * l * send; WR[i] += v * r * send; } };
  const lp = () => { let a = 0, b = 0, n = 0, g = 0, m = 0; return (x, fc, k = 1.3) => { if (!(n++ % 16)) { g = Math.tan(Math.PI * min(fc, 18000) / RATE); m = 1 / (1 + g * (g + k)); } const h = (x - (g + k) * a - b) * m, p = g * h + a, l = g * p + b; a = 2 * p - a; b = 2 * l - b; return l; }; };
  const bell = (t, len) => a => min(1, a / t) * min(1, max(0, len - a) / t), sm = k => k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k);

  // Piano con fieltro: parciales que se apagan antes cuanto más agudos, y el roce del macillo
  const piano = (m, t, v = 1, len = 5) => { const f = N(m), P = Array.from({ length: 9 }, (_, i) => { const n = i + 1, w = f * n * Math.sqrt(1 + .00035 * n * n); return w > 9000 ? null : [TAU * w, exp(-i * (1.02 - v * .22)) * (n === 7 ? .3 : 1), .5 + .32 * n + (m - 50) * .018]; }).filter(Boolean), felt = lp(); add(t, len, a => { let s = 0; for (const [w, g, d] of P) s += sin(w * a) * g * exp(-a * d); return (s * min(1, a * 260) + felt(rnd(), 700) * exp(-a * 55) * .5) * min(1, (len - a) * 3); }, { vol: .13 * v, pan: (m - 66) * .012, send: .75 }); };
  // Cuerdas: varios arcos algo desafinados, con vibrato que tarda en llegar
  const strings = (m, t, len, v, bright, pan) => { const f = N(m), at = 1.3, tail = 1.9, T = len + tail, o = [-7, -3, 2, 8].map(c => ({ d: 2 ** (c / 1200), p: Math.abs(rnd()), r: 4.6 + rnd() * .5 })), F = lp(), F2 = lp(); add(t, T, a => { let s = 0; for (const q of o) { q.p += f * q.d * (1 + .0028 * min(1, a / 2) * sin(TAU * q.r * a)) / RATE; if (q.p >= 1) q.p -= 1; s += 2 * q.p - 1; } const e = sm(a / at) * sm((T - a) / tail); return F2(F(s, bright * (.6 + .4 * e)), bright * 1.6) * e; }, { vol: v, pan, send: .6 }); };
  const choir = (m, t, len, v, pan) => { const f = N(m), F = [lp(), lp()], q = [-6, 5].map(c => ({ d: 2 ** (c / 1200), p: Math.abs(rnd()) })); add(t, len + 2, a => { let s = 0; for (const o of q) { o.p += f * o.d * (1 + .004 * sin(TAU * 5.1 * a)) / RATE; if (o.p >= 1) o.p -= 1; s += o.p < .18 ? 1 : -.2; } return (F[0](s, 760, .25) - F[1](s, 420, 1.2) * .5) * sm(a / 1.8) * sm((len + 2 - a) / 2); }, { vol: v, pan, send: .95 }); };

  // La base calla antes del ganador
  const hush = cues.find(c => c.type === 'hush'), bed = t => !hush ? 1 : 1 - .93 * sm((t - hush.t + .3) / 1.2) * (1 - sm((t - hush.t - 1.75 * U) / .5));
  // Ambiente: viento lejano y agua
  for (const pan of [-.8, .8]) { const a1 = lp(), a2 = lp(); add(0, duration, a => (a1(rnd(), 260 + 130 * sin(a * .37 + pan), .5) * (.6 + .4 * sin(a * .21 + pan * 2)) + a2(rnd(), 900 + 500 * sin(a * .9 + pan)) * .1 * (.5 + .5 * sin(a * 1.3 + pan * 3))) * min(1, a / 3) * min(1, (duration - a) / 3) * (.35 + .65 * bed(a)), { vol: .1, pan, send: .2 }); }
  await pause();

  const line = []; for (const s of scenes) s.chords.forEach((c, i) => { const t = s.at + i * U, last = line.at(-1); if (last && last.c === c && last.s === s) last.len += U; else line.push({ c, t, len: U, s, i }); });
  for (const { c, t, len, s, i } of line) {
    if (c === '-') continue; const [low, ...top] = CH[c], v = s.level, high = s.last || s.name === 'final' ? 1 : 0, g = .009 + .017 * v;
    top.forEach((m, k) => strings(m, t, len, g * (k ? 1 : 1.2), 420 + 1500 * v, [-.5, .35, -.2, .55][k])); if (v > .4) strings(top[1] + 12, t, len, g * .5, 900 + 1700 * v, .25);
    if (high) { strings(top[3] + 12, t, len, g * .55, 2600, -.3); choir(top[1], t, len, .016, -.4); choir(top[3], t, len, .014, .4); }
    const w = TAU * N(low), w2 = TAU * N(low + 12), T = len + .8; add(t, T, a => (sin(w * a) + .35 * sin(w2 * a) + .12 * sin(w * 3 * a)) * sm(a / .5) * sm((T - a) / .8), { vol: .05 + .07 * v, send: .08 });
    // Notas sueltas de piano: pocas al principio, un arpegio lento cuando crece
    const theme = s === scenes[0] || s === scenes.at(-1); if (!theme) for (let b = 0; b < Math.round(len / BEAT); b++) { const n = [top[1], top[2], top[3], top[2], top[1] + 12, top[3], top[2], top[3]][(b + i * 2) % 8]; if (v > .35 || b % 2 === 0) piano(n, t + b * BEAT, .32 + .3 * v); if (v > .55) piano(top[(b + 1) % 4] , t + (b + .5) * BEAT, .2 + .18 * v, 3); }
    // Violonchelos en pulso, muy bajitos, solo en la parte alta
    if (v > .6) for (let b = 0; b < Math.round(len / BEAT) * 2; b++) { const f = N(low + 12), F = lp(); let p = 0; add(t + b * BEAT / 2, .4, a => { p += f / RATE; if (p >= 1) p -= 1; return F(2 * p - 1, 260 + 900 * exp(-a * 9)) * min(1, a * 90) * exp(-a * 8); }, { vol: .055 * v * (b % 4 ? .7 : 1), pan: .2, send: .35 }); }
    await pause();
  }
  const say = (notes, t, v) => notes.forEach(([m, b, d]) => { piano(m, t + b * BEAT, v, 2.2 + d * BEAT); piano(m - 12, t + b * BEAT + .012, v * .45, 2 + d * BEAT); });
  say(THEME, scenes[0].at + BEAT, .8); say(HOME, scenes.at(-1).at, .85); const win = scenes.find(s => s.last); if (win) { say([[69, 0, 2]], win.at + .5 * U, .5); say([[81, 0, 2], [84, 2, 1], [81, 3, 1], [79, 4, 2], [77, 6, 2], [76, 8, 2]], win.at + 2 * U, .75); }

  const thud = (t, p) => { let ph = 0; const F = lp(); add(t, 2.2, a => { ph += TAU * (38 + 26 * exp(-a * 14)) / RATE; return sin(ph) * exp(-a * 2.6) * min(1, a * 120) + F(rnd(), 240) * exp(-a * 12) * .9; }, { vol: .32 * p, send: .5 }); };
  const chordAt = t => { const o = line.findLast(l => l.t <= t + .01 && l.c !== '-'); return CH[o?.c || 'Dm']; };
  const FX = {
    thud: c => thud(c.t, c.power || .6), hush() {},
    glow({ t }) { const F = lp(), F2 = lp(); add(t, 3.4, a => { const e = sm(a / 1.6) * sm((3.4 - a) / 1.8), x = rnd(); return (F(x, 2200 + 1800 * e) - F2(x, 1300)) * e; }, { vol: .045, send: .9 }); chordAt(t).slice(2).forEach((m, i) => { const w = TAU * N(m + 24); add(t + .5 + i * .16, 3, a => sin(w * a) * sm(a / .5) * exp(-a * 1.1), { vol: .012, pan: i * .5 - .5, send: 1 }); }); },
    drop({ t }) { let ph = 0; add(t, .5, a => { ph += TAU * (420 + 900 * min(1, a * 16)) / RATE; return sin(ph) * exp(-a * 17) * min(1, a * 300); }, { vol: .1, send: 1 }); piano(chordAt(t)[2] + 12, t, .55); },
    soft: ({ t }) => { piano(chordAt(t)[4] + 12, t, .34, 4); thud(t, .16); },
    step: ({ t, i }) => { piano([65, 69, 74, 76][i % 4], t, .7); piano([65, 69, 74, 76][i % 4] - 12, t, .4); thud(t, .34); },
    dawn({ t }) { const F = lp(), F2 = lp(), T = U * .5; add(t - .2, 7, a => { const e = a < T ? sm(a / T) ** 2 : exp(-(a - T) * .75), x = rnd(); return (F(x, 1200 + 5200 * e) - F2(x, 500)) * e; }, { vol: .085, send: .8 }); thud(t + .3 * U, 1); add(t, 1.6 * U, (() => { let ph = 0; return a => { ph += TAU * 55 / RATE; return sin(ph) * (.6 + .4 * sin(TAU * 11 * a)) * sm(a / U) * sm((1.6 * U - a) / .8); }; })(), { vol: .07, send: .4 }); }
  };
  for (const c of cues) FX[c.type]?.(c);
  if (battle?.fondo === 'pasos') { const end = scenes.at(-1).at; for (let t = 1.2, i = 0; t < end; t += BEAT, i++) { const F = lp(), F2 = lp(); add(t, .3, a => F(rnd(), 420 + 300 * exp(-a * 40)) * exp(-a * 26) + F2(rnd(), 2400) * exp(-max(0, a - .05) * 60) * (a > .05 ? .12 : 0), { vol: .15, pan: i % 2 ? .16 : -.16, send: .7 }); } }
  return { L, R, WL, WR };
}

export async function score(film) {
  const { L, R, WL, WR } = await tracks(film), C = new OfflineAudioContext(2, L.length, RATE), hall = C.createConvolver(), wet = C.createGain(), src = C.createBufferSource(), send = C.createBuffer(2, L.length, RATE), room = C.createBuffer(2, RATE * 5, RATE);
  send.copyToChannel(WL, 0); send.copyToChannel(WR, 1); let seed = 9; const rnd = () => (seed = seed * 16807 % 2147483647) / 1073741823.5 - 1;
  for (const c of [0, 1]) { const d = room.getChannelData(c); let low = 0; for (let i = 0; i < d.length; i++) { const t = i / RATE; low += (rnd() - low) * (.07 + .4 * exp(-t * 2.2)); d[i] = low * exp(-t * 1.25) * min(1, t * 45) * min(1, (5 - t) * 2); } }
  hall.buffer = room; wet.gain.value = 1.1; src.buffer = send; src.connect(hall).connect(wet).connect(C.destination); src.start(); const out = await C.startRendering(); master(out.getChannelData(0), out.getChannelData(1), L, R); return out;
}
// Volumen final con aire: los momentos tranquilos siguen siendo tranquilos
export function master(A, B, L, R) {
  let peak = 1e-6; for (let i = 0; i < A.length; i++) { A[i] += L[i]; B[i] += R[i]; peak = max(peak, Math.abs(A[i]), Math.abs(B[i])); }
  const k = 1.35 / peak, end = RATE * 1.6; for (const d of [A, B]) for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * k) * .92 * min(1, (d.length - i) / end);
}
