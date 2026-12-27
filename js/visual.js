// Todo lo que se mueve: estrellas, secuencia de la portada, objetos de batalla y vidrio líquido.
export const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export function stars(cv) {
  const paint = () => {
    const d = Math.min(devicePixelRatio || 1, 2), w = cv.width = innerWidth * d, h = cv.height = innerHeight * d, x = cv.getContext('2d');
    let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < innerWidth * innerHeight / 5200; i++) {
      x.globalAlpha = .2 + r() * .7; x.fillStyle = ['#fff', '#fff', '#ffd9c4', '#cfd6ff'][r() * 4 | 0];
      x.beginPath(); x.arc(r() * w, r() * h, (r() ** 3 * 1.3 + .35) * d, 0, 7); x.fill();
    }
  };
  paint(); let w = innerWidth; addEventListener('resize', () => { if (innerWidth !== w) { w = innerWidth; paint(); } });
}

// Secuencia de 72 frames prerenderizados. El primero se ve enseguida y el resto entra de menos a más detalle.
const FRAMES = 72, cache = [];
const src = i => `assets/frames/h${String(i).padStart(2, '0')}.webp`;
export function frame(i) {
  return cache[i] ??= new Promise((ok, no) => { const m = new Image(); m.onload = () => { m.ready = true; frame[i] = m; ok(m); }; m.onerror = no; m.src = src(i); });
}
const near = i => { for (let d = 0; d < FRAMES; d++) { if (frame[i - d]) return frame[i - d]; if (frame[i + d]) return frame[i + d]; } };
export function hero(sec, cv, pins, a, b) {
  const x = cv.getContext('2d'); let shown = -1, cur = 0, raf = 0, last = 0;
  const draw = f => {
    const i = Math.floor(f), m = near(i), n = frame[Math.min(i + 1, FRAMES - 1)]; if (!m) return;
    x.globalAlpha = 1; x.drawImage(m, 0, 0, cv.width, cv.height);
    if (n && frame[i] && f > i) { x.globalAlpha = f - i; x.drawImage(n, 0, 0, cv.width, cv.height); }
  };
  const tick = now => {
    const dt = Math.min(now - last, 250); last = now; raf = 0; if (!sec.offsetParent) return;
    const r = sec.getBoundingClientRect(), p = clamp(-r.top / (r.height - innerHeight || 1)), goal = clamp(p / .74) * (FRAMES - 1);
    cur += (goal - cur) * (1 - Math.exp(-dt / 95)); if (Math.abs(goal - cur) < .02) cur = goal;
    if (cur !== shown) { draw(cur); shown = cur; }
    const t = cur / (FRAMES - 1), o1 = clamp(1 - (t - .12) / .2), o2 = clamp((t - .56) / .16);
    a.style.setProperty('--o', o1); a.style.setProperty('--y', (1 - o1) * -46 + 'px'); a.style.visibility = o1 ? 'visible' : 'hidden';
    b.style.setProperty('--o', o2); b.style.setProperty('--y', (1 - o2) * 46 + 'px'); b.style.visibility = o2 ? 'visible' : 'hidden';
    pins.style.setProperty('--o', clamp((t - .86) / .1));
    // al salir, la cámara atraviesa los emblemas
    const out = clamp((p - .86) / .14); sec.style.setProperty('--out', out * out);
    if (cur !== goal) ask();
  };
  const ask = () => { if (!raf) { if (performance.now() - last > 300) last = performance.now(); raf = requestAnimationFrame(tick); } };
  if (still) { frame(0).then(() => draw(0)); return ask; }
  frame(0).then(() => { shown = -1; ask(); });
  (async () => { for (const step of [8, 4, 2, 1]) await Promise.all(Array.from({ length: Math.ceil(FRAMES / step) }, (_, k) => frame(k * step).catch(() => {}))).then(() => { shown = -1; ask(); }); })();
  addEventListener('scroll', ask, { passive: true }); addEventListener('resize', () => { shown = -1; ask(); });
  return ask;
}

