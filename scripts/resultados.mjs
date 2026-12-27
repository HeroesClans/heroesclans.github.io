// Calcula los puntos de una batalla. Uso: node scripts/resultados.mjs datos.json
// Solo lee ese archivo y escribe en pantalla: no toca Notion ni la web.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

export const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const mediana = v => { const s = [...v].sort((a, b) => a - b), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : 0; };
const dia = (iso, zona) => new Intl.DateTimeFormat('en-CA', { timeZone: zona, dateStyle: 'short' }).format(new Date(iso));

// Puestos de los clanes. Con la misma media gana quien tenga más participantes; si siguen iguales, no reparte puntos.
export function clasificar(envios, d) {
  const filas = d.clanes.map(clan => {
    const v = envios.filter(e => e.clan === clan).map(e => Math.min(e.valor, d.limite ?? Infinity));
    return { clan, participantes: v.length, suma: v.reduce((a, b) => a + b, 0), media: v.length ? v.reduce((a, b) => a + b, 0) / v.length : null };
  });
  const igual = (a, b) => a.media === b.media || Math.abs(a.media - b.media) < 1e-9;
  filas.sort((a, b) => (b.media ?? -1) - (a.media ?? -1) || b.participantes - a.participantes);
  filas.forEach((f, i) => {
    const mismos = filas.filter(o => o !== f && o.media !== null && f.media !== null && igual(o, f));
    f.puesto = i + 1; f.desempate = mismos.some(o => o.participantes !== f.participantes);
    f.sinResolver = f.media === null || mismos.some(o => o.participantes === f.participantes);
    f.puntos = f.sinResolver ? null : d.puntos[i];
    f.total = f.puntos === null ? null : (d.previos?.[f.clan] ?? 0) + f.puntos;
  });
  return filas;
}

export function revisar(d) {
  const zona = d.zona ?? 'Europe/Madrid', med = mediana(d.envios.map(e => e.resultado).filter(n => Number.isFinite(n) && n > 0)), avisos = [], dudosos = new Set();
  const nota = (e, tipo, texto, duda) => { avisos.push({ nombre: e.nombre, clan: e.clan, tipo, texto }); if (duda) dudosos.add(e); };
  for (const e of d.envios) {
    const r = e.resultado;
    if (!d.clanes.includes(e.clan)) nota(e, 'clan', 'No tiene un clan válido.', true);
    if (!Number.isFinite(r) || r <= 0) nota(e, 'resultado', `Resultado vacío o imposible: ${r}.`, true);
    else if (r < med * .02) nota(e, 'unidad', `Ha puesto ${r}, muy lejos de lo normal (${med}). Puede ser otra unidad.`, true);
    else if (d.limite && r > d.limite) nota(e, 'límite', `Ha puesto ${r}; cuenta como ${d.limite}.`);
    if (d.entregaHasta && dia(e.hora, zona) > d.entregaHasta) nota(e, 'plazo', `Llegó el ${new Date(e.hora).toLocaleString('es-ES', { timeZone: zona })}, fuera de plazo.`);
    if (d.pideArchivo && !e.archivos) nota(e, 'prueba', 'No ha adjuntado ninguna prueba.', true);
    if (d.envios.some(o => o !== e && norm(o.nombre) === norm(e.nombre))) nota(e, 'duplicado', 'Hay más de un envío con este nombre.', true);
  }
  return { avisos, dudosos: [...dudosos] };
}

// Prueba todas las lecturas posibles de los casos dudosos, para saber cuáles cambian algo.
export function escenarios(d, dudosos) {
  const fijos = d.envios.filter(e => !dudosos.includes(e)).map(e => ({ ...e, valor: e.resultado }));
  const opciones = dudosos.map(e => [
    ...(Number.isFinite(e.resultado) && e.resultado > 0 && d.clanes.includes(e.clan) ? [{ e, texto: `${e.resultado}`, valor: e.resultado }] : []),
    ...(d.lecturas?.[e.nombre] ?? []).map(valor => ({ e, texto: `${valor}`, valor })), { e, texto: 'no cuenta', valor: null }]);
  const combos = opciones.reduce((a, o) => a.flatMap(c => o.map(x => [...c, x])), [[]]);
  if (combos.length > 5000) throw Error('Demasiados casos dudosos: decide primero los duplicados.');
  return combos.map(c => ({ lecturas: Object.fromEntries(c.map(x => [x.e.nombre, x.texto])), tabla: clasificar([...fijos, ...c.filter(x => x.valor !== null).map(x => ({ ...x.e, valor: x.valor }))], d) }));
}

