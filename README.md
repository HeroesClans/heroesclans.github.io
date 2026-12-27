# HeroesClans web · V8

Web estática, sin compilación. Una sola página con once apartados que se abren por `#apartado`.

- `npm run dev`: abre `http://127.0.0.1:4173`.
- `npm test`: clasificación, estados por fecha, formulario, sincronización y servidor de pruebas.
- `npm run sync`: trae los datos de la página «NUEVA WEB» de Notion. Necesita `NOTION_API_KEY` en `.env`. Solo lee. Con `npm run sync -- --ver` solo dice qué cambiaría.
- `node scripts/resultados.mjs datos.json`: calcula los puntos de una batalla. Solo muestra las cuentas. Lo usa la habilidad `hc-resultados`. No guardes `datos.json` aquí, porque lleva nombres.

## Dónde está cada cosa

- `data/`: todo el contenido público. `season.json` (puntos), `battles.json` (fichas), `clans.json`, `calendar.json`, `history.json`, `heroes.json`, `config.json`.
- `js/core.js`: reglas y cálculos. `js/visual.js`: animación. `js/app.js`: apartados.
- `assets/frames/`: secuencia de la portada, 72 frames. `assets/battles/`: `b-*` son 36 vistas de cada objeto y `s-*` la imagen fija.
- `tools/render/`: genera esos frames con three.js. Hace falta `npm i three@0.170.0` en esa carpeta.

## Conectar Notion

La página «NUEVA WEB», dentro de HeroesClans, tiene siete bases: Temporadas, Clanes, Batallas, Resultados, Calendario, Héroes y Registros. `scripts/sync-notion.js` las convierte en `season.json`, `battles.json`, `clans.json`, `calendar.json`, `heroes.json` y la parte de Pruebas de `config.json`. Esos archivos ya no se editan a mano. `history.json` y `videos.json`, sí. En `heroes.json` solo entra quien tiene alias, clan y «Mostrar en web», y solo cuentan los registros con «Prueba válida» de batallas con los resultados publicados. En `history.json`, `winner` es un clan, o una lista si empatan varios.

1. La web está en `HeroesClans/heroesclans.github.io`. Para abrirla, el repositorio tiene que ser público y, en Settings → Pages, el origen tiene que ser «GitHub Actions». `publicar.yml` la publica con cada cambio.
2. En notion.so/my-integrations crea una conexión interna con permiso solo de lectura. En «NUEVA WEB», menú ··· → Conexiones, añádela.
3. En GitHub, Settings → Secrets and variables → Actions, guarda la clave como `NOTION_API_KEY`.
4. En Actions, lanza «Sincronizar con Notion» una vez. Después corre sola cada media hora.

Si falta algo dudoso, por ejemplo los puntos de un clan, avisa y eso no sale. Si hay algo imposible, por ejemplo dos temporadas marcadas, se para y la web se queda como estaba. GitHub desactiva las tareas programadas tras 60 días sin cambios en un repositorio público.

## Abrir Pruebas V2

1. En `worker/wrangler.toml`, pon la dirección de la web en `ALLOWED_ORIGIN` y la de su `data/config.json` en `CONFIG_URL`.
2. `npx wrangler login`, `npx wrangler secret put NOTION_API_KEY` y `npx wrangler deploy` dentro de `worker/`.
3. Da a la integración de Notion acceso a «pruebas v2».
4. En `data/config.json`, copia la dirección del Worker en `endpoint`. Las fechas salen de Batallas, en «NUEVA WEB». La web y el Worker abren solos la que toque, con el día de Madrid.
5. Haz un envío de prueba antes de anunciarlo.

## Hábitos y perfiles

`js/habits.js` son las reglas, `js/profile.js` las pantallas y `js/store.js` el guardado. Por ahora es un perfil de prueba en el navegador. El plan completo está en `docs/PERFILES.md`. Cuando exista el formulario de clan, su dirección va en Temporadas, en «NUEVA WEB».

## Vídeos de anuncios y resultados

Son películas cortas en 3D, en formato cine (2,39:1, 24 fotogramas por segundo) y vertical. Se hacen en el estudio, que solo funciona en local:

1. `npm run dev` y abre `http://127.0.0.1:4173/estudio` en Chrome o Edge.
2. Elige anuncio o resultados, la batalla y el formato. Con la barra «Momento» ves cualquier plano.
3. Pulsa «Descargar vídeos». Tarda unos minutos y baja tres archivos: `…-skool.mp4` para el post, y el vídeo ligero y la portada para la web.
4. Para la web, repite en los dos formatos, deja los `.mp4` y `.webp` ligeros en `assets/videos` y añade el nombre a `data/videos.json`.

La estructura es siempre la misma y está en `tools/cine/plan.js`. Lo que falte se salta.

- En `data/battles.json`: `regla`, `duracion`, `limite` («al día, en total») y `prueba`.
- En `data/season.json`, por batalla: `averages` (en el orden de `clans`) y `unit`, por ejemplo «minutos de media».

Los mundos están en `tools/cine/worlds.js` y dependen de `fondo`: escalera (pasos), lago (meditacion), túnel (deep-work), biblioteca (lectura) y farolillos sobre el agua para el resto. La cámara y el revelado están en `film.js` y la música en `score.js`, sintetizada, sin grabaciones de nadie. El estudio usa three.js (MIT) y Mediabunny (MPL-2.0), con sus licencias en `tools/cine`.

## Privacidad

En `data/` no van nombres de participantes, capturas ni respuestas. Los héroes salen con alias y solo cuando se aprueba.
