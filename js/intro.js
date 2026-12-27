// Intro: cuatro luces, una por clan, viajan hasta encontrarse y los cristales encajan en la estrella de HeroesClans.
// De ella nace el emblema del clan de quien entra. El cristal está en crystal.js y la música en score.js.
// Cada fotograma depende solo del tiempo, así que se puede parar en cualquiera.
import { still } from './visual.js'; import { crystal } from './crystal.js'; import { score, sound, MEET, LOCK, TURN, OUT, END } from './score.js';
export { END };
const RGB = { sirius: [43, 255, 164], arturo: [255, 232, 58], vega: [92, 141, 255], antares: [255, 154, 219], heroes: [255, 214, 190] }, ORDER = ['sirius', 'antares', 'arturo', 'vega'];
const SHARDS = Array.from({ length: 19 }, (_, i) => `assets/frames/h${String(i * 2).padStart(2, '0')}.webp`); // de estrella entera a cristales sueltos
const clamp = x => Math.max(0, Math.min(1, x)), soft = x => { x = clamp(x); return x * x * (3 - 2 * x); }, span = (t, a, b) => soft((t - a) / (b - a)), mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), css = (c, a) => `rgba(${c.map(Math.round)},${a})`;
const rnd = (() => { let s = 7; return () => (s = s * 16807 % 2147483647) / 2147483647; })();
const DUST = Array.from({ length: 170 }, () => [rnd() * 6.283, .12 + rnd() * .95, .4 + rnd() * 1.2, rnd()]), SPARKS = Array.from({ length: 90 }, () => [rnd() * 6.283, .1 + rnd() ** 2 * .75, .5 + rnd() * 1.5, rnd()]);

