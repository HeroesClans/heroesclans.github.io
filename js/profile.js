// Pantallas de Hábitos y Mi perfil
import { esc, dayIn, dateRange, ledFor } from './core.js';
import * as H from './habits.js'; import * as store from './store.js'; import { still, objects } from './visual.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.6 4.6L19 7.4"/></svg>';
const long = d => { const t = new Date(d + 'T12:00:00Z').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }); return t[0].toUpperCase() + t.slice(1); };
const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);

export function profile({ season, battles, clans, table, left, em, obj, acc, welcome }) {
  const N = battles.length, me = () => store.get(), neutral = () => !!acc.person()?.neutral, clan = id => clans.find(c => c.id === id);
  const today = (s = me()) => dayIn(s?.tz || Intl.DateTimeFormat().resolvedOptions().timeZone, new Date(Date.now() + (s?.skew || 0) * 864e5));
  let pick = 0, view = null;

  const join = acc.on ? '<form class="glass panel join" id="enter" novalidate></form>' : `<form class="glass panel join" id="join" novalidate><h2>Crea tu perfil de prueba</h2><div class="field"><label for="j-name">Nombre en Skool</label><input id="j-name" maxlength="40" autocomplete="nickname" aria-describedby="j-err"><p class="err" id="j-err" role="alert"></p></div><button class="btn wide">Empezar</button><p class="hint">Se guarda solo en este navegador. No pide correo ni contraseña.</p></form>`;
  const wireJoin = () => { const a = view && $(`[data-view=${view}] #enter`); if (a) acc.mount(a); const f = $('#join'); if (!f) return; f.onsubmit = e => { e.preventDefault(); const name = $('#j-name').value.trim(); if (!name) { $('#j-err').textContent = 'Escribe tu nombre para empezar.'; $('#j-name').focus(); return; }
    // en la web real el clan llegará del formulario de asignación; aquí se reparte al azar
    store.start(H.create({ id: crypto.randomUUID(), name, clan: clans[Math.random() * clans.length | 0].id, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, season: season.season })); }; };

  const week = (s, t) => { const m = H.monday(t); return `<div class="week">${H.DIAS.map((l, i) => { const d = H.addDays(m, i), p = H.planned(s, d).length, c = H.doneOn(s, d).length; return `<div class="wd ${d === t ? 'now' : ''} ${p && c === p ? 'full' : ''} ${p ? '' : 'rest'}" style="--p:${p ? c / p : 0}"><span>${l}</span><i>${p && c === p ? TICK : +d.slice(8)}</i><small class="sr">${p ? `${c} de ${p}` : 'descanso'}</small></div>`; }).join('')}</div>`; };

  function habitos() {
    const s = me();
    if (!s) return `<div class="wrap page live"><div><h1>Un hábito al día</h1><p class="lead">Marca lo que cumples, suma experiencia y mantén el ritmo entre batallas.</p>${join}</div>${obj('fragmentos', 1)}</div>`;
    const t = today(s), d = H.addDays(t, -pick), plan = H.planned(s, d), done = H.doneOn(s, d), rest = s.habits.filter(h => !(h.archived && h.archived <= t) && !plan.includes(h)), lv = H.level(H.totalXp(s, t, N)), st = H.streak(s, t);
    const row = h => { const on = done.includes(h.id); return `<li class="habit ${on ? 'on' : ''}"><button class="mark" data-mark="${h.id}" role="checkbox" aria-checked="${on}"><i>${TICK}</i><span>${esc(h.name)}</span></button><button class="edit" data-edit="${h.id}" aria-label="Editar ${esc(h.name)}">···</button></li>`; };
    return `<div class="wrap page"><div class="today"><div class="ring" style="--p:${plan.length ? done.length / plan.length : 0}"><svg viewBox="0 0 200 200" aria-hidden="true"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ffd3b6"/><stop offset="1" stop-color="#ff7a4c"/></linearGradient></defs><circle cx="100" cy="100" r="86"/><circle class="val" cx="100" cy="100" r="86" pathLength="1"/></svg><div><b>${done.length}<small>/${plan.length}</small></b><span>${plan.length && done.length === plan.length ? 'Día completo' : plan.length ? 'hechos' : 'Descanso'}</span></div></div>
      <div class="stackd"><div class="seg" role="group" aria-label="Día"><button data-day="1" aria-pressed="${pick === 1}">Ayer</button><button data-day="0" aria-pressed="${pick === 0}">Hoy</button></div><h1>${long(d)}</h1>${week(s, t)}<p class="lead">${st ? `Llevas ${plural(st, 'día completo seguido', 'días completos seguidos')}.` : 'Completa el día para empezar una racha.'} Nivel ${lv.n}, a ${lv.to - H.totalXp(s, t, N)} XP del siguiente.</p>${store.offline() ? '<p class="hint" role="status">Sin conexión. Se guardará en tu cuenta cuando vuelva.</p>' : ''}</div></div>
      <div class="band" style="padding-bottom:0"><div class="head split"><h2>${pick ? 'Lo de ayer' : 'Lo de hoy'}</h2><button class="btn" data-new>Añadir hábito</button></div>
      ${plan.length ? `<ul class="plain habits">${plan.map(row).join('')}</ul>` : s.habits.length ? '<p class="lead">No hay nada previsto. Los descansos no cortan la racha.</p>' : `<div class="ideas">${H.IDEAS.map(([n, f]) => `<button data-idea="${n}">${obj(f)}<b>${n}</b></button>`).join('')}</div>`}
      ${rest.length ? `<h3 style="margin:42px 0 14px">Otros días</h3><ul class="plain habits off">${rest.map(h => { const days = h.plan.at(-1).days; return `<li class="habit"><span>${esc(h.name)}<small>${h.archived ? 'Archivado' : days.length ? days.map(i => H.DIAS[i]).join(' ') : 'En pausa'}</small></span><button class="edit" data-edit="${h.id}" aria-label="Editar ${esc(h.name)}">···</button></li>`; }).join('')}</ul>` : ''}</div></div>`;
  }

  // Si optas a fragmentos se sabe solo: clan y batallas validadas del perfil
  const status = s => {
    if (neutral()) return '<h3 class="verdict">No optas a fragmentos</h3><p class="lead">Administras la web y no tienes clan.</p>';
    const played = H.seasonBattles(s).length, now = s.season === season.season, r = now && table.find(x => x.id === s.clan), e = H.eligible(played, r?.place, now ? left : N), name = clan(s.clan).name;
    const say = e.ok ? 'Optas a fragmentos' : !e.enough ? `Te ${H.MIN_BATALLAS - played === 1 ? 'falta una batalla' : 'faltan dos batallas'}` : e.first ? `Vas en camino con ${name}` : e.open ? 'Cumples el mínimo' : 'Esta temporada ganó otro clan';
    return `<h3 class="verdict">${say}</h3><ul class="plain conds"><li class="${e.enough ? 'ok' : ''}"><i>${TICK}</i><span>Al menos dos batallas<small>${plural(played, 'batalla validada', 'batallas validadas')}</small></span></li><li class="${e.first ? 'ok' : ''}"><i>${TICK}</i><span>Que gane ${name}<small>${r ? `${r.place}.º con ${r.points} puntos${left ? ', queda ' + plural(left, 'batalla', 'batallas') : ''}` : 'La temporada no ha empezado'}</small></span></li></ul>`;
  };

  const heat = (s, t) => { const from = H.addDays(H.monday(t), -77); return `<div class="heat" role="img" aria-label="Actividad de las últimas doce semanas">${Array.from({ length: 84 }, (_, i) => { const d = H.addDays(from, i), p = H.planned(s, d).length, c = H.doneOn(s, d).length; return `<i class="${d > t ? 'fut' : d === t ? 'now' : ''}" style="--p:${p ? c / p : 0}" title="${dateRange(d)}: ${p ? `${c} de ${p}` : 'sin hábitos previstos'}"></i>`; }).join('')}</div>`; };

  function perfil() {
    const s = me();
    if (!s) return `<div class="wrap page live"><div><h1>Mi perfil</h1><p class="lead">Tu clan, tu nivel y tus batallas en un solo sitio. Al entrar, la web ya sabe quién eres y no te lo vuelve a preguntar.</p>${join}</div>${obj('fragmentos', 1)}</div>`;
    const t = today(s), xp = H.totalXp(s, t, N), lv = H.level(xp), B = H.badges(s, t, N), c = neutral() ? { id: 'heroes', name: 'Sin clan' } : clan(s.clan), shown = B.filter(b => b.times && s.show.includes(b.id));
    const marks = Object.keys(s.done).reduce((n, d) => n + H.doneOn(s, d).length, 0);
    return `<div class="wrap page"><div class="live id ${c.id}"><div>${neutral() ? em('heroes') : obj('clan-' + s.clan, 1)}</div><div><p class="kick" style="color:var(--c)">${acc.person()?.admin ? 'Administrador' + (acc.person().lider ? ' y líder de ' + c.name : '') : acc.person()?.lider ? 'Líder de ' + c.name : c.name}</p><h1>${esc(s.alias)}</h1><div class="lvl"><div><b>Nivel ${lv.n}</b><span>${xp.toLocaleString('es-ES')} XP</span></div><div class="bar" style="--p:${lv.part}"><i></i></div><p class="hint">Faltan ${lv.to - xp} XP para el nivel ${lv.n + 1}.</p>${acc.person()?.temporadas ? `<p class="led">${ledFor(acc.person().temporadas)}</p>` : ''}${acc.person()?.lider ? '<p><a class="link" href="#heroes">Ver cómo va tu equipo</a></p>' : ''}${acc.person()?.hasta ? `<p class="hint">Tu acceso termina el ${dateRange(acc.person().hasta)}.</p>` : ''}</div>
      <dl class="nums"><div><dt>Racha</dt><dd>${H.streak(s, t)}</dd></div><div><dt>Hábitos</dt><dd>${marks}</dd></div><div><dt>Batallas</dt><dd>${Object.keys(s.battles).length}</dd></div></dl></div></div>
      <div class="band two-up"><div><div class="head"><h2>Actividad</h2></div>${heat(s, t)}<p class="hint">Últimas doce semanas. Solo la ves tú.</p><p class="row" style="margin-top:20px"><a class="btn" href="#habitos">Marcar lo de hoy</a></p></div><div><div class="head"><h2>Fragmentos</h2></div>${status(s)}</div></div>
      <div class="head"><h2>Insignias</h2><p class="lead">Llegan solas. Tú decides cuáles se ven en Héroes.</p></div><ul class="plain medals">${B.map(b => `<li class="${b.times ? 'got' : ''}"><div class="medal" data-b="${b.id}" style="--p:${b.now / b.goal}"><i></i></div><h3>${b.name}${b.times > 1 ? ` ×${b.times}` : ''}</h3><p>${b.cond}.</p>${b.times ? `<label class="sw"><input type="checkbox" data-show="${b.id}" ${s.show.includes(b.id) ? 'checked' : ''}><span></span>Mostrar en Héroes</label>` : `<p class="prog"><b>${b.now} de ${b.goal}</b>${b.xp ? ` · ${b.xp} XP` : ''}</p>`}</li>`).join('')}</ul>
      <div class="band two-up" style="padding-bottom:0"><form class="stackd" id="set" novalidate><h2>Ajustes</h2>${acc.on ? '' : `<div class="field"><label for="s-alias">Alias público</label><input id="s-alias" maxlength="30" value="${esc(s.alias)}"></div>`}<div class="field"><label for="s-tz">Zona horaria</label><select id="s-tz">${[...new Set([s.tz, 'Europe/Madrid', 'Atlantic/Canary', 'America/Mexico_City', 'America/Bogota', 'America/Lima', 'America/Caracas', 'America/Santiago', 'America/Argentina/Buenos_Aires', 'America/New_York'])].map(z => `<option ${z === s.tz ? 'selected' : ''} value="${z}">${z.split('/').pop().replaceAll('_', ' ')}</option>`).join('')}</select></div><p class="row"><button class="btn">Guardar</button><button type="button" class="btn soft" id="out">${acc.on ? 'Cerrar sesión' : 'Borrar el perfil de prueba'}</button></p>${acc.on ? '<p><button type="button" class="link quiet" id="again">Volver a ver la intro</button></p>' : ''}</form>
      <div class="stackd"><h2>Lo que ven los demás</h2><div class="glass panel public ${c.id}">${em(c.id)}<div><b>${esc(s.alias)}</b><span>${acc.person()?.lider ? 'Líder de ' : ''}${c.name}, nivel ${lv.n}</span>${acc.person()?.temporadas ? `<p class="led">${ledFor(acc.person().temporadas)}</p>` : ''}${shown.length ? `<p>${shown.map(b => b.name).join(', ')}</p>` : '<p>Ninguna insignia visible</p>'}</div></div><p class="hint">${neutral() ? 'No sales en ninguna clasificación. ' : ''}Tus hábitos, registros y pruebas son siempre privados.</p></div></div>
      ${acc.on ? '' : `<details class="lab"><summary>Controles de prueba</summary><p class="hint">Para ver qué pasa sin esperar. No existirán en la web real.</p><p class="row"><button class="btn soft" data-lab="day">Avanzar un día</button><button class="btn soft" data-lab="battle" ${H.seasonBattles(s).length >= N ? 'disabled' : ''}>Validar una batalla</button><button class="btn soft" data-lab="clan">Cambiar de clan</button><button class="btn soft" data-lab="season">Empezar temporada ${s.season + 1}</button></p><p class="hint">Hoy es ${long(t).toLowerCase()}. Temporada ${s.season}.</p></details>`}</div>`;
  }

  // Alta y edición de un hábito
  const dlg = $('#habit'), days = () => $$('#h-days :checked').map(i => +i.value);
  function edit(id, name = '') {
    const s = me(), h = s.habits.find(x => x.id === id), on = h ? (h.plan.at(-1).days.length ? h.plan.at(-1).days : [0, 1, 2, 3, 4, 5, 6]) : [0, 1, 2, 3, 4], paused = h && !h.plan.at(-1).days.length;
    dlg.innerHTML = `<form method="dialog" id="hf" novalidate><h2>${h ? 'Editar hábito' : 'Nuevo hábito'}</h2><div class="field"><label for="h-name">Nombre</label><input id="h-name" maxlength="40" autocomplete="off" value="${esc(h?.name || name)}"><p class="err" id="h-err" role="alert"></p></div>${h ? '' : `<div class="chips small">${H.IDEAS.map(i => `<button type="button" data-fill="${i[0]}">${i[0]}</button>`).join('')}</div>`}<fieldset><legend>Días</legend><div class="daypick" id="h-days">${H.DIAS.map((l, i) => `<label><input type="checkbox" value="${i}" ${on.includes(i) ? 'checked' : ''} aria-label="${['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'][i]}"><span>${l}</span></label>`).join('')}</div><p class="hint">Los días sin marcar son descanso.${h && h.created !== today(s) ? ' El cambio vale desde mañana.' : ''}</p></fieldset><button class="btn wide" value="ok">${paused ? 'Reanudar' : h ? 'Guardar' : 'Crear hábito'}</button>${h ? `<div class="row"><button type="button" class="btn soft" data-do="pause" ${paused ? 'disabled' : ''}>Pausar</button><button type="button" class="btn soft" data-do="archive">Archivar</button></div>` : ''}<button type="button" class="link quiet" data-do="close">Cancelar</button></form>`;
    dlg.onclick = e => { const f = e.target.closest('[data-fill]'), a = e.target.closest('[data-do]')?.dataset.do; if (f) { $('#h-name').value = f.dataset.fill; $('#h-err').textContent = ''; } if (a) { if (a === 'pause') store.apply({ t: 'plan', id, days: [], on: today() }); if (a === 'archive') store.apply({ t: 'archive', id, on: today() }); dlg.close(); } if (e.target === dlg) dlg.close(); };
    $('#hf').onsubmit = e => { const n = $('#h-name').value.trim(), d = days(), err = !n ? 'Ponle un nombre.' : !d.length ? 'Elige al menos un día.' : ''; if (err) { e.preventDefault(); $('#h-err').textContent = err; return; }
      if (h) { if (n !== h.name) store.apply({ t: 'name', id, name: n }); if (d.join() !== h.plan.at(-1).days.join()) store.apply({ t: 'plan', id, days: d, on: today() }); } else act(() => store.apply({ t: 'habit', id: crypto.randomUUID(), name: n, days: d, on: today() })); };
    dlg.showModal(); if (!name) $('#h-name').focus();
  }

  // Compara antes y después para celebrar solo lo nuevo
  const cheer = $('#cheer'); let timer;
  function party(title, text, big) {
    clearTimeout(timer); cheer.innerHTML = `${big && !still ? `<div class="burst">${Array.from({ length: 22 }, (_, i) => `<i style="--a:${i * 137.5 % 360}deg;--d:${90 + i * 37 % 150}px;--t:${i % 5 * 40}ms;--k:${['#ffd3b6', '#ff9b70', '#ff9adb', '#9db4ff'][i % 4]}"></i>`).join('')}</div>` : ''}<div class="glass"><b>${esc(title)}</b><span>${esc(text)}</span></div>`;
    cheer.className = 'show' + (big ? ' big' : ''); timer = setTimeout(() => { cheer.className = ''; }, big ? 3400 : 1500);
  }
  function act(fn) {
    const a = me(), t = today(a), x = H.totalXp(a, t, N), l = H.level(x).n, had = H.badges(a, t, N).filter(b => b.times).map(b => b.id + b.times); fn();
    const s = me(), t2 = today(s), y = H.totalXp(s, t2, N), n = H.level(y).n, got = H.badges(s, t2, N).filter(b => b.times && !had.includes(b.id + b.times))[0];
    if (got) party(got.name, `Insignia nueva${y > x ? `, +${y - x} XP` : ''}`, 1); else if (n > l) party('Nivel ' + n, `+${y - x} XP`, 1); else if (y > x) party(`+${y - x} XP`, 'Guardado');
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !me()) return; const d = b.dataset, t = today();
    if (d.mark) { const date = H.addDays(t, -pick), on = b.getAttribute('aria-checked') !== 'true'; act(() => store.apply({ t: 'mark', id: d.mark, date, done: on, on: t })); $(`[data-mark="${CSS.escape(d.mark)}"]`)?.focus({ preventScroll: true }); }
    else if (d.edit) edit(d.edit); else if ('new' in d) edit(); else if (d.idea) edit(null, d.idea);
    else if (d.day) { pick = +d.day; draw(); $(`[data-day="${pick}"]`)?.focus({ preventScroll: true }); }
    else if (d.lab === 'day') store.patch({ skew: (me().skew || 0) + 1 });
    else if (d.lab === 'battle') act(() => { const s = me(), n = battles.find(x => !s.battles[`t${s.season}:${x.id}`]); store.apply({ t: 'battle', season: s.season, battle: n.id, on: t }); });
    else if (d.lab === 'clan') store.apply({ t: 'clan', clan: clans[(clans.findIndex(c => c.id === me().clan) + 1) % clans.length].id });
    else if (d.lab === 'season') store.apply({ t: 'season', season: me().season + 1 });
    else if (b.id === 'again') welcome();
    else if (b.id === 'out') { if (acc.on) { b.disabled = true; Promise.race([store.sync(), new Promise(r => setTimeout(r, 3000))]).finally(() => { store.forget(); acc.leave(); }); } else if (b.dataset.sure) store.leave(); else { b.dataset.sure = 1; b.textContent = 'Pulsa otra vez para borrarlo'; } }
  });
  document.addEventListener('change', e => { const id = e.target.dataset?.show; if (id) { store.apply({ t: 'show', id, on_: e.target.checked }); $(`[data-show="${id}"]`)?.focus({ preventScroll: true }); } });
  document.addEventListener('submit', e => { if (e.target.id !== 'set') return; e.preventDefault(); const alias = $('#s-alias')?.value, tz = $('#s-tz').value; if (alias) store.apply({ t: 'alias', alias }); store.apply({ t: 'tz', tz }); party('Guardado', 'Ajustes actualizados'); });

  function draw() {
    if (!view) return; const el = $(`[data-view=${view}]`), open = $('details.lab', el)?.open;
    // se conserva el objeto que ya gira y los medidores avanzan desde su valor anterior
    const old = $('.obj[data-ok]', el), was = $$('.ring,.bar', el).map(x => x.style.getPropertyValue('--p'));
    el.innerHTML = view === 'habitos' ? habitos() : perfil(); const slot = old && $(`.obj[data-spin="${old.dataset.spin}"]`, el); if (slot && !$('.ideas', el)) slot.replaceWith(old);
    $$('.ring,.bar', el).forEach((x, i) => { const to = x.style.getPropertyValue('--p'); if (was[i] === undefined || was[i] === to) return; x.style.setProperty('--p', was[i]); x.getBoundingClientRect(); x.style.setProperty('--p', to); });
    if (open) $('details.lab', el).open = true; wireJoin(); objects(el);
  }
  return { me, neutral, today, status, habitos, perfil, join, wireJoin, draw, open(v) { view = v; if (v) wireJoin(); } };
}
