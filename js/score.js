// Música de la intro, sintetizada en el momento: no se descarga ningún archivo ni usa grabaciones de nadie.
// Cada luz es una nota; al encontrarse forman el acorde de HeroesClans y el emblema entra con la nota de su clan.
export const MEET = 2.6, LOCK = 4.05, TURN = 4.9, OUT = 7.6, END = 8.8;
const hz = m => 440 * 2 ** ((m - 69) / 12), NOTE = { sirius: 62, antares: 66, arturo: 69, vega: 74, heroes: 62 };
const seeded = s => () => (s = s * 16807 % 2147483647) / 2147483647;

/** Escribe la partitura en un contexto de audio (en directo o para medirla). Devuelve el volumen general. */
export function score(ac, clan = 'heroes', at = ac.currentTime) {
  const rnd = seeded(23), R = ac.sampleRate, out = ac.createGain(), dry = ac.createGain(), wet = ac.createGain(), room = ac.createConvolver(), comp = ac.createDynamicsCompressor();
  const ir = ac.createBuffer(2, R * 3.2, R); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let l = 0; for (let i = 0; i < d.length; i++) { const k = i / d.length; l += ((rnd() * 2 - 1) - l) * (.75 - .6 * k); d[i] = l * (1 - k) ** 3.2 * Math.min(1, i / (R * .012)); } } room.buffer = ir;
  comp.threshold.value = -16; comp.ratio.value = 3.5; comp.attack.value = .004; comp.release.value = .25; dry.connect(comp); wet.connect(room).connect(comp); comp.connect(out).connect(ac.destination); wet.gain.value = .55; out.gain.value = .85;
  out.gain.setValueAtTime(.85, at + OUT); out.gain.linearRampToValueAtTime(0, at + END + 1.3);
  const noise = ac.createBuffer(1, R * 2, R); { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1; }
  const bus = (pan, send) => { const g = ac.createGain(), p = ac.createStereoPanner(), w = ac.createGain(); p.pan.value = pan; w.gain.value = send; g.connect(p); p.connect(dry); p.connect(w).connect(wet); return { g: g.gain, node: g, pan: p.pan }; };
  const env = (g, pts) => { g.setValueAtTime(.0001, Math.max(0, at + pts[0][0])); for (const [t, v] of pts) g.exponentialRampToValueAtTime(Math.max(.0001, v), at + t); };
  const osc = (type, f, a, b, to, det = 0) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; o.connect(to); o.start(at + a); o.stop(at + b); return o; };
  const hiss = (a, b, type, q, to) => { const n = ac.createBufferSource(), f = ac.createBiquadFilter(); n.buffer = noise; n.loop = true; f.type = type; f.Q.value = q; n.connect(f).connect(to); n.start(at + a); n.stop(at + b); return f.frequency; };
  // Fondo grave que se abre poco a poco
  { const b = bus(0, .3), f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(90, at); f.frequency.exponentialRampToValueAtTime(620, at + MEET); f.frequency.exponentialRampToValueAtTime(260, at + 5); f.connect(b.node); env(b.g, [[0, .0001], [1.2, .10], [MEET - .08, .2], [MEET + .3, .12], [6.5, .07], [END, .0001]]); for (const [n, d] of [[38, -5], [38, 6], [45, 3], [50, -4]]) osc('sawtooth', hz(n), 0, END, f, d); }
  // Las cuatro luces: una nota por clan, que gira de un oído a otro y sube al acercarse
  ['sirius', 'antares', 'arturo', 'vega'].forEach((id, i) => { const b = bus(0, .8), a = .1 + i * .28, n = hz(NOTE[id] + 12); for (let k = 0; k <= 12; k++) { const t = k / 12 * MEET, e = (t / MEET) ** 2 * (1.9 - .9 * t / MEET); b.pan.linearRampToValueAtTime(Math.cos(i * 1.5708 + .62 + e * 3.3) * .8 * (1 - e), at + t + .001); } env(b.g, [[a, .0001], [a + .35, .035], [MEET - .1, .085], [MEET + .5, .0001]]); for (const [m, d] of [[1, 0], [2.003, 5]]) { const o = osc('sine', n * m / 2, a, MEET + .55, b.node, d); o.frequency.setValueAtTime(n * m / 2, at + 1.3); o.frequency.exponentialRampToValueAtTime(n * m, at + MEET); } });
  // Aire que crece hasta el encuentro
  { const b = bus(0, .35); const f = hiss(.7, MEET + .06, 'bandpass', 1.1, b.node); f.setValueAtTime(260, at + .7); f.exponentialRampToValueAtTime(5200, at + MEET); env(b.g, [[.7, .0001], [2, .035], [MEET - .02, .22], [MEET + .05, .0001]]); }
  const hit = (t, vol, low) => { const b = bus(0, .25), o = osc('sine', low * 2.6, t, t + 1.9, b.node); o.frequency.setValueAtTime(low * 2.6, at + t); o.frequency.exponentialRampToValueAtTime(low, at + t + .16); env(b.g, [[t, .0001], [t + .006, vol], [t + .35, vol * .5], [t + 1.8, .0001]]); const c = bus(0, .9), f = hiss(t, t + .9, 'lowpass', .5, c.node); f.setValueAtTime(5200, at + t); f.exponentialRampToValueAtTime(140, at + t + .7); env(c.g, [[t, .0001], [t + .004, vol * .55], [t + .85, .0001]]); };
  hit(MEET, .85, 36.7);
  // Cristales: campanas de vidrio que se juntan y encajan con un golpe limpio
  const glass = (t, n, vol, pan, len = 1.1) => { const b = bus(pan, 1); env(b.g, [[t, .0001], [t + .003, vol], [t + len * .25, vol * .3], [t + len, .0001]]); for (const [m, v] of [[1, 1], [2.76, .5], [5.4, .22]]) { const g = ac.createGain(); g.gain.value = v; g.connect(b.node); osc('sine', hz(n) * m, t, t + len, g); } };
  const SCALE = [86, 88, 90, 93, 95, 98, 100, 102]; for (let i = 0; i < 26; i++) { const k = i / 26; glass(MEET + .1 + (1 - (1 - k) ** 1.7) * (LOCK - MEET - .12), SCALE[rnd() * 8 | 0], .012 + .02 * k * rnd(), (rnd() * 1.7 - .85) * (1 - k * .6), .5 + rnd() * .7); }
  [74, 81, 86, 90].forEach((n, i) => glass(LOCK + i * .018, n, .055, (i - 1.5) * .3, 2.4)); hit(LOCK, .2, 55);
  // El acorde de HeroesClans florece con la estrella
  const pad = (notes, a, top, b2, vol) => notes.forEach((n, i) => { const b = bus((i % 2 ? .45 : -.45), .7), f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(400, at + a); f.frequency.exponentialRampToValueAtTime(2100, at + top); f.frequency.exponentialRampToValueAtTime(700, at + b2); f.connect(b.node); env(b.g, [[a, .0001], [top, vol], [b2 - 1.6, vol * .7], [b2, .0001]]); for (const d of [-7, 7]) osc('sawtooth', hz(n), a, b2, f, d); osc('sine', hz(n), a, b2, f); });
  pad([50, 57, 62, 66, 69], MEET - .1, LOCK, clan === 'heroes' ? END + .8 : TURN + 1.9, .032);
  if (clan === 'heroes') { [74, 78, 81, 86].forEach((n, i) => glass(TURN + .3 + i * .16, n, .04, (i - 1.5) * .4, 2.6)); }
  else { // El emblema: soplo, golpe suave y el acorde sobre la nota de su clan
    const root = NOTE[clan], third = clan === 'antares' ? 3 : 4; { const b = bus(0, .6), f = hiss(TURN - .15, TURN + .75, 'bandpass', .9, b.node); f.setValueAtTime(500, at + TURN - .15); f.exponentialRampToValueAtTime(3600, at + TURN + .3); f.exponentialRampToValueAtTime(700, at + TURN + .75); env(b.g, [[TURN - .15, .0001], [TURN + .28, .13], [TURN + .75, .0001]]); }
    hit(TURN + .35, .5, hz(root - 24) / (root > 68 ? 2 : 1)); pad([root - 12, root - 5, root, root + third, root + 14], TURN + .15, TURN + .9, END + .8, .034); [0, third, 7, 12, 14].forEach((d, i) => glass(TURN + .4 + i * .13, root + 12 + d, .045, (i - 2) * .3, 2.4));
  }
  return out;
}

/** Abre el sonido. `ready` es falso cuando el navegador exige antes un toque en la página. */
export async function sound() {
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return null; const ac = new AC();
  const wake = () => Promise.race([ac.resume().then(() => ac.state === 'running', () => false), new Promise(r => setTimeout(r, 350, false))]); return { ac, ready: await wake() || ac.state === 'running', wake };
}