export function draw(g, W, H, t, clan, gem, pics, sharp = 1) {
  const R = Math.hypot(W, H) / 2, S = Math.min(W, H), born = span(t, MEET - .1, MEET + .7), turn = clan === 'heroes' ? 0 : span(t, TURN, TURN + 1), out = span(t, OUT, END - .15), tint = mix(RGB.heroes, RGB[clan], span(t, TURN - .1, TURN + 1.1));
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.translate(W / 2, H * .45); g.globalCompositeOperation = 'lighter';
  const glow = (x, y, r, c, a) => { if (a <= .003 || r <= 0) return; const l = g.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, css(c, a)); l.addColorStop(.25, css(c, a * .42)); l.addColorStop(1, css(c, 0)); g.fillStyle = l; g.fillRect(x - r, y - r, r * 2, r * 2); };
  // Polvo: la gravedad lo acerca y el encuentro lo empuja
  const pull = 1 - .22 * span(t, 0, MEET) + .4 * (1 - Math.exp(-Math.max(0, t - MEET) * 1.1));
  for (const [a, r, z, p] of DUST) { const b = a + t * .025, d = r * R * pull; g.fillStyle = css([225, 220, 255], (.18 + .4 * p) * (.7 + .3 * Math.sin(t * 1.6 + p * 20))); const q = z * S / 640; g.fillRect(Math.cos(b) * d - q / 2, Math.sin(b) * d - q / 2, q, q); }
  // Las cuatro luces y su estela
  const at = (i, s) => { const k = clamp(s / MEET), e = k * k * (1.9 - .9 * k), d = R * .86 * (1 - e), a = i * 1.5708 + .62 + e * 3.3; return [Math.cos(a) * d, Math.sin(a) * d * (.62 + .38 * Math.min(1, H / W))]; };
  if (t > 0 && t < MEET + .5) ORDER.forEach((id, i) => {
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
    if (gem) {
      const v = t - TURN, solo = clan === 'heroes', z = 1.5, size = S * z * (solo ? 1 - .22 * span(t, TURN - .3, TURN + 1.3) : 1), spin = Math.exp(-Math.max(0, u) * 1.15);
      const im = gem.draw(Math.min(1250, S * z) * sharp, z, { uJoin: clamp((t - MEET + .12) / (LOCK - MEET + .12)), uBreak: solo ? 0 : clamp(v / 1.05) * 1.2, uYaw: -1.5 * spin + .34 * Math.sin((t - MEET) * .95), uPitch: .16 + .5 * spin, uRoll: -.7 * spin, uGlow: .9 + 1.5 * Math.exp(-Math.abs(t - LOCK) * 5) + (solo ? 0 : 2 * span(t, TURN - .35, TURN + .2)), uT: t },
        !solo && v > .12 ? { uSize: .86 * (1 - Math.exp(-(v - .12) * 3.6)) * (1 + .012 * v), uYaw: 7.2 * Math.exp(-v * 1.55) - .42 + .2 * v, uPitch: .15 + .3 * Math.exp(-v * 1.4), uRoll: -.5 * Math.exp(-v * 1.8), uAlpha: span(v, .12, .4), uHot: 1.6 * Math.exp(-(v - .12) * 3.4), uT: v } : null);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = span(t, MEET - .1, MEET + .12) * (1 - out); g.drawImage(im, -size / 2, -size / 2, size, size);
      // Destello al encajar, por delante del cristal
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1; const lock = Math.exp(-Math.abs(t - LOCK) * (t < LOCK ? 16 : 5)); glow(0, 0, S * .3, [255, 240, 230], .38 * lock + .8 * hit); if (!solo) glow(0, 0, S * .3, [255, 255, 255], .75 * Math.exp(-Math.abs(v - .2) * 7));
    } else if (pics) {
    // Los cristales se juntan: es la portada al revés, frenando al final
    const f = 18 * (1 - span(t, MEET - .05, MEET + 1.75)) ** 1.25, i = Math.floor(f), show = born * (1 - turn) * (1 - out), q = S * (.92 + .035 * u) * (1 - (clan === 'heroes' ? span(t, TURN - .2, TURN + 1.2) * .22 : turn * .45));
    if (show > .004) { g.save(); g.rotate(-.5 * Math.exp(-u * 1.5)); for (const [im, a] of [[pics.shards[i], 1 - (f - i)], [pics.shards[i + 1], f - i]]) if (im?.naturalWidth && a > .01) { g.globalAlpha = show * a; g.drawImage(im, -q / 2, -q / 2, q, q); } g.restore(); }
    // El emblema sale de la estrella girando y se queda de frente. La hoja tiene 36 vistas, 6 por fila
    if (turn && pics.sheet?.naturalWidth) { const v = t - TURN, p = 20 * Math.exp(-v * 1.35), n = Math.floor(p), c = pics.sheet.naturalWidth / 6, e = S * (.42 + .32 * (1 - Math.exp(-v * 2.4)) + .01 * v); const al = span(t, TURN + .25, TURN + .9) * (1 - out); for (const [k, a] of [[n, 1 - p + n], [n + 1, p - n]]) { g.globalAlpha = al * a; g.globalCompositeOperation = 'lighter'; g.drawImage(pics.sheet, k % 6 * c, (k / 6 | 0) * c, c, c, -e / 2, -e / 2, e, e); } }
    }
    g.globalAlpha = 1;
  }
}