export function calcular(d) {
  for (const k of ['clanes', 'puntos', 'envios']) if (!Array.isArray(d[k]) || !d[k].length) throw Error(`Falta «${k}».`);
  if (d.puntos.length !== d.clanes.length) throw Error('Tiene que haber tantos puntos como clanes.');
  // Una decisión es la cifra que confirma Ale, o null si ese envío no cuenta.
  const nombres = d.envios.map(e => e.nombre); for (const n of [...Object.keys(d.decisiones ?? {}), ...Object.keys(d.lecturas ?? {})]) if (!nombres.includes(n)) throw Error(`No hay ningún envío de «${n}».`);
  const decidido = e => d.decisiones && Object.hasOwn(d.decisiones, e.nombre), { avisos, dudosos } = revisar(d);
  const envios = d.envios.map(e => decidido(e) ? { ...e, original: e.resultado, resultado: d.decisiones[e.nombre] } : e).filter(e => e.resultado !== null || !Object.hasOwn(e, 'original'));
  const pendientes = envios.filter(e => dudosos.some(x => x === e)), casos = escenarios({ ...d, envios }, pendientes);
  const clave = t => t.map(f => f.clan + (f.puntos ?? '?')).join(' '), resumen = Object.values(Object.groupBy(casos, c => clave(c.tabla)));
  const pocos = d.clanes.map(c => [c, envios.filter(e => e.clan === c).length]).filter(([, n]) => n < 3);
  const menosDeLaMitad = Number.isFinite(d.apuntados) && envios.length < d.apuntados / 2;
  return { recibidos: d.envios.length, avisos, pendientes: pendientes.map(e => e.nombre), pocos, menosDeLaMitad, resumen, firme: resumen.length === 1 && resumen[0][0].tabla.every(f => !f.sinResolver) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const r = calcular(JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))), n = x => x === null ? '—' : x.toLocaleString('es-ES', { maximumFractionDigits: 2 });
  console.log(`Envíos: ${r.recibidos}`); r.avisos.forEach(a => console.log(`- ${a.nombre} (${a.clan}) · ${a.tipo}: ${a.texto}`));
  if (r.pocos.length) console.log('PREGUNTAR: clanes con menos de 3 envíos: ' + r.pocos.map(([c, k]) => `${c} (${k})`).join(', '));
  if (r.menosDeLaMitad) console.log('PREGUNTAR: ha enviado pruebas menos de la mitad de los apuntados.');
  r.resumen.forEach((g, i) => {
    console.log(`\n${r.resumen.length > 1 ? `Reparto ${i + 1} de ${r.resumen.length}` : 'Reparto'}`);
    if (r.pendientes.length) g.forEach(c => console.log('  si ' + Object.entries(c.lecturas).map(([k, v]) => `${k}: ${v}`).join(', ') + ' → medias ' + c.tabla.map(f => `${f.clan} ${n(f.media)}`).join(', ')));
    g[0].tabla.forEach(f => console.log(`  ${f.puesto}. ${f.clan}: ${f.puntos === null ? 'EMPATE SIN RESOLVER' : f.puntos + ' puntos'} · media ${n(f.media)} · ${f.participantes} participantes · total ${n(f.total)}${f.desempate ? ' · desempate por participantes' : ''}`));
  });
  console.log(r.firme ? '\nEl reparto de puntos es firme.' : '\nEl reparto NO es firme: hay que preguntar a Ale.');
}
