import { after, esc, localDay, dateRange, monthName, standings, roundTable, phase, headline, rankPeople, validateProof, parseResult, openBattle, nextBattle, joinBattle, ledFor } from './core.js';
import { stars, hero, objects, parallax, liquid, still, pill, glide } from './visual.js';
import { profile } from './profile.js'; import { complete, create } from './habits.js'; import { player, players } from './player.js'; import * as store from './store.js'; import { account } from './account.js'; import { intro } from './intro.js'; import { tour } from './tour.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const load = n => fetch(`data/${n}.json`, { cache: 'no-cache' }).then(r => { if (!r.ok) throw Error(n); return r.json(); });
const VIEWS = [['inicio', 'Inicio'], ['batallas', 'Batallas'], ['clasificacion', 'Clasificación'], ['habitos', 'Hábitos'], ['pruebas', 'Pruebas'], ['calendario', 'Calendario'], ['heroes', 'Héroes'], ['premios', 'Premios'], ['clanes', 'Clanes'], ['historia', 'Historia']];
const ICON = {
  inicio: '<path d="M12 3l2 6 6-1-4 5 3 6-6-2-5 4 0-7-5-4 7-1z"/>', batallas: '<path d="M5 4l14 14M19 4L5 18M4 15l5 5M20 15l-5 5"/>',
  habitos: '<path d="M4 12.5l4.5 4.5L20 6"/>', pruebas: '<path d="M12 16V5M7 10l5-5 5 5M5 20h14"/>', mas: '<path d="M5 8h14M5 16h14"/>'
};
const svg = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
const em = id => `<span class="em ${id}"><img src="assets/logos/${id === 'heroes' ? id : id + '-transparent'}.webp" alt="" loading="lazy"></span>`;
const obj = (f, spin) => `<div class="obj" ${spin ? `data-spin="${f}"` : ''}><img src="assets/battles/s-${f}.webp" alt="" loading="lazy"></div>`;

$('#nav').innerHTML = VIEWS.map(([id, t]) => `<a href="#${id}" data-to="${id}" class="${ICON[id] ? 'tab' : ''}">${ICON[id] ? svg(id) : ''}${id === 'clasificacion' ? '<span>Ranking</span>' : t}</a>`).join('') + `<button id="more-btn" aria-haspopup="dialog">${svg('mas')}Más</button>`;
$('#more-links').innerHTML = [...VIEWS, ['perfil', 'Mi perfil']].filter(([id]) => !ICON[id]).map(([id, t]) => `<a href="#${id}">${t}</a>`).join('');
$('#more-btn').onclick = () => $('#more').showModal();
$('#more').onclick = e => { if (e.target.closest('a,[data-close]') || e.target === e.currentTarget) $('#more').close(); };
stars($('#stars')); liquid($('#nav'), 'lens-nav'); const navHome = pill($('#nav')), glideStop = glide();