// Objeto de batalla: 36 vistas en una hoja de 6 x 6. Gira solo y sigue al puntero.
const live = new Set(); let loop = 0;
const spin = t => { loop = 0; for (const o of live) o(t); if (live.size) loop = requestAnimationFrame(spin); };
const seen = new IntersectionObserver(es => es.forEach(e => { const o = e.target; if (e.isIntersecting && o.isConnected) { o.load?.(); live.add(o.step); loop ||= requestAnimationFrame(spin); } else live.delete(o.step); }));
export function objects(root) {
  // los objetos de una vista que se ha redibujado dejan de animarse
  for (const s of live) if (!s.el.isConnected) { seen.unobserve(s.el); live.delete(s); }
  if (still) return;
  for (const el of root.querySelectorAll('.obj[data-spin]:not([data-ok])')) {
    el.dataset.ok = 1; let img, cv, x, at = 21, aim = null, t0 = 0;
    el.load = () => {
      el.load = null; const m = new Image();
      m.onload = () => { img = m; cv = document.createElement('canvas'); cv.width = cv.height = 400; x = cv.getContext('2d'); el.append(cv); };
      m.src = `assets/battles/b-${el.dataset.spin}.webp`;
    };
    const draw = (k, o) => { x.globalAlpha = o; x.drawImage(img, k % 6 * 400, (k / 6 | 0) * 400, 400, 400, 0, 0, 400, 400); };
    el.step = t => {
      if (!img) return; t0 ||= t;
      if (el.dataset.spin === 'fragmentos') { // bucle continuo
        const u = ((t - t0) / 230 + (aim ?? 0)) % 36, i = Math.floor(u); draw(i, 1); draw((i + 1) % 36, u - i); return;
      }
      const goal = aim ?? 17.5 + 17.5 * Math.sin((t - t0) / 3400 + .2); at += (goal - at) * .07;
      const i = clamp(Math.floor(at), 0, 34); draw(i, 1); draw(i + 1, clamp(at - i));
    };
    el.step.el = el;
    if (el.dataset.spin !== 'fragmentos') el.onpointermove = e => { const r = el.getBoundingClientRect(); aim = clamp((e.clientX - r.left) / r.width) * 35; };
    el.onpointerleave = el.onpointercancel = () => { aim = null; };
    seen.observe(el);
  }
}

export function parallax() {
  if (still) return () => {};
  let q = 0; const run = () => { q = 0; document.querySelectorAll('.dawn .art').forEach(a => { if (!a.offsetParent) return; const r = a.parentElement.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) a.style.transform = `translate3d(0,${((r.top + r.height / 2) / innerHeight - .5) * -9}%,0)`; }); };
  const ask = () => { q ||= requestAnimationFrame(run); }; addEventListener('scroll', ask, { passive: true }); return ask;
}

// Vidrio líquido: un mapa de desplazamiento dobla el fondo en los bordes de la pieza. Solo Chromium lo admite en backdrop-filter.
export function liquid(el, id) {
  if (!navigator.userAgentData?.brands?.some(b => b.brand === 'Chromium')) return;
  const make = () => {
    const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight); if (!w || !h) return;
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), d = x.createImageData(w, h), r = Math.min(h / 2, 28), edge = Math.min(h / 2.4, 20);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const cx = clamp(i, r, w - r), cy = clamp(j, r, h - r), dx = i - cx, dy = j - cy, l = Math.hypot(dx, dy) || 1, inside = r - l, k = (1 - clamp(inside / edge)) ** 2, p = (j * w + i) * 4;
      d.data[p] = 128 - dx / l * k * 127; d.data[p + 1] = 128 - dy / l * k * 127; d.data[p + 2] = 128; d.data[p + 3] = 255;
    }
    x.putImageData(d, 0, 0);
    let f = document.getElementById(id); if (!f) { f = document.createElementNS('http://www.w3.org/2000/svg', 'filter'); f.id = id; document.getElementById('lenses').append(f); }
    f.setAttribute('color-interpolation-filters', 'sRGB'); for (const [k, v] of [['x', 0], ['y', 0], ['width', w], ['height', h], ['filterUnits', 'userSpaceOnUse'], ['primitiveUnits', 'userSpaceOnUse']]) f.setAttribute(k, v);
    f.innerHTML = `<feImage href="${c.toDataURL()}" x="0" y="0" width="${w}" height="${h}" result="m"/><feDisplacementMap in="SourceGraphic" in2="m" scale="46" xChannelSelector="R" yChannelSelector="G"/>`;
    el.style.backdropFilter = `url(#${id}) blur(3px) saturate(1.7) brightness(.8)`;
  };
  new ResizeObserver(make).observe(el);
}

