// Intro al iniciar sesión: cuatro luces, una por clan, viajan hasta encontrarse y los cristales se juntan
// en la estrella de HeroesClans. De ella nace el emblema del clan de quien entra. Usa las mismas imágenes 3D que la portada. Cada fotograma depende solo del tiempo, así que se puede parar en cualquiera.
import { still } from './visual.js';
const RGB = { sirius: [43, 255, 164], arturo: [255, 232, 58], vega: [92, 141, 255], antares: [255, 154, 219], heroes: [255, 214, 190] }, ORDER = ['sirius', 'antares', 'arturo', 'vega'];
const SHARDS = Array.from({ length: 19 }, (_, i) => `assets/frames/h${String(i * 2).padStart(2, '0')}.webp`); // de estrella entera a cristales sueltos
export const MEET = 2.6, TURN = 4.9, OUT = 7.4, END = 8.4;
const clamp = x => Math.max(0, Math.min(1, x)), soft = x => { x = clamp(x); return x * x * (3 - 2 * x); }, span = (t, a, b) => soft((t - a) / (b - a)), mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), css = (c, a) => `rgba(${c.map(Math.round)},${a})`;
const rnd = (() => { let s = 7; return () => (s = s * 16807 % 2147483647) / 2147483647; })();
const DUST = Array.from({ length: 170 }, () => [rnd() * 6.283, .12 + rnd() * .95, .4 + rnd() * 1.2, rnd()]), SPARKS = Array.from({ length: 90 }, () => [rnd() * 6.283, .1 + rnd() ** 2 * .75, .5 + rnd() * 1.5, rnd()]);

export function draw(g, W, H, t, clan, shards, sheet) {
  const R = Math.hypot(W, H) / 2, S = Math.min(W, H), born = span(t, MEET - .1, MEET + .7), turn = clan === 'heroes' ? 0 : span(t, TURN, TURN + 1), out = span(t, OUT, END - .15), tint = mix(RGB.heroes, RGB[clan], span(t, TURN - .1, TURN + 1.1));
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.translate(W / 2, H * .45); g.globalCompositeOperation = 'lighter';
  const glow = (x, y, r, c, a) => { if (a <= .003 || r <= 0) return; const l = g.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, css(c, a)); l.addColorStop(.25, css(c, a * .42)); l.addColorStop(1, css(c, 0)); g.fillStyle = l; g.fillRect(x - r, y - r, r * 2, r * 2); };
  // Polvo: la gravedad lo acerca y el encuentro lo empuja
  const pull = 1 - .22 * span(t, 0, MEET) + .4 * (1 - Math.exp(-Math.max(0, t - MEET) * 1.1));
  for (const [a, r, z, p] of DUST) { const b = a + t * .025, d = r * R * pull; g.fillStyle = css([225, 220, 255], (.18 + .4 * p) * span(t, 0, 1.4) * (.7 + .3 * Math.sin(t * 1.6 + p * 20))); const q = z * S / 640; g.fillRect(Math.cos(b) * d - q / 2, Math.sin(b) * d - q / 2, q, q); }
  // Las cuatro luces y su estela
  const at = (i, s) => { const k = clamp(s / MEET), e = k * k * (1.9 - .9 * k), d = R * .86 * (1 - e), a = i * 1.5708 + .62 + e * 3.3; return [Math.cos(a) * d, Math.sin(a) * d * (.62 + .38 * Math.min(1, H / W))]; };
  if (t < MEET + .5) ORDER.forEach((id, i) => {
    const c = RGB[id], on = span(t, .1 + i * .13, .95 + i * .13), gone = 1 - span(t, MEET, MEET + .5), n = 60, len = 1.05; g.lineCap = 'butt';
    for (let k = 0; k < n; k++) { const s1 = Math.min(MEET, t) - len * k / n, s2 = s1 - len / n; if (s2 < 0) break; const f = (1 - k / n) ** 2, [x1, y1] = at(i, s1), [x2, y2] = at(i, s2); for (const [w, a] of [[.022, .13], [.0045, .85]]) { g.strokeStyle = css(c, a * f * on * gone); g.lineWidth = S * w * f + .4; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); } }
    const [x, y] = at(i, Math.min(MEET, t)); glow(x, y, S * .13, c, .6 * on * gone); glow(x, y, S * .022, [255, 255, 255], on * gone);
  });
  if (t > MEET - .25) {
    const hit = Math.exp(-Math.abs(t - MEET) * (t < MEET ? 14 : 2.1)), breathe = 1 + .05 * Math.sin(t * 1.9), stay = born * (1 - out);
    // Amanecer: los cuatro colores detrás de la estrella, que dan paso al del clan
    ORDER.forEach((id, i) => { const a = i * 1.5708 + .62 + t * .16; glow(Math.cos(a) * S * .17, Math.sin(a) * S * .13, S * .42, RGB[id], .17 * stay * (1 - span(t, TURN - .1, TURN + 1.1) * .94)); });
    glow(0, 0, S * .62 * breathe, tint, .2 * stay + (turn ? .5 : 0) * Math.exp(-Math.abs(t - TURN - .42) * 3.4)); glow(0, 0, R * 1.1, RGB.heroes, .5 * hit); glow(0, 0, S * .16, [255, 255, 255], .85 * hit);
    // Destello horizontal, como el de una lente de cine
    g.save(); g.scale(1, .012); glow(0, 0, R * (.5 + .6 * born), mix(tint, [255, 255, 255], .5), .75 * hit + .13 * stay); g.restore();
    const u = Math.max(0, t - MEET); for (const [a, v, z, p] of SPARKS) { const d = S * v * 1.25 * (1 - Math.exp(-u * 1.5)) + S * .03, f = Math.exp(-u * (.55 + p)) * (u > 0 ? 1 : 0); g.fillStyle = css(mix(RGB[ORDER[p * 4 | 0]], [255, 255, 255], .35), f); const q = z * S / 420; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, q, 0, 6.3); g.fill(); }
    g.globalCompositeOperation = 'screen';
    // Los cristales se juntan: es la portada al revés, frenando al final
    const f = 18 * (1 - span(t, MEET - .05, MEET + 1.75)) ** 1.25, i = Math.floor(f), show = born * (1 - turn) * (1 - out), q = S * (.92 + .035 * u) * (1 - (clan === 'heroes' ? span(t, TURN - .2, TURN + 1.2) * .22 : turn * .45));
    if (show > .004) { g.save(); g.rotate(-.5 * Math.exp(-u * 1.5)); for (const [im, a] of [[shards[i], 1 - (f - i)], [shards[i + 1], f - i]]) if (im?.naturalWidth && a > .01) { g.globalAlpha = show * a; g.drawImage(im, -q / 2, -q / 2, q, q); } g.restore(); }
    // El emblema sale de la estrella girando y se queda de frente. La hoja tiene 36 vistas, 6 por fila
    if (turn && sheet?.naturalWidth) { const v = t - TURN, p = 20 * Math.exp(-v * 1.35), n = Math.floor(p), c = sheet.naturalWidth / 6, e = S * (.42 + .32 * (1 - Math.exp(-v * 2.4)) + .01 * v); const al = span(t, TURN + .25, TURN + .9) * (1 - out); for (const [k, a] of [[n, 1 - p + n], [n + 1, p - n]]) { g.globalAlpha = al * a; g.globalCompositeOperation = 'lighter'; g.drawImage(sheet, k % 6 * c, (k / 6 | 0) * c, c, c, -e / 2, -e / 2, e, e); } }
    g.globalAlpha = 1;
  }
}