let running = false;
export async function intro({ name, clan = 'heroes', label }) {
  const open = () => document.documentElement.classList.remove('opening'); if (running || still) return open(); running = true;
  const box = document.createElement('div'); box.id = 'intro'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Intro de HeroesClans'); box.innerHTML = '<canvas aria-hidden="true"></canvas><div class="who"><p></p><span></span></div><button type="button">Saltar</button>';
  const cv = box.firstChild, who = box.children[1], skip = box.lastChild, g = cv.getContext('2d'), back = document.activeElement; who.firstChild.textContent = name; who.lastChild.textContent = label; who.style.setProperty('--c', css(RGB[clan], 1));
  const size = () => { const d = Math.min(devicePixelRatio || 1, 1.75, 1500 / Math.max(innerWidth, innerHeight)); cv.width = innerWidth * d; cv.height = innerHeight * d; }; document.body.append(box); size(); open(); addEventListener('resize', size); box.onwheel = e => e.preventDefault();
  let t = 0, end = false, started = false, snd = null, vol = null, zero = 0, go = () => {}; const wait = f => new Promise(ok => { go = ok; f?.(); });
  const quit = () => { if (end) return; end = true; if (!started) t = END; else t = Math.max(t, OUT); go(); if (vol) { const a = snd.ac.currentTime; vol.gain.cancelScheduledValues(a); vol.gain.setValueAtTime(vol.gain.value, a); vol.gain.linearRampToValueAtTime(0, a + .7); } };
  const key = e => { if (e.key === 'Escape') quit(); if (e.key === 'Tab') { e.preventDefault(); const b = [...box.querySelectorAll('button')]; b[(b.indexOf(document.activeElement) + (e.shiftKey ? -1 : 1) + b.length) % b.length].focus(); } }; addEventListener('keydown', key); skip.onclick = e => { e.stopPropagation(); quit(); };
  const sleep = () => snd && (document.hidden ? snd.ac.suspend() : snd.ac.resume()); let gem = null, pics = null;
  try {
    const pic = src => { const i = new Image; i.src = src; return i; }, load = a => Promise.race([Promise.all(a.map(i => i.decode().catch(() => {}))), new Promise(r => setTimeout(r, 2500))]);
    const heard = sound().catch(() => null), logo = clan === 'heroes' ? null : pic(`assets/logos/${clan}-transparent.webp`); if (logo) await load([logo]);
    try { gem = crystal(RGB[clan], logo?.naturalWidth ? logo : null); gem?.draw(64, 1.5, { uJoin: 0, uBreak: 0 }, { uSize: .5, uAlpha: 1 }); } catch (e) { console.warn(e); gem = null; }
    if (!gem) { pics = { shards: SHARDS.map(pic), sheet: clan === 'heroes' ? null : pic(`assets/battles/b-clan-${clan}.webp`) }; await load([...pics.shards, pics.sheet].filter(Boolean)); }
    if (document.hidden) await wait(() => document.addEventListener('visibilitychange', go, { once: true })); snd = await heard; if (snd && !snd.ready) snd.ready = await snd.wake();
    // El navegador no deja sonar nada hasta que se toca la página. En ese caso se espera a ese toque, y así siempre hay sonido
    if (snd && !snd.ready && !end) {
      const gate = document.createElement('div'); gate.className = 'gate'; gate.innerHTML = '<img src="assets/logos/heroes.webp" alt=""><button type="button">Entrar</button>'; box.insertBefore(gate, skip); skip.style.opacity = .75; draw(g, cv.width, cv.height, -1, clan); gate.lastChild.focus({ preventScroll: true });
      await wait(() => { box.onclick = go; }); if (!end) await snd.wake(); gate.classList.add('go'); setTimeout(() => gate.remove(), 500);
    }
    box.onclick = quit; skip.focus({ preventScroll: true }); document.addEventListener('visibilitychange', sleep);
    if (!end) { started = true; if (snd?.ac.state === 'running') { zero = snd.ac.currentTime + .08; vol = score(snd.ac, clan, zero); } }
    await new Promise(done => {
      let last = 0, slow = 0, mean = 16, sharp = 1;
      // La imagen sigue al reloj de la música. Con la pestaña oculta paran las dos. Si el equipo va justo baja la definición, y si no puede, termina
      const step = now => {
        const dt = last ? (now - last) / 1000 : 0; last = now; t += Math.min(.1, dt); if (vol && !end) { const real = snd.ac.currentTime - zero; if (Math.abs(real - t) > .07) t = Math.max(0, real); }
        if (t > .5 && dt < .5) { mean = mean * .93 + dt * 70; if (mean > 42) { sharp = Math.max(.6, sharp * .85); mean = 16; } slow = slow * .9 + (dt > .12 ? .1 : 0); if (slow > .8) quit(); }
        try { if (t < END) draw(g, cv.width, cv.height, t, clan, gem, pics, sharp); } catch (e) { console.error(e); t = END; }
        who.style.opacity = span(t, TURN + .55, TURN + 1.4) * (1 - span(t, OUT - .1, OUT + .5)); box.style.opacity = 1 - span(t, OUT + .25, END); skip.style.opacity = span(t, .8, 1.5) * (1 - span(t, OUT - .4, OUT)) * .75; if (t < END) requestAnimationFrame(step); else done();
      };
      requestAnimationFrame(step);
    });
  } finally {
    removeEventListener('resize', size); removeEventListener('keydown', key); document.removeEventListener('visibilitychange', sleep); box.remove(); gem?.end(); if (snd) setTimeout(() => snd.ac.close().catch(() => {}), 1600); running = false; if (back?.isConnected) back.focus({ preventScroll: true });
  }
}