// Gota del menú: cada borde sigue al destino con su propio muelle, así se estira al viajar y rebota al llegar.
export function pill(nav) {
  const el = document.createElement('i'); el.className = 'pill'; nav.prepend(el);
  const S = { l: 0, r: 0, vl: 0, vr: 0 }; let to = null, raf = 0, last = 0, live = false;
  const rect = a => ({ l: a.offsetLeft, r: a.offsetLeft + a.offsetWidth, t: a.offsetTop, h: a.offsetHeight });
  const put = () => { const w = S.r - S.l, sq = clamp((Math.abs(S.vl) + Math.abs(S.vr)) / 5200, 0, .26); el.style.width = w + 'px'; el.style.transform = `translateX(${S.l}px) scaleY(${1 - sq})`; };
  const step = now => {
    let dt = Math.min((now - last) / 1000, .034); last = now; const right = to.l > S.l;
    for (let k = 0; k < 2; k++) for (const [p, v, stiff] of [['l', 'vl', right ? 210 : 460], ['r', 'vr', right ? 460 : 210]]) { S[v] += ((to[p] - S[p]) * stiff - S[v] * 25) * dt / 2; S[p] += S[v] * dt / 2; }
    put(); if (Math.abs(to.l - S.l) + Math.abs(to.r - S.r) + Math.abs(S.vl) + Math.abs(S.vr) > .6) raf = requestAnimationFrame(step); else { Object.assign(S, { l: to.l, r: to.r, vl: 0, vr: 0 }); put(); raf = 0; }
  };
  const go = (a, snap) => {
    nav.querySelectorAll('.near').forEach(x => x.classList.remove('near')); if (!a?.offsetWidth) { el.style.opacity = 0; live = false; return; }
    a.classList.add('near'); to = rect(a); el.style.opacity = 1; el.style.top = to.t + 'px'; el.style.height = to.h + 'px';
    if (snap || !live || still) { live = true; Object.assign(S, { l: to.l, r: to.r, vl: 0, vr: 0 }); put(); return; }
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); }
  };
  const home = snap => go(nav.querySelector('[aria-current]'), snap === true);
  nav.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') { const a = e.target.closest('a,button'); if (a) go(a); } });
  nav.addEventListener('pointerleave', () => home()); nav.addEventListener('focusin', e => go(e.target.closest('a,button'))); nav.addEventListener('focusout', () => home());
  nav.addEventListener('pointerdown', () => nav.classList.add('press')); addEventListener('pointerup', () => nav.classList.remove('press')); addEventListener('pointercancel', () => nav.classList.remove('press'));
  new ResizeObserver(() => home(true)).observe(nav); document.fonts?.ready.then(() => home(true));
  return home;
}

// Inercia para la rueda del ratón. Trackpad, táctil y teclado conservan su desplazamiento nativo.
export function glide() {
  if (still || !matchMedia('(pointer:fine)').matches) return () => {};
  let to = 0, at = 0, raf = 0, last = 0; const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  const step = now => { const dt = Math.min(now - last, 60); last = now; at += (to - at) * (1 - Math.exp(-dt / 130)); if (Math.abs(to - at) < .6) { scrollTo(0, to); raf = 0; return; } scrollTo(0, at); raf = requestAnimationFrame(step); };
  addEventListener('wheel', e => {
    if (e.defaultPrevented || e.ctrlKey || e.shiftKey || document.querySelector('dialog[open]')) return;
    const d = e.deltaMode === 1 ? e.deltaY * 34 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY; if (!e.deltaMode && Math.abs(d) < 60) { stop(); return; }
    if (e.target.closest?.('textarea,select')) return;
    e.preventDefault(); if (!raf) { at = to = scrollY; last = performance.now(); raf = requestAnimationFrame(step); }
    to = clamp(to + d * 1.15, 0, document.documentElement.scrollHeight - innerHeight);
  }, { passive: false });
  addEventListener('keydown', stop); addEventListener('pointerdown', stop); return stop;
}