let running = false;
export async function intro({ name, clan = 'heroes', label }) {
  if (running || still) return; running = true;
  const box = document.createElement('div'); box.id = 'intro'; box.innerHTML = '<canvas aria-hidden="true"></canvas><div class="who"><p></p><span></span></div><button type="button">Saltar</button>';
  const cv = box.firstChild, who = box.children[1], skip = box.lastChild, g = cv.getContext('2d'), back = document.activeElement; who.firstChild.textContent = name; who.lastChild.textContent = label; who.style.setProperty('--c', css(RGB[clan], 1));
  const pic = src => { const i = new Image; i.src = src; return i; }, shards = SHARDS.map(pic), sheet = clan === 'heroes' ? null : pic(`assets/battles/b-clan-${clan}.webp`);
  const size = () => { const d = Math.min(devicePixelRatio || 1, 1.75, 1500 / Math.max(innerWidth, innerHeight)); cv.width = innerWidth * d; cv.height = innerHeight * d; }; document.body.append(box); size(); addEventListener('resize', size); skip.focus({ preventScroll: true });
  await Promise.race([Promise.all([...shards, sheet].filter(Boolean).map(i => i.decode().catch(() => {}))), new Promise(r => setTimeout(r, 2500))]);
  await new Promise(done => {
    let t = 0, last = 0, before = 0, slow = 0, end = false; const quit = () => { if (!end) { end = true; t = Math.max(t, OUT); } };
    const key = e => { if (e.key === 'Escape') quit(); if (e.key === 'Tab') { e.preventDefault(); skip.focus(); } }; box.onclick = quit; addEventListener('keydown', key);
    // Con la pestaña oculta se queda en pausa. Un tirón no se salta la animación, y si el equipo no puede con ella, termina
    const step = now => { t += Math.min(.1, last ? (now - last) / 1000 : 0); last = now; slow = slow * .9 + (t > .5 && now - before > 120 ? .1 : 0); before = now; if (slow > .8) quit(); try { draw(g, cv.width, cv.height, t, clan, shards, sheet); } catch (e) { console.error(e); t = END; } who.style.opacity = span(t, TURN + .35, TURN + 1.3) * (1 - span(t, OUT - .1, OUT + .5)); box.style.opacity = 1 - span(t, OUT + .25, END); skip.style.opacity = span(t, .8, 1.5) * (1 - span(t, OUT - .4, OUT)) * .75; if (t < END) requestAnimationFrame(step); else { removeEventListener('keydown', key); done(); } };
    requestAnimationFrame(step);
  });
  removeEventListener('resize', size); box.remove(); running = false; if (back?.isConnected) back.focus({ preventScroll: true });
}