let S;
try {
  const [season, battles, clans, history, calendar, heroes, config, videos] = await Promise.all(['season', 'battles', 'clans', 'history', 'calendar', 'heroes', 'config', 'videos'].map(load));
  S = { season, battles: battles.sort((a, b) => a.orden - b.orden), clans, history, calendar, heroes, config, videos };
} catch {
  $('#hero-lead').textContent = 'No se han podido cargar los datos. Recarga la página en un momento.';
  throw Error('Faltan datos');
}
const { season, battles, clans, history, config } = S, today = localDay();
const table = standings(season), clan = id => clans.find(c => c.id === id), round = id => season.rounds.find(r => r.id === id);
const state = b => phase(b, round(b.id), today), left = season.rounds.filter(r => !r.scores).length;
const current = battles.find(b => state(b) !== 'Finalizada') || battles.at(-1);
// Entre temporadas: la que recibe pruebas aún no es la de la clasificación. Inicio habla entonces de la nueva
const fresh = config.proofs.battles.length > 0 && !config.proofs.battles.some(b => battles.find(x => x.id === b.id));
// Una temporada puede tener un campeón, varios si empatan, o ninguno todavía.
const won = h => [h.winner ?? []].flat(), titles = id => history.filter(h => won(h).includes(id)).length;
const champs = h => won(h).map(id => clan(id).name).join(' y ');
const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);
// Con cuentas, el nombre, el alias y el clan vienen del servidor; sin configurar, sigue el perfil de prueba
// Entrada de prueba: ?prueba=entrada la enciende solo en este navegador y ?prueba=fin la apaga
const trial = new URLSearchParams(location.search).get('prueba');
try { if (trial === 'entrada') localStorage.setItem('heroesclans.prueba', '1'); if (trial === 'fin') localStorage.removeItem('heroesclans.prueba'); } catch {}
const testing = (() => { try { return localStorage.getItem('heroesclans.prueba') === '1'; } catch { return false; } })();
const acc = account(config.access ?? (testing ? config.accessTest : null), { onChange: p => { identify(p); store.refresh(); joined = null; if (p) { store.sync(); mates(); } askJoin(); }, onEnter: p => hello(p) });
// La intro sale al iniciar sesión y cada vez que se carga la página. Sin sesión, saluda con el nombre de la web
function welcome(p = acc.person() || P.me()) { const c = p && !p.neutral && !(p === P.me() && P.neutral()) && clans.find(x => x.name === p.clan || x.id === p.clan); return intro({ name: p?.alias || 'HeroesClans', clan: c?.id, label: c ? c.name : p?.alias ? 'HeroesClans' : 'Una estrella, cuatro clanes' }); }
// Y la primera vez, después de la intro, el recorrido
const hello = p => welcome(p).catch(console.error).then(() => tour());
function identify(p) {
  const c = p && clans.find(x => x.name === p.clan)?.id; store.use(c ? 'heroesclans.cuenta.v1.' + p.id : null); if (!c) return;
  if (!store.get()) store.start(create({ id: p.id, name: p.nombre, clan: c, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, season: season.season }));
  const s = store.get(); if (s.name !== p.nombre || s.alias !== p.alias || s.clan !== c) store.patch({ name: p.nombre, alias: p.alias, clan: c });
}
// Clasificación interna: con sesión, cada persona ve la de su clan
// La invitación de WhatsApp llega del servidor y solo para el clan de cada persona
const invite = c => {
  if (!acc.on) return ''; const p = acc.person(); if (!p) return '<a class="btn soft" href="#perfil">Entra para ver el grupo</a>';
  const u = ours?.id === p.id ? ours.invitaciones?.[c.name] : null; if (/^https:\/\/chat\.whatsapp\.com\/[\w-]+/.test(u || '')) return `<a class="btn" href="${esc(u)}" target="_blank" rel="noopener">Entrar en WhatsApp</a>`;
  return p.clan === c.name && !p.neutral ? '<button class="btn soft" disabled>Invitación pendiente</button>' : '';
};
// «Participo»: sale en la batalla a la que uno se puede apuntar, donde haya un hueco [data-join]
let joined = null, joining = false;
const joinSlot = b => acc.on && b && joinBattle(config.proofs.battles)?.id === b.id ? '<div data-join></div>' : '';
function paintJoin(err = '') {
  const p = acc.person(), j = joined, n = j?.total ? (j.total === 1 ? 'Se ha apuntado 1 persona.' : `Se han apuntado ${j.total} personas.`) : '';
  $$('[data-join]').forEach(el => {
    if (!p) el.innerHTML = '<p class="row"><a class="btn soft" href="#perfil">Entra para apuntarte</a></p>';
    else if (!j?.batalla) el.innerHTML = '';
    else if (p.neutral) el.innerHTML = n ? `<p class="hint">${n}</p>` : '';
    else el.innerHTML = `<p class="row"><button class="btn ${j.yo ? 'soft' : ''}" type="button" ${joining ? 'disabled' : ''}>${j.yo ? 'Ya no participo' : 'Participo'}</button></p><p class="hint" role="status">${j.yo ? 'Te has apuntado. ' : ''}${n}</p>${err ? `<p class="err" role="alert">${esc(err)}</p>` : ''}`;
    const b = el.querySelector('button'); if (b) b.onclick = () => askJoin(!j.yo);
  });
}
async function askJoin(si) {
  if (!$('[data-join]')) return; if (!acc.person()) return paintJoin(); if (joining) return;
  joining = true; paintJoin(); let err = '';
  try { joined = await acc.api('/apuntar', si === undefined ? {} : { si, batalla: joined.batalla }); } catch (e) { if (si !== undefined) err = e.message; }
  joining = false; paintJoin(err);
}
let ours = null;
async function mates() { const id = acc.person()?.id; if (ours?.id !== id) ours = null; if (!acc.person()?.clan || ours && Date.now() - ours.at < 3e5) return; try { const d = await acc.api('/clan'); if (acc.person()?.id === id) { ours = { ...d, id, at: Date.now() }; if (shown === 'heroes') views.heroes.draw(); if (shown === 'clanes') $$('[data-inv]').forEach(el => { el.innerHTML = invite(clan(el.dataset.inv)); }); } } catch {} }
if (acc.on) { store.remote(async (ops, tz) => (await acc.api('/perfil', { ops, tz })).perfil); identify(acc.person()); }
const P = profile({ season, battles, clans, table, left, em, obj, acc, welcome });

const badge = b => `<span class="state ${/curso|abierta/.test(state(b)) ? 'on' : ''}">${state(b)}</span>`;

