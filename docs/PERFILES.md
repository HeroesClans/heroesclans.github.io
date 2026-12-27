# Perfiles, hábitos y progresión

Comprobado el 27/12/2026. Lo marcado como **propuesta** se puede cambiar.

## Qué hay hecho

| Parte | Estado |
|---|---|
| Pantallas Hábitos y Mi perfil | Funcionan con un perfil de prueba guardado en el navegador |
| Reglas de XP, niveles, rachas, insignias y fragmentos | `js/habits.js`, con tests |
| Nombre y clan automáticos en Pruebas, Premios y Clanes | Funciona al entrar |
| Batalla activa en Pruebas | Sale de las fechas de `data/config.json`; el servidor hace la misma comprobación |
| Acceso con Google, código personal y 14 días de margen | Programado y con tests (`worker/src/access.js`, `js/account.js`). Apagado hasta tener Cloudflare y Google |
| Hábitos y progreso en el servidor | Sin hacer. Con cuenta, siguen guardados en cada navegador |

## Reglas

- **XP (propuesta):** hábito 5, día completo 10, semana cumplida 25, batalla validada 30, reto especial 50. El primer hábito da 10.
- **Tope diario (propuesta):** cuentan 6 hábitos al día. Con el día completo son 40 XP como máximo.
- **Niveles (propuesta):** para el nivel n hacen falta 25 × (n − 1) × (n + 2) XP. Nivel 2: 100. Nivel 5: 700. Nivel 10: 2.700.
- **Semana cumplida:** al menos tres días con hábitos previstos y todos completos.
- Solo se marca hoy o ayer, según la zona horaria de cada persona.
- Cambiar los días, pausar o archivar vale desde mañana. El historial no cambia.
- Los descansos no cortan la racha. Faltar la corta, pero no resta XP.
- XP, niveles e insignias no afectan a fragmentos, desempates ni batallas.

| Insignia | Condición | Periodo | XP | Repetible |
|---|---|---|---|---|
| `primer-habito` | Un hábito hecho | Siempre | 10 | No |
| `semana-plan` | Una semana cumplida | Lunes a domingo | Los 25 de la semana | Sí |
| `lectura-20` | 20 sesiones de lectura | Siempre | 50 | No |
| `temporada-completa` | Todas las batallas de una temporada | Temporada | 50 | Una vez por temporada |

La XP no se guarda como un contador. Se recalcula desde los registros y cada recompensa tiene su clave (`habito:2027-01-04:id`, `batalla:t13:b1`). Por eso no se duplica con dobles clics, reintentos o correcciones.

En Notion, «Challenges» figura como una mecánica eliminada. Para no confundir, la web las llama insignias.

## Arquitectura propuesta

```
Web (GitHub Pages) → Worker de Cloudflare → D1: cuentas, hábitos, registros diarios
                                          → Notion: batallas, pruebas, validación, clanes
```

**Notion sigue siendo el panel de administración, pero los registros diarios van a D1.** Con 500 personas serían unas 15.000 filas al mes en Notion. Su API admite 180 peticiones por minuto en los planes que no son Business ni Enterprise, y ese cupo lo comparten todos los usuarios de la web.

**Acceso: entrar con Google, verificado en el Worker.** No hay contraseñas ni correos que enviar. El correo integrado de Supabase está limitado a 2 mensajes por hora, así que un enlace por correo exigiría otro servicio. Quien no use Google necesitaría una alternativa.

El navegador puede bloquear cookies entre `github.io` y `workers.dev`. Con un dominio propio para ambos se evita.

### Quién puede entrar

1. La lista de miembros está en Notion, en «Héroes», con un código personal por persona. Notion lo crea solo en cada fila. Para cambiarlo se escribe otro en «Código nuevo»: la cuenta anterior deja de entrar.
2. La primera vez se entra con Google y se escriben el nombre de Skool y el código. No hay aprobación a mano.
3. El Worker une esa cuenta de Google con esa persona. Un código ya usado no sirve para otra cuenta. Tras cinco fallos hay que esperar 15 minutos.
4. Después se entra directamente con Google.
5. Si alguien se va de Heroes Academy, se apunta la fecha en «Salió el». **Conserva el acceso 14 días, contando ese.** Si vuelve antes, se borra la fecha y todo sigue igual. Pasado el plazo, el Worker rechaza la sesión, pero no borra su historial.

Los cambios hechos en Notion tardan hasta 15 minutos en notarse. Si Notion no responde, vale lo último que se sabía. La sesión dura 60 días y se guarda en el navegador, sin cookies. De Google solo se guarda un identificador, no el correo.

La fecha de salida se apunta a mano. Automatizarlo queda para más adelante.

La conexión de Notion solo lee e inserta, así que la unión entre cuenta y persona se guarda en D1.

### Encenderlo

Hechos el 27/12/2026: los pasos 1, 2 y 3 (base de datos en la UE, identificador de Google y servidor en `https://heroesclans.heroesclans.workers.dev`). Falta la clave de Notion, así que nadie puede entrar.

En Google la app está en modo «Prueba»: solo entran los usuarios de prueba, 100 como máximo. Antes de abrirla a los miembros hay que completar «Información de la marca» y pulsar «Publicar app».

