// Vídeos de anuncios y resultados. Empiezan solos y en silencio al llegar a ellos; el sonido lo pone quien mira.
import { still } from './visual.js';
export const player = (name, label) => `<div class="film" data-name="${name}"><video muted playsinline preload="none" aria-label="${label}"></video><div class="keys"><button class="btn soft" data-again hidden>Ver otra vez</button><button class="btn soft" data-sound aria-pressed="false">Ver con sonido</button></div></div>`;
export function players(root) {
  for (const el of root.querySelectorAll('.film:not([data-ok])')) {
    el.dataset.ok = 1; const v = el.querySelector('video'), again = el.querySelector('[data-again]'), snd = el.querySelector('[data-sound]'), src = 'assets/videos/' + el.dataset.name + (innerWidth < 700 ? '-vertical' : ''); let hold = still; v.poster = src + '.webp';
    const play = () => { if (!v.src) v.src = src + '.mp4'; again.hidden = true; return v.play().catch(() => { again.hidden = false; }); }, label = () => { snd.textContent = v.muted ? 'Ver con sonido' : 'Quitar sonido'; snd.setAttribute('aria-pressed', !v.muted); };
    if (still) { again.textContent = 'Reproducir'; again.hidden = false; }
    again.onclick = () => { hold = false; v.currentTime = 0; play(); }; v.onended = () => { hold = true; again.textContent = 'Ver otra vez'; again.hidden = false; }; v.onerror = () => { el.hidden = true; };
    snd.onclick = () => { v.muted = !v.muted; label(); if (!v.muted) { document.querySelectorAll('.film video').forEach(o => o !== v && o.pause()); hold = false; v.currentTime = 0; play(); } };
    new IntersectionObserver(([e], io) => { if (!el.isConnected) { v.pause(); return io.disconnect(); } if (e.isIntersecting) { if (!hold) play(); } else v.pause(); }, { threshold: .35 }).observe(el);
  }
}