const board = (rows, sub) => { const top = Math.max(1, ...rows.map(r => r.points)); return `<div class="board">${rows.map(r => `<a class="cap ${r.id}" href="#clanes" style="--h:${r.points / top * 100}">${em(r.id)}<div class="tube"><b>${r.points}</b></div><span>${r.name}<small>${sub(r)}</small></span></a>`).join('')}</div>`; };
// Cartas de una batalla: el primero delante. Al tocarlas se giran y enseñan cómo queda la general.
const cards = (rows, id) => { const gen = after(season, id); return `<div class="hand">${[...rows].reverse().map((r, i) => { const g = gen.find(x => x.id === r.id); return `<button class="card ${r.id}" style="--i:${i}" aria-pressed="false" aria-label="${r.name}, ${r.place}.º con ${r.points} puntos en la batalla. En la general, ${g.place}.º con ${g.points}."><span class="flip"><span class="face"><b>+${r.points}</b>${obj('clan-' + r.id)}<span>${r.name}<small>${r.place}.º</small></span></span><span class="face rev"><small>${r.name} en la general</small><b>${g.points}</b><span>${g.place}.º<small>${g.before ? 'Antes tenía ' + g.before : 'Primera batalla'}${r.people ? '<br>' + plural(r.people, 'héroe válido', 'héroes válidos') : ''}</small></span></span></span></button>`; }).join('')}</div><p class="hint">Toca una carta para ver cómo queda la general.</p>`; };
// Lo último que contar: el anuncio de la batalla que viene o los resultados de la última puntuada
const has = (kind, b) => S.videos.includes(`${kind}-${b.id}`);
const news = () => { const n = battles.find(b => /Próxima|En curso|Entrega/.test(state(b)) && has('anuncio', b)); if (n) return ['anuncio', n]; const r = battles.filter(b => season.rounds.find(r => r.id === b.id)?.scores && has('resultado', b)).at(-1); return r ? ['resultado', r] : null; };
const film = (kind, b) => player(`${kind}-${b.id}`, `${kind === 'anuncio' ? 'Anuncio' : 'Resultados'} de ${b.batalla}`);
const facts = b => `<dl class="facts">${[['Fechas', dateRange(b.inicio, b.fin)], ['Entrega', b.entrega && 'Hasta el ' + dateRange(b.entrega)], ['Se mide', b.metrica], ['Cuenta', b.limite && 'Hasta ' + b.limite], ['Prueba', b.prueba]].filter(f => f[1]).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
const tile = b => { const w = roundTable(season, round(b.id)).filter(r => r.place === 1); return `<a class="tile" href="#batalla-${b.id}">${obj(b.fondo, matchMedia('(hover:hover) and (min-width:1000px)').matches)}<h3>${esc(b.batalla)}</h3><p>${dateRange(b.inicio, b.fin)}</p>${w.length ? `<p class="win">${em(w[0].id)}Gana ${w.map(r => r.name).join(' y ')}</p>` : badge(b)}</a>`; };

// Una batalla que aún no tiene página: se enseña sin enlace, con lo que ya se sabe
const soon = b => `<div class="tile">${obj(b.fondo || 'fragmentos')}<h3>${esc(b.name)}</h3><p>${b.inicio ? dateRange(b.inicio, b.fin) : 'Por anunciar'}</p></div>`;

const views = {
  inicio() {
    // De más a menos urgente: la batalla si está viva, cómo se juega, la clasificación y el último vídeo
    $('#home').innerHTML = `
    ${state(current) === 'Finalizada' ? '' : `<section class="band wrap live">${obj(current.fondo, 1)}<div>${badge(current)}<h2>${esc(current.batalla)}</h2><p class="lead">${esc(current.descripcion)}</p>${facts(current)}<p class="row"><a class="btn" href="#batalla-${current.id}">Abrir la batalla</a></p>${joinSlot(current)}</div></section>`}
    <section class="band wrap"><div class="head"><h2>Cómo se juega</h2></div><ol class="steps"><li><h3>Te asignamos un clan</h3><p>Sirius, Arturo, Vega o Antares. Lo que haces tú cuenta para todos.</p></li><li><h3>Cumple el hábito</h3><p>Cada batalla mide una sola cosa, con un límite de lo que puntúa para el clan.</p></li><li><h3>Entrega tu prueba</h3><p>Los puntos se reparten por puesto: ${season.points.join(', ').replace(/, (\d+)$/, ' y $1')}.</p></li></ol></section>
    ${fresh ? '' : `<section class="band wrap"><div class="head split"><div><h2>${left ? 'Así va la temporada' : `Así terminó la temporada ${season.season}`}</h2></div><a class="link" href="#clasificacion">Ver batalla a batalla</a></div>${board(table, r => r.place + '.º')}</section>`}
    ${!fresh && news() ? `<section class="band wrap"><div class="head"><h2>${news()[0] === 'anuncio' ? 'Nueva batalla: ' + esc(news()[1].batalla) : 'Los resultados de ' + esc(news()[1].batalla)}</h2></div>${film(...news())}</section>` : ''}
    ${season.season > 12 ? '' : `<section class="dawn"><div class="art"></div><div class="wrap"><p class="kick">Capítulo 1 · Temporada 1</p><h2>La temporada 13 abre un nuevo capítulo</h2><p class="lead">Doce temporadas cierran el capítulo 0. Lo siguiente está por escribirse.</p><p class="row"><a class="btn" href="#historia">Leer la historia</a></p></div></section>`}`;
  },
  clasificacion() {
    return `<div class="wrap page"><div class="head"><p class="kick">Temporada ${season.season} · ${esc(season.name)}</p><h1>${headline(table, left)}</h1><p class="lead">${left ? `Clasificación provisional. ${left === 1 ? 'Falta sumar una batalla' : `Faltan ${left} batallas`}, que reparte${left === 1 ? '' : 'n'} hasta ${season.points[0]} puntos.` : 'Clasificación final.'}</p></div>${board(table, r => r.place + '.º')}
    <div class="band"><div class="head"><h2>Batalla a batalla</h2></div><div class="scroll"><table><thead><tr><th scope="col">Clan</th>${battles.map(b => `<th scope="col"><a href="#batalla-${b.id}" aria-label="${esc(b.batalla)}"><span class="b-long">${esc(b.batalla)}</span><span class="b-short">B${b.orden}</span></a></th>`).join('')}<th scope="col">Total</th></tr></thead><tbody>${table.map(r => `<tr><th scope="row"><span class="team">${em(r.id)}${r.name}</span></th>${battles.map(b => `<td>${round(b.id)?.scores?.[season.clans.indexOf(r.name)] ?? '–'}</td>`).join('')}<td>${r.points}</td></tr>`).join('')}</tbody></table></div></div></div>`;
  },
  batallas() {
    // Siempre la temporada que recibe pruebas. Las anteriores se quedan en Historia y en la clasificación
    const list = config.proofs.battles.length ? config.proofs.battles : battles, dated = list.some(b => b.inicio);
    return `<div class="wrap page"><div class="head"><p class="kick">${esc(config.proofs.season)}</p><h1>Cuatro batallas, cuatro hábitos</h1>${dated ? '' : '<p class="lead">Los hábitos y las fechas se anunciarán aquí.</p>'}</div><div class="tiles">${list.map(b => { const full = battles.find(x => x.id === b.id); return full ? tile(full) : soon(b); }).join('')}</div></div>`;
  },
  batalla(id) {
    const i = battles.findIndex(b => b.id === id), b = battles[i]; if (!b) { location.replace('#batallas'); return ''; }
    const r = round(id), rows = roundTable(season, r), next = battles[(i + 1) % battles.length];
    return `<div class="wrap page"><div class="live">${obj(b.fondo, 1)}<div>${badge(b)}<h1>${esc(b.batalla)}</h1><p class="lead">${esc(b.descripcion)}</p>${facts(b)}${joinSlot(b)}</div></div>
    <div class="band"><div class="head"><h2>${rows.length ? headline(rows, 0).replace(/ gana por .*/, ' gana la batalla') : 'Todavía no hay puntos'}</h2><p class="lead">${esc(r?.note || (state(b) === 'Resultados en revisión' ? 'La entrega ha terminado. Los puntos aparecerán aquí cuando se validen las pruebas.' : ''))}</p></div>${rows.length ? cards(rows, b.id) : ''}</div>
    ${has(rows.length ? 'resultado' : 'anuncio', b) ? `<div class="band"><div class="head"><h2>${rows.length ? 'Así se decidió' : 'El anuncio'}</h2></div>${film(rows.length ? 'resultado' : 'anuncio', b)}` : '<div>'}
    <p class="row" style="margin-top:32px">${r?.source ? `<a class="btn" href="${esc(r.source)}" target="_blank" rel="noopener">Resultados en Skool</a>` : ''}<a class="btn soft" href="#batalla-${next.id}">Siguiente: ${esc(next.batalla)}</a></p></div></div>`;
  },
  historia() {
    const order = ['antares', 'vega', 'arturo', 'sirius'];
    return `<section class="dawn"><div class="art"></div><div class="wrap"><p class="kick">Desde el 1 de agosto de 2024</p><h1>Historia de Clanes</h1><p class="lead">Alekai y Mane crearon Heroes. En su comunidad, Heroes Academy, nació Heroesclans, una dinámica para trabajar en los hábitos y competir en equipo.</p></div></section>
    <div class="wrap band"><div class="live" style="align-items:start"><h2>Los primeros nombres</h2><div class="lead"><p>Aquel día, Ale dio vida a cuatro clanes. Sus primeros nombres fueron Orion, Kronos, Celestia y Arcanis. Antes de que los equipos empezaran a formarse, cambió los nombres por los que conocemos hoy: Vega, Sirius, Arturo y Antares.</p></div></div>
    <div class="band" style="padding-bottom:0"><h2>Capítulo 0, temporadas 1 a 12</h2><div class="crowns" role="navigation" aria-label="Ganadores por temporada">${history.map(h => `<a href="#temporada-${h.n}" aria-label="Temporada ${h.n}: ${champs(h) || 'por confirmar'}">${won(h).length ? `<span class="ems">${won(h).map(em).join('')}</span>` : '<span class="q">?</span>'}${h.n}</a>`).join('')}</div>
    <h2 style="margin-top:clamp(56px,8vw,110px)">Títulos por clan</h2><ol class="titles">${[...order].sort((a, b) => titles(b) - titles(a)).map(id => `<li class="${id}" style="--n:${titles(id)}"><span>${clan(id).name}</span><b>${titles(id)}</b></li>`).join('')}</ol></div>
    <ol class="saga" style="margin-top:clamp(40px,6vw,80px)">${history.map(h => `<li id="temporada-${h.n}" class="${won(h).length === 1 ? won(h)[0] : ''}"><div class="num">${h.n}</div><div><h2>${esc(h.title)}</h2><p>${esc(h.text)}</p></div><div class="won">${won(h).length ? `<span class="ems">${won(h).map(em).join('')}</span>${champs(h)}` : 'Por confirmar'}</div></li>`).join('')}
    <li><div class="num">13</div><div><h2>Capítulo 1, temporada 1</h2><p>La temporada 13 abre un nuevo capítulo de Heroesclans.</p></div><div class="won">Por decidir</div></li></ol></div>`;
  },
  calendario() {
    const V = views.calendario, tint = { gratitud: '#ff9a3c', 'deep-work': '#1fc98a', meditacion: '#e070bd', pasos: '#8a6cff', lectura: '#ff7a3c', journaling: '#ff7a5c', agradecimientos: '#4a7dff' };
    const ev = [...battles.filter(b => b.inicio).map(b => ({ id: b.id, title: b.batalla, start: b.inicio, end: b.fin || b.inicio, c: tint[b.fondo], b })), ...S.calendar.map((c, i) => ({ id: 'e' + i, title: c.title, start: c.start, end: c.end || c.start, late: !!c.battle && !round(c.battle)?.scores && c.start < today, c: '#cfc6e6' }))].sort((x, y) => x.start.localeCompare(y.start));
    const days = (x, y) => Math.round((Date.parse(y) - Date.parse(x)) / 864e5), idx = d => +d.slice(0, 4) * 12 + +d.slice(5, 7) - 1;
    const next = ev.find(e => e.end >= today), rel = d => { const n = days(today, d); return n <= 0 ? 'hoy' : n === 1 ? 'mañana' : 'en ' + n + ' días'; };
    V.sel ??= (next || ev.at(-1)).id; V.at ??= idx(today);
    const A = ev[0].start, Z = ev.reduce((m, e) => e.end > m ? e.end : m, A), span = days(A, Z) + 1, pc = d => days(A, d) / span * 100;
    const when = e => e.late ? 'Pendiente. Previsto para el ' + dateRange(e.start) : dateRange(e.start, e.end);
    V.pick = id => { V.sel = id; const e = ev.find(x => x.id === id), k = idx(e.start); if (k !== V.at) { V.go(k); } V.mark(); };
    V.mark = () => {
      const e = ev.find(x => x.id === V.sel); $$('[data-ev]').forEach(x => x.classList.toggle('sel', x.dataset.ev === e.id)); const box = $('#cal-one');
      box.style.setProperty('--e', e.c); box.innerHTML = `${e.b ? obj(e.b.fondo, 1) : `<div class="moon"><b>${+e.start.slice(8)}</b><span>${monthName(+e.start.slice(5, 7) - 1)}</span></div>`}<div>${e.b ? badge(e.b) : `<span class="state ${e.end >= today ? 'on' : ''}">${e.late ? 'Pendiente' : e.end < today ? 'Pasado' : rel(e.start)[0].toUpperCase() + rel(e.start).slice(1)}</span>`}<h2>${esc(e.title)}</h2><p class="lead">${when(e)}</p>${e.b?.limite ? `<p class="hint">Cuenta hasta ${esc(e.b.limite)}.</p>` : ''}${e.b ? `<p class="row"><a class="btn" href="#batalla-${e.b.id}">Abrir la batalla</a></p>` : ''}</div>`; objects(box);
    };
    V.go = k => {
      const dir = Math.sign(k - V.at); V.at = k; const y = k / 12 | 0, m = k % 12, f = (new Date(y, m, 1).getDay() + 6) % 7, n = new Date(y, m + 1, 0).getDate(), iso = d => localDay(new Date(y, m, d)), s = P.me();
      $('#cal-title').innerHTML = `${monthName(m)[0].toUpperCase() + monthName(m).slice(1)} <i>${y}</i>`; $('#cal-prev').disabled = k <= Math.min(idx(A), idx(today)); $('#cal-next').disabled = k >= Math.max(idx(Z), idx(today)) + 2; $('#cal-now').disabled = k === idx(today);
      let html = '';
      for (let w = 0; w < Math.ceil((f + n) / 7); w++) {
        const lo = w * 7 - f + 1, lanes = [], here = ev.filter(e => e.start <= iso(Math.min(n, lo + 6)) && e.end >= iso(Math.max(1, lo)));
        html += '<div class="wk">' + Array.from({ length: 7 }, (_, i) => { const d = lo + i, t = d > 0 && d <= n && iso(d); return t ? `<div class="day ${t === today ? 'today' : t < today ? 'gone' : ''}" style="grid-column:${i + 1}"><span>${d}</span>${s && complete(s, t) ? '<em title="Hábitos completos"></em>' : ''}</div>` : ''; }).join('') + here.map(e => { const p = Math.max(0, days(iso(lo), e.start)), q = Math.min(6, days(iso(lo), e.end)); let l = 0; while (lanes[l] >= p) l++; lanes[l] = q; return `<button class="rib ${e.b ? '' : 'dot'} ${e.start < iso(lo) ? 'cut' : ''}" data-ev="${e.id}" style="--e:${e.c};grid-column:${p + 1}/${q + 2};--l:${l}" aria-label="${esc(e.title)}, ${when(e)}">${e.b ? `<img src="assets/battles/s-${e.b.fondo}.webp" alt="">` : '<i></i>'}<span>${esc(e.title)}</span></button>`; }).join('') + '</div>';
      }
      const box = $('#month'); box.innerHTML = html; if (dir && !still) box.animate([{ opacity: 0, transform: `translateX(${dir * 46}px)`, filter: 'blur(6px)' }, { opacity: 1, transform: 'none', filter: 'none' }], { duration: 460, easing: 'cubic-bezier(.2,.8,.2,1)' }); V.mark();
    };
    setTimeout(() => { V.go(V.at); $('#cal-prev').onclick = () => V.go(V.at - 1); $('#cal-next').onclick = () => V.go(V.at + 1); $('#cal-now').onclick = () => V.go(idx(today)); $('[data-view=calendario]').onclick = e => { const x = e.target.closest('[data-ev]'); if (x) V.pick(x.dataset.ev); }; });
    return `<div class="wrap page"><div class="head"><p class="kick">Temporada ${season.season}</p><h1>${next ? `${esc(next.title)}, ${next.start <= today ? 'hoy' : rel(next.start)}` : 'La próxima temporada está por anunciar'}</h1></div>
    <div class="arc"><div class="line"><b style="width:${Math.max(0, Math.min(100, pc(today)))}%"></b></div>${ev.map(e => `<button class="${e.b ? '' : 'dot'}" data-ev="${e.id}" style="--e:${e.c};left:${pc(e.start)}%;width:${(days(e.start, e.end) + 1) / span * 100}%" aria-label="${esc(e.title)}, ${when(e)}">${e.b ? `<img src="assets/battles/s-${e.b.fondo}.webp" alt=""><span>${esc(e.title)}</span>` : ''}<i></i></button>`).join('')}${today >= A && today <= Z ? `<div class="here" style="left:${pc(today)}%"><span>Hoy</span></div>` : ''}</div>
    <div class="cal"><div class="glass panel"><div class="calbar"><h2 id="cal-title" aria-live="polite"></h2><div class="row"><button class="btn soft" id="cal-now">Hoy</button><button class="btn soft rnd" id="cal-prev" aria-label="Mes anterior">←</button><button class="btn soft rnd" id="cal-next" aria-label="Mes siguiente">→</button></div></div><div class="wdays">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(d => `<span>${d}</span>`).join('')}</div><div id="month"></div></div><div id="cal-one"></div></div><p class="hint">Las fechas pueden cambiar.</p></div>`;
  },
  heroes() {
    const st = views.heroes.st ??= { clan: P.me()?.clan || table[0].id, battle: -1, demo: false };
    const demo = [['Nova', [12, 80, 25, null]], ['Orión', [8, 120, 20, null]], ['Atlas', [10, null, 30, null]], ['Luna', [null, 90, null, null]]].map(([alias, results]) => ({ alias, results }));
    views.heroes.draw = () => {
      const n = clan(st.clan).name, me = ours && ours.id === acc.person()?.id && (ours.todos || ours.clan === n), team = me && ours.heroes.filter(h => h.clan === n).map(h => { const at = l => battles.map(b => l[ours.batallas.indexOf(b.id)] ?? null); return { ...h, results: at(h.results), points: at(h.points) }; });
      const rows = rankPeople(st.demo ? demo : team || S.heroes.filter(h => h.clan === n), st.battle, battles.length);
      $$('#h-clan button').forEach(b => b.setAttribute('aria-pressed', b.value === st.clan)); $$('#h-battle button').forEach(b => b.setAttribute('aria-pressed', +b.value === st.battle)); $('#h-demo').textContent = st.demo ? 'Quitar el ejemplo' : 'Ver un ejemplo ficticio';
      $('#h-list').innerHTML = rows.length ? `<h2 style="margin-bottom:18px">${st.demo ? 'Ejemplo con nombres inventados' : n}</h2>${me && !st.demo ? `<p class="hint" style="margin-bottom:18px">${ours.todos ? 'Lo ves porque administras la web.' : 'Solo lo ve tu clan.'}</p>` : ''}<table><thead><tr><th scope="col">Héroe</th>${st.battle < 0 ? '<th scope="col">Batallas</th><th scope="col">Puntos</th>' : '<th scope="col">Resultado</th>'}</tr></thead><tbody>${rows.map(r => `<tr${r.yo ? ' class="me"' : ''}><th scope="row">${r.place}. ${esc(r.alias)}${r.lider ? ' <small class="lid">Líder</small>' : ''}${r.yo ? ' <small>Tú</small>' : ''}</th>${st.battle < 0 ? `<td>${r.played}</td>` : ''}<td>${r.score.toLocaleString('es-ES')}</td></tr>`).join('')}</tbody></table>` : `<div class="live"><div class="${st.clan}" style="display:grid;place-items:center;min-height:260px"><span style="--s:150px">${em(st.clan)}</span></div><div><h2>${me ? `${ours.clan === n && !ours.todos ? 'Tu clan' : n} aún no tiene resultados` : `El ranking de ${n} aún no es público`}</h2><p class="lead">${me ? 'Aquí saldrá cada héroe en cuanto se validen sus pruebas y se publiquen los resultados.' : 'Aparecerá al publicar los resultados individuales validados de la temporada.'}</p></div></div>`;
      // Quien lidera ve quién ha entregado y a quién le falta
      const crew = me && !st.demo && ours.equipo?.filter(h => h.clan === n); $('#h-team').innerHTML = crew ? `<h2>${ours.todos && !acc.person().lider ? 'Equipo de ' + n : 'Tu equipo'}</h2><p class="hint">${ours.todos ? 'Lo ven quien lidera el clan y quien administra.' : 'Solo lo ves tú, porque lideras el clan.'} Cuentan las pruebas ya validadas.</p>${crew.length ? battles.map(b => { const i = ours.batallas.indexOf(b.id), miss = crew.filter(h => !h.hecho[i]); return `<details><summary><b>${esc(b.batalla)}</b><span>${crew.length - miss.length} de ${crew.length}</span></summary><p>${miss.length ? 'Faltan: ' + miss.map(h => esc(h.alias)).join(', ') + '.' : 'Ha entregado todo el clan.'}</p></details>`; }).join('') : '<p class="lead">Todavía no hay nadie en la lista de este clan.</p>'}` : '';
    };
    if (acc.on) mates(); setTimeout(() => { views.heroes.draw(); $('#h-clan').onclick = $('#h-battle').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.parentElement.id === 'h-clan') st.clan = b.value; else st.battle = +b.value; views.heroes.draw(); }; $('#h-demo').onclick = () => { st.demo = !st.demo; views.heroes.draw(); }; });
    return `<div class="wrap page"><div class="head"><p class="kick">Temporada ${season.season}</p><h1>Los héroes de cada clan</h1><p class="lead">Aquí cada minuto cuenta: se usa tu resultado completo, sin el límite de la batalla.</p></div>
    <div class="chips" id="h-clan" role="group" aria-label="Clan">${clans.map(c => `<button class="c ${c.id}" value="${c.id}">${em(c.id)}${c.name}</button>`).join('')}</div><div class="chips" id="h-battle" role="group" aria-label="Batalla" style="margin-top:12px"><button value="-1">Toda la temporada</button>${battles.map((b, i) => `<button value="${i}">${esc(b.batalla)}</button>`).join('')}</div>
    <div id="h-list" aria-live="polite" style="margin:44px 0 28px"></div><div id="h-team"></div><button class="btn soft" id="h-demo"></button><p class="hint" style="max-width:64ch;margin-top:22px">Cálculo provisional: el mejor resultado de cada batalla suma 100 puntos y el resto, en proporción. Los empates comparten puesto.</p></div>`;
  },
  premios() {
    const s = P.me();
    return `<div class="wrap page"><div class="live">${obj('fragmentos', 1)}<div><h1>Fragmentos</h1><p class="lead">Son partes de una suscripción a Heroes Academy. Se los lleva el clan que gana la temporada y se reparten según el ranking individual.</p></div></div>
    <div class="band live" style="align-items:start"><div class="stackd"><h2>¿Optas a fragmentos?</h2><p class="lead">Hacen falta dos cosas: que gane tu clan y que hayas jugado al menos dos batallas.</p></div><div class="glass panel quest">${s ? P.status(s) : `<h3 class="verdict">Entra y lo sabrás al momento</h3><p class="lead">Tu perfil ya tiene tu clan y tus batallas validadas.</p><p class="row"><a class="btn" href="#perfil">Entrar en mi perfil</a></p>`}</div></div>
    <p class="note" style="max-width:760px">Las cantidades por puesto y el canje por un mes están por confirmar.</p></div>`;
  },
  clanes() {
    const neutral = P.neutral(), mine = neutral ? null : P.me()?.clan;
    return `<div class="wrap page"><div class="head"><h1>${mine ? 'Tu clan es ' + clan(mine).name : 'Cuatro estrellas'}</h1><p class="lead">El clan no se elige: se asigna con un formulario. Cada uno tiene su propio grupo de WhatsApp.</p>${/^https:\/\//.test(config.clanForm || '') && !mine && !neutral ? `<p class="row"><a class="btn" href="${esc(config.clanForm)}" target="_blank" rel="noopener">Pedir clan</a></p>` : ''}</div><div class="four">${clans.map(c => { const t = table.find(r => r.id === c.id), near = !mine || mine === c.id; return `<article class="clan ${c.id} ${mine === c.id ? 'mine' : ''}">${obj('clan-' + c.id, 1)}<h2>${c.name}</h2><p>${t.place}.º con ${t.points} puntos<br>${plural(titles(c.id), 'título', 'títulos')}<br>Lidera ${esc(c.leader)}${c.led?.length ? `<br><span class="led">${ledFor(c.led)}</span>` : ''}${c.members ? `<br>${c.members} miembros al inicio` : ''}</p>${near ? `<div data-inv="${c.id}">${invite(c)}</div>` : ''}</article>`; }).join('')}</div></div>`;
  }
};

