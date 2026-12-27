// Recorrido de la primera visita: seis pasos que señalan los botones reales. Sale una vez y se puede repetir desde el pie.
const KEY = 'heroesclans.recorrido', seen = () => { try { return !!localStorage.getItem(KEY); } catch { return true; } };
const visible = el => el && el.getClientRects().length > 0, nav = id => document.querySelector(`#nav [data-to="${id}"]`), more = () => document.querySelector('#more-btn');
export const STEPS = [
  { title: 'Así funciona HeroesClans', text: 'Cuatro clanes compiten a base de hábitos. Te enseño lo básico en cinco pasos.' },
  { at: () => nav('batallas'), title: 'Mira la batalla', text: 'Cada batalla es un reto de hábito que dura unos días. Aquí ves qué hay que hacer y hasta cuándo.' },
  { at: () => nav('pruebas'), title: 'Envía tu prueba', text: 'Cuando se abra la entrega, manda aquí tu captura. Al validarla, cuenta para tu clan.' },
  { at: () => nav('habitos'), title: 'Marca tus hábitos', text: 'Añade los tuyos y márcalos cada día. Así subes de nivel y consigues insignias.' },
  { at: () => nav('clasificacion'), title: 'Sigue la clasificación', text: 'Aquí ves qué clan va por delante y cuántos puntos ha dado cada batalla.', other: 'En «Más» están la clasificación, el calendario, los premios y los clanes.' },
  { at: () => document.querySelector('#me'), title: 'Tu perfil, siempre a mano', text: 'Tu clan, tu nivel y tus batallas están en este botón. Empieza por aquí.' }
];
export function tour(again) {
  if (!again && seen() || document.querySelector('#tour') || document.querySelector('dialog[open]')) return;
  const box = document.createElement('dialog'); box.id = 'tour'; box.setAttribute('aria-labelledby', 'tour-t'); box.setAttribute('aria-describedby', 'tour-p');
  box.innerHTML = '<i class="ring" aria-hidden="true"></i><div class="tip" aria-live="polite"><p class="hint" id="tour-n"></p><h2 id="tour-t"></h2><p id="tour-p"></p><div class="row"><button class="btn" data-next></button><button class="btn soft" data-prev>Atrás</button><button class="link quiet" data-end>Saltar</button></div></div>';
  document.body.append(box); const $ = s => box.querySelector(s), ring = box.firstChild, card = $('.tip'); let i = 0;
  const place = () => {
    const main = STEPS[i].at?.(), el = visible(main) ? main : STEPS[i].at && visible(more()) ? more() : null; $('#tour-p').textContent = el && el !== main && STEPS[i].other || STEPS[i].text;
    const W = innerWidth, H = innerHeight, r = el?.getBoundingClientRect(), c = card.getBoundingClientRect(); box.classList.toggle('mid', !r);
    if (!r) { ring.style.cssText = `left:${W / 2}px;top:${H / 2}px;width:0;height:0`; card.style.cssText = `left:${(W - c.width) / 2}px;top:${(H - c.height) / 2}px`; return; }
    ring.style.cssText = `left:${r.left - 6}px;top:${r.top - 6}px;width:${r.width + 12}px;height:${r.height + 12}px`;
    card.style.cssText = `left:${Math.max(14, Math.min(W - c.width - 14, r.left + r.width / 2 - c.width / 2))}px;top:${r.top < H / 2 ? r.bottom + 24 : r.top - c.height - 24}px`;
  };
  // Al girar el móvil, el menú tarda un momento en recolocarse
  const turn = () => { place(); setTimeout(() => box.isConnected && place(), 700); };
  const paint = () => { const s = STEPS[i], last = i === STEPS.length - 1; $('#tour-n').textContent = i ? `${i} de ${STEPS.length - 1}` : 'Primera visita'; $('#tour-t').textContent = s.title; $('#tour-p').textContent = s.text; $('[data-next]').textContent = i ? last ? 'Empezar' : 'Siguiente' : 'Ver cómo funciona'; $('[data-prev]').hidden = !i; $('[data-end]').hidden = last; place(); $('[data-next]').focus({ preventScroll: true }); };
  const go = d => { i = Math.max(0, i + d); if (i >= STEPS.length) box.close(); else paint(); };
  box.onclick = e => { const b = e.target.closest('button'); if (b) b.dataset.end !== undefined ? box.close() : go(b.dataset.prev !== undefined ? -1 : 1); };
  box.onkeydown = e => { if (e.key === 'ArrowRight' && i < STEPS.length - 1) go(1); if (e.key === 'ArrowLeft') go(-1); };
  box.onclose = () => { try { localStorage.setItem(KEY, '1'); } catch {} removeEventListener('resize', turn); box.remove(); };
  addEventListener('resize', turn); box.showModal(); paint(); document.fonts?.ready.then(() => box.isConnected && place());
}