1. `npx wrangler d1 create heroesclans` y poner el identificador en `worker/wrangler.toml`.
2. `npx wrangler d1 execute heroesclans --remote --file schema.sql`.
3. Poner `GOOGLE_CLIENT_ID` en `worker/wrangler.toml`. En Google, el origen autorizado es `https://heroesclans.github.io`.
4. `npx wrangler secret put NOTION_API_KEY` (la pega Ale) y `npx wrangler deploy`.
5. En `data/config.json`: `"access": { "url": "https://…workers.dev", "google": "…" }` y, para las pruebas, `proofs.endpoint`.

### Tablas de D1

Las del acceso están en `worker/schema.sql`. Las de hábitos son todavía una propuesta:

```sql
CREATE TABLE habits (id TEXT PRIMARY KEY, person TEXT NOT NULL REFERENCES people(id), name TEXT NOT NULL, kind TEXT NOT NULL, created TEXT NOT NULL, archived TEXT);
CREATE TABLE plans (habit TEXT NOT NULL REFERENCES habits(id), from_day TEXT NOT NULL, days TEXT NOT NULL, PRIMARY KEY (habit, from_day));
CREATE TABLE marks (person TEXT NOT NULL, day TEXT NOT NULL, habit TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY (person, day, habit));
CREATE TABLE battle_results (person TEXT NOT NULL, season INTEGER NOT NULL, battle TEXT NOT NULL, clan TEXT NOT NULL, raw REAL NOT NULL, valid INTEGER NOT NULL, capped REAL, notion_page TEXT NOT NULL, PRIMARY KEY (person, season, battle));
CREATE TABLE shown_badges (person TEXT NOT NULL, badge TEXT NOT NULL, PRIMARY KEY (person, badge));
CREATE TABLE audit (id INTEGER PRIMARY KEY, person TEXT, action TEXT NOT NULL, detail TEXT, at TEXT NOT NULL);
```

`marks` guarda una fila por hábito, no una lista por día. Así dos dispositivos pueden marcar a la vez sin pisarse.

### Fuente de cada dato

| Dato | Se edita en | ¿Público? |
|---|---|---|
| Fechas, reglas y límites | Notion, fichas de batalla | Sí |
| Resultado original y capturas | Formulario, base de cada batalla | No |
| Validación | Notion | No |
| Resultado sin capar (ranking individual) | Calculado | Solo con alias aprobado |
| Resultado capado (marcador de clanes) | Calculado | Solo la suma del clan |
| Clan de cada persona | Formulario de asignación, revisado en Notion | Sí, junto al alias |
| Hábitos y registros | Web, D1 | No |
| Insignias | Calculadas | Solo las que elija cada persona |
| Fragmentos | Pendiente de reglas | No |

### Sincronización

1. La prueba se envía una vez y crea la fila en la base de su batalla con el identificador de la persona.
2. Se valida en Notion. Las bases actuales no tienen un campo común de validación: hay que añadirlo.
3. Un aviso de Notion o una tarea cada 15 minutos lleva la validación a `battle_results`.
4. Corregir una fila solo recalcula a esa persona y el marcador de esa batalla.
5. Si Notion responde 429 o 529, se espera lo que diga `Retry-After` y se reintenta.

### Seguridad

- El Worker toma la identidad de la sesión, nunca del formulario, y filtra cada consulta por esa persona.
- Las claves de Notion y Google viven solo en Cloudflare.
- **Propuesta:** borrar las capturas 90 días después de cerrar la temporada.

## Coste

Supuesto: 15 peticiones y 5 hábitos por persona y día, con unas 3 filas escritas por hábito.

| Personas activas | Peticiones al día | Filas escritas al día | Coste mensual |
|---|---|---|---|
| 50 | 750 | 750 | 0 € |
| 100 | 1.500 | 1.500 | 0 € |
| 500 | 7.500 | 7.500 | 0 € |

El plan gratuito de Cloudflare da 100.000 peticiones al día y D1 permite 100.000 filas escritas, 5 millones leídas y 5 GB. Con este supuesto, el límite llegaría hacia las 6.600 personas activas al día. Un dominio propio se paga aparte. Las capturas ocupan espacio en Notion, donde el plan gratuito admite 5 MiB por archivo.

Fuentes: [Workers](https://developers.cloudflare.com/workers/platform/pricing/), [D1](https://developers.cloudflare.com/d1/platform/pricing/), [Notion, límites](https://developers.notion.com/reference/request-limits), [Notion, archivos](https://developers.notion.com/guides/data-apis/working-with-files-and-media), [Supabase Auth](https://supabase.com/docs/guides/auth/rate-limits).

## Falta decidir

1. Cómo se reparten los códigos y cómo se detecta quién sale de Skool.
2. Dirección del formulario que asigna el clan y base donde caen sus respuestas.
3. Quién valida las pruebas y cuánto se guardan las capturas.
4. Fórmula del ranking individual, desempates, fragmentos por puesto y canje.
5. Fechas y hábitos de las cuatro batallas de la temporada 13.

## Pruebas

Los tests cubren doble marca, dos dispositivos, cambio de día y de hora, descansos, correcciones, cambio de clan, cambio de temporada y tope diario. El aislamiento entre cuentas no se puede probar hasta que exista el servidor.