views.habitos = P.habitos; views.perfil = P.perfil;

// Portada
$('#hero-kick').textContent = `Temporada ${season.season} · ${season.name}`; $('#hero-title').textContent = headline(table, left);
$('#hero-lead').textContent = left ? `${state(current) === 'Resultados en revisión' ? `La batalla de ${current.batalla} ya se ha jugado y sus resultados están en revisión` : `${current.batalla}: ${dateRange(current.inicio, current.fin).toLowerCase()}`}. Quedan hasta ${season.points[0]} puntos por repartir.` : 'La temporada ha terminado.';
if (fresh) {
  const n = nextBattle(config.proofs.battles) || openBattle(config.proofs.battles);
  $('#hero-kick').textContent = config.proofs.season; $('#hero-title').textContent = 'Los cuatro empiezan de cero';
  $('#hero-lead').textContent = n ? `${n.name}: ${dateRange(n.inicio, n.fin).toLowerCase()}.` : 'Llegan cuatro batallas nuevas. Los hábitos y las fechas se anunciarán pronto.';
  $('#hero-go').innerHTML = '<a class="btn" href="#batallas">Ver las batallas</a><a class="btn soft" href="#historia">Leer la historia</a>';
}
$('#pins').innerHTML = [['sirius', 25.5, 46], ['arturo', 74.5, 46], ['vega', 25.5, 95], ['antares', 74.5, 95]].map(([id, x, y]) => `<div class="pin ${id}" style="left:${x}%;top:${y}%">${fresh ? '' : `<b>${table.find(r => r.id === id).points}</b>`}${clan(id).name}</div>`).join('');
const heroAsk = hero($('#hero'), $('#gem'), $('#pins'), $('#copy1'), $('#copy2')), paraAsk = parallax();
if (still) $('#copy2').hidden = true;
views.inicio();

// Formulario de pruebas
const form = $('#proof'), KEY = 'heroesclans.prueba'; let files = [];
$('#f-clan').innerHTML = clans.map(c => `<label class="${c.id}"><input type="radio" name="clan" value="${c.name}" id="c-${c.id}">${em(c.id)}${c.name}</label>`).join('');
$('#proof-season').textContent = config.proofs.season;
const online = !!config.proofs.endpoint;
// La batalla sale de las fechas y, con perfil, el nombre y el clan también
let trying = false;
function proofs() {
  const list = config.proofs.battles, open = openBattle(list), next = nextBattle(list), b = open || (trying ? list[0] : null), s = P.me(), locked = online && open && !s;
  $('#proof-join').innerHTML = joinSlot(joinBattle(list)); askJoin();
  form.hidden = !b || locked; $('#proof-try').hidden = !!b; form.batalla.value = b?.id || '';
  $('#proof-state').textContent = open ? (online ? 'La entrega está abierta.' : 'Vista previa: todavía no se envía nada.') : b ? 'Esto es un ejemplo. No se envía nada.' : next ? `Ahora no hay ninguna entrega abierta. La próxima es ${next.name}, ${dateRange(next.inicio, next.fin).toLowerCase()}.` : 'Ahora no hay ninguna entrega abierta. Las fechas de la próxima temporada se anunciarán en el calendario.';
  if (locked) $('#proof-state').innerHTML = 'La entrega está abierta. <a class="link" href="#perfil">Entra en tu perfil</a> para enviar tu prueba.';
  if (b) $('#f-batalla').innerHTML = `${b.fondo ? `<img src="assets/battles/s-${esc(b.fondo)}.webp" alt="">` : '<img src="assets/battles/s-fragmentos.webp" alt="">'}<div><b>${esc(b.name)}</b><span>${open ? 'Entrega hasta el ' + dateRange(open.entrega || open.fin || open.inicio) : 'Aquí saldrá la batalla que esté activa'}</span></div>`;
  $('#w-nombre').hidden = $('#w-clan').hidden = $('#f-me').hidden = false; if (s) { $('#w-nombre').hidden = $('#w-clan').hidden = true; form.nombre.value = s.name; form.clan.value = clan(s.clan).name; $('#f-me').innerHTML = `${em(P.neutral() ? 'heroes' : s.clan)}<div><b>${esc(s.name)}</b><span>${P.neutral() ? 'Administras la web y no tienes clan, así que no puedes enviar pruebas' : clan(s.clan).name}</span></div><a class="link" href="#perfil">Mi perfil</a>`; } else $('#f-me').hidden = true;
}
$('#proof-try').onclick = () => { trying = true; proofs(); form.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' }); };
$('#proof-tips').innerHTML = ['Solo cuentan las pruebas legibles, completas y dentro del plazo.', 'Una prueba por persona y batalla.', 'Si dos clanes empatan, gana el que tenga más participantes válidos.'].map(t => `<li>${t}</li>`).join('');
const values = () => ({ ...Object.fromEntries(new FormData(form)), confirmo: form.confirmo.checked });
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(values())); } catch {} };
const paint = () => {
  for (const k of ['diversion', 'experiencia']) { const v = +form[k].value; $('#o-' + k).textContent = v ? v + ' de 10' : 'Sin puntuar'; form[k].style.setProperty('--p', v * 10 + '%'); }
  const n = parseResult(form.resultado.value); $('#resultado-lee').textContent = n === null ? 'Solo la cifra. Para quince mil escribe 15.000, no 15.' : 'Se registrará ' + n.toLocaleString('es-ES', { useGrouping: 'always' }) + '.';
};
const shots = () => { $$('#shots img').forEach(i => URL.revokeObjectURL(i.src)); $('#shots').replaceChildren(...files.map((f, i) => { const li = document.createElement('li'), im = new Image(), b = document.createElement('button'); im.src = URL.createObjectURL(f); im.alt = f.name; b.type = 'button'; b.textContent = '×'; b.setAttribute('aria-label', 'Quitar ' + f.name); b.onclick = () => { files.splice(i, 1); shots(); }; li.append(im, b); return li; })); };
const add = list => { files = [...files, ...list]; $('#e-captura').textContent = ''; shots(); };
const errors = e => ['batalla', 'nombre', 'clan', 'resultado', 'captura', 'diversion', 'experiencia', 'confirmo'].forEach(k => { $('#e-' + k).textContent = e[k] || ''; });
try { const d = JSON.parse(localStorage.getItem(KEY) || '{}'); for (const [k, v] of Object.entries(d)) { const f = form.elements[k]; if (f && k !== 'web' && k !== 'batalla') { if (k === 'confirmo') f.checked = v === true; else f.value = v; } } } catch {}
paint();
form.oninput = e => { paint(); keep(); const s = $('#e-' + e.target.name); if (s) s.textContent = ''; $('#sent').textContent = ''; };
$('#captura').onchange = e => { add(e.target.files); e.target.value = ''; };
const drop = $('#drop'); drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); }; drop.ondragleave = () => drop.classList.remove('over'); drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); add(e.dataTransfer.files); };
form.onsubmit = async ev => {
  ev.preventDefault(); const v = values(), e = validateProof(v, files), out = $('#sent'), btn = $('#send'); errors(e);
  const bad = Object.keys(e)[0]; if (bad) { const f = $('#e-' + bad), box = f.parentElement; (box.querySelector('input:not(.trap)') || f).focus({ preventScroll: true }); box.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' }); return; }
  const say = (t, p) => { out.innerHTML = `<b>${esc(t)}</b><span>${esc(p)}</span>`; out.focus(); };
  const name = config.proofs.battles.find(b => b.id === v.batalla).name, sum = `${name}, ${v.clan}, ${parseResult(v.resultado).toLocaleString('es-ES', { useGrouping: 'always' })}, ${plural(files.length, 'captura', 'capturas')}.`;
  if (!online) return say('Formulario correcto. No se ha enviado nada.', `Con la entrega abierta se guardaría: ${sum}`);
  btn.disabled = true; btn.textContent = 'Enviando…';
  try {
    const fd = new FormData(form); fd.set('resultado', parseResult(v.resultado)); files.forEach(f => fd.append('captura', f));
    const r = await fetch(config.proofs.endpoint, { method: 'POST', body: fd, headers: acc.auth() }); if (r.status === 401 || r.status === 403) acc.check(); if (!r.ok) throw Error((await r.json().catch(() => ({}))).error);
    form.reset(); proofs(); files = []; shots(); paint(); try { localStorage.removeItem(KEY); } catch {} say('Prueba recibida.', sum);
  } catch (x) { say('No se ha podido enviar.', (x.message && !/fetch/i.test(x.message) ? x.message + ' ' : '') + 'Tus respuestas siguen aquí. Vuelve a intentarlo.'); }
  finally { btn.disabled = false; btn.textContent = 'Enviar prueba'; }
};

addEventListener('click', e => { const c = e.target.closest('.card'); if (c) c.setAttribute('aria-pressed', c.getAttribute('aria-pressed') !== 'true'); });

// Navegación por #apartado
let shown;
function show() {
  const h = decodeURIComponent(location.hash.slice(1)), season13 = /^temporada-\d+$/.test(h), battle = h.startsWith('batalla-');
  const id = season13 ? 'historia' : battle ? 'batalla' : h === 'perfil' || VIEWS.some(v => v[0] === h) ? h : h === 'contenido' ? shown?.split(':')[0] : 'inicio', key = battle ? 'batalla:' + h.slice(8) : id;
  if (h === 'contenido') return $('#contenido').focus();
  glideStop(); if (id === 'pruebas') proofs();
  const paintView = () => {
    if (key !== shown) {
      const el = $(`[data-view=${id}]`); if (id !== 'inicio' && id !== 'pruebas') el.innerHTML = views[id](h.slice(8));
      $$('.view').forEach(v => { v.hidden = v !== el; });
      $$('#nav a').forEach(a => a.dataset.to === (battle ? config.proofs.battles.some(b => b.id === h.slice(8)) ? 'batallas' : 'clasificacion' : id) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
      $('#foot').textContent = fresh && ['inicio', 'batallas', 'pruebas'].includes(id) ? config.proofs.season : `Temporada ${season.season}`;
      askJoin(); if (id === 'clanes' && acc.on) mates();
      objects(el); players(el); document.title = id === 'inicio' ? 'HeroesClans' : (battle ? battles.find(b => b.id === h.slice(8))?.batalla || 'Batallas' : id === 'perfil' ? 'Mi perfil' : VIEWS.find(v => v[0] === id)[1]) + ' · HeroesClans';
      if (shown) $('#contenido').focus({ preventScroll: true }); shown = key;
    }
    if (season13) document.getElementById(h)?.scrollIntoView(); else scrollTo(0, 0);
    navHome(); P.open(id === 'habitos' || id === 'perfil' ? id : null);
    heroAsk(); paraAsk();
  };
  if (shown && key !== shown && document.startViewTransition && !still) { const t = document.startViewTransition(paintView); t.ready.catch(() => {}); t.finished.catch(() => {}); } else paintView();
}
const badgeMe = () => { const s = P.me(), a = $('#me'), k = s && P.neutral() ? 'heroes' : s?.clan; a.innerHTML = s ? em(k) : '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="3.8"/><path d="M4.8 20c.8-4 3.700-5.600 7.200-5.600s6.400 1.600 7.200 5.600"/></svg><span>Entrar</span>'; a.className = 'glass ' + (s ? 'in ' + k : ''); a.setAttribute('aria-label', s ? 'Mi perfil, ' + s.alias : 'Entrar en mi perfil'); };
store.watch(() => { badgeMe(); P.draw(); proofs(); }); badgeMe(); if (acc.on) acc.check();
const top = () => document.documentElement.classList.toggle('scrolled', scrollY > 30 && !(shown === 'inicio' && scrollY < innerHeight * 2)); addEventListener('scroll', top, { passive: true });
addEventListener('hashchange', show); show();
$('#tour-again').onclick = () => tour(true);
if (!acc.on || acc.person()) hello(); else document.documentElement.classList.remove('opening');
