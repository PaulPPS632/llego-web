# LLEGO · web

Aplicación Next.js del corredor. Muestra el catálogo de rutas, el mapa en vivo
y guarda favoritos por navegador. No tiene cuentas ni login.

Todo el dato sale de [`../llego-telemetry-sync`](../llego-telemetry-sync/README.md)
(FastAPI en el VPS, `https://llego-api.paulp.dev`):

| Dato | Endpoint del backend |
| --- | --- |
| Rutas | `GET /v1/rutas` (SQLite). La línea y su color se deducen del nombre en `lib/routes.ts`. |
| Trazados y paraderos | `GET /v1/geometria` (archivos de `data/geometria`) |
| Favoritos | `GET/PUT/DELETE /v1/favoritos` (Postgres) |
| Posiciones de los buses | `GET /v1/buses` (Redis) |

Los IDs de ruta son el `COD_RUTA` del AVL (`209`, `3090`, …) en todas partes.

## Puesta en marcha

```bash
cd llego-web
npm install
cp .env.example .env.local   # y complétalo
npm run dev
```

La web queda en `http://localhost:3000`. Necesita `TELEMETRY_API_URL` y, si el
backend tiene `API_KEY`, `TELEMETRY_API_KEY` con el mismo valor. En Vercel van
en Settings → Environment Variables; cambiarlas exige redesplegar.

## Favoritos sin cuenta

`proxy.ts` (el antiguo `middleware`, renombrado en Next 16) da a cada navegador
un UUID anónimo en la cookie httpOnly `llego_dispositivo` la primera vez que
llega. Las páginas y la Server Action de `app/rutas/actions.ts` leen esa cookie
y se la pasan al backend como `dispositivo`; el cliente nunca elige el ID.
Borrar las cookies o cambiar de navegador empieza una lista nueva.

## Tema claro y oscuro

La preferencia se guarda en la cookie `llego-theme` (`system`, `light` o
`dark`). El layout la lee en el servidor y pinta `data-theme` en `<html>`, así
que la página llega con el tema correcto y no parpadea al hidratar. En `system`
no se escribe el atributo y manda `prefers-color-scheme`. Los colores son tokens
CSS en `app/globals.css`; los componentes usan los nombres semánticos
(`bg-paper`, `text-ink`, `border-hairline`, `bg-brand`) y no condicionan por
tema.

## Comandos

```bash
npm run dev     # servidor de desarrollo
npm run build   # build de producción
npm run lint    # ESLint
npx tsc --noEmit
npx next typegen   # regenera los tipos de rutas (PageProps, LayoutProps)
```

## Estructura

```
app/
  page.tsx              portada con el tablero de líneas
  rutas/                listado con buscador y favoritos
  favoritos/            rutas guardadas en este navegador
  api/telemetria/       proxy a llego-telemetry-sync (guarda la API key)
  api/geometria/        trazados y paraderos de la selección
  mapa/                 buses en vivo, multi-ruta y "cerca de mí"
components/             cabecera, placas de ruta, conmutador de tema
lib/
  device.ts             cookie del dispositivo
  route-model.ts        modelo de ruta y helpers puros (los usa el cliente)
  routes.ts             catálogo y favoritos desde el backend (solo servidor)
  route-geometry.ts     trazados desde el backend (solo servidor)
  telemetry-model.ts    modelo de posiciones y helpers puros (los usa el cliente)
  telemetry.ts          consultas al microservicio (solo servidor)
  map-style.ts          estilo, cámara y capas de MapLibre
  map-selection.ts      selección de rutas en la URL
  bus-features.ts       capturas a GeoJSON e interpolación
  geo.ts                distancias y mensajes de ubicación
  use-bus-feed.ts       sondeo cada 20 s
  use-nearby.ts         "cerca de mí" (filtra en el navegador)
proxy.ts                cookie anónima del dispositivo
```

## Telemetría de buses

`GET /api/telemetria?rutas=209,301&sentido=1` devuelve las posiciones que
recolecta `llego-telemetry-sync`. Es un Route Handler del servidor para que
`TELEMETRY_API_KEY` no llegue al navegador; por eso esas variables van sin el
prefijo `NEXT_PUBLIC_`.

El handler no reenvía la query tal cual ni las cabeceras entrantes: valida los
parámetros y reconstruye la URL del upstream. Reenviarlas dejaría pasar
parámetros de contrabando hacia un servicio autenticado y filtraría las cookies
del navegador al microservicio.

Cada captura trae su propio `status` —`ok`, `sin_datos`, `vencida` o
`invalida`— porque un solo código HTTP no puede describir 62 combinaciones.
`buses` es `null` en todo lo que no sea `ok`, de modo que una falta de datos
nunca se lea como una ruta sin buses; la unión de `lib/telemetry-model.ts` lo
convierte en un error de compilación.

Los Route Handlers de `api/` quedan fuera del matcher de `proxy.ts`: no
necesitan la cookie y el mapa sondea `/api/telemetria` cada 20 s.

Con `TELEMETRY_API_URL` vacía en desarrollo, la web responde con datos
simulados y lo marca con `simulated: true`. El simulador modela también los
estados difíciles (sin captura, captura vencida, ruta sin buses, bus detenido
sin ángulo), que es donde suelen esconderse los fallos.

## Mapa

`/mapa` dibuja hasta **6 rutas a la vez** sobre MapLibre, con teselados de
OpenFreeMap (sin API key). La selección vive en la URL
(`/mapa?rutas=209,301&sentido=1`), así que un enlace compartido llega con el
mapa ya armado.

Cada bus es un círculo del color de su línea. Si el AVL reporta rumbo, encima va
una flecha orientada; si el bus está detenido o no hay ángulo, solo el círculo:
no se apunta una flecha donde no se sabe. Dos rutas de la misma línea comparten
color a propósito —ese color significa algo en todo el producto— y lo que las
distingue es el número rotulado sobre el bus a partir de cierto zoom.

Las posiciones se deslizan 2,5 s hacia la nueva captura en vez de saltar. **No
se extrapola**: un bus parado en un semáforo aparecería tres cuadras más allá.
La frescura la dice el texto ("hace 8 s"), no el movimiento. Con
`prefers-reduced-motion` no hay animación, solo salto limpio.

`components/map-bus-list.tsx` repite la información en texto y **no está
oculta**: sirve a lectores de pantalla, pero también es lo único que queda si el
dispositivo no puede con WebGL.

### maplibre-gl v6

Fijado en v6 porque **toda la rama v5 arrastra un XSS crítico sin parche**
(GHSA-jrc7-96c5-q579, bypass del sanitizador). v6 es ESM y resuelve su worker
desde `import.meta.url`, que en un bundle apunta al chunk y no a node_modules;
`scripts/copy-maplibre-worker.mjs` lo copia a `public/maplibre/` en `predev` y
`prebuild`, y `map-canvas.tsx` lo apunta con `setWorkerUrl`. Requiere WebGL2.

Al cambiar de tema el mapa **se remonta** (`key={theme}`) en vez de cambiar el
estilo en caliente: `setStyle` destruye sources y capas y react-maplibre no las
repone, así que el mapa se quedaba vacío mientras los datos seguían llegando.

### Cerca de mí

"Rutas con buses cerca de ti ahora" pide la ubicación **solo tras un clic**, con
precisión baja a propósito, hace un barrido único de todas las rutas y filtra
por distancia **en el navegador**: la posición no se envía a ningún servidor.

La promesa es deliberadamente estrecha: no afirma que una ruta pase por ahí,
solo que tiene un bus circulando cerca, y eso es exactamente lo que dice la
pantalla.

## Geometría

Los trazados y paraderos los genera `scripts/extract_geometry.py` del backend
desde el AVL y los sirve `/v1/geometria`; ver su README. Hoy hay 52 de las 62
combinaciones de ruta y sentido: las demás no tienen trazado en el propio AVL y
el mapa las nombra como ausentes en vez de inventar una línea.

## Pendiente

"Cerca de mí" podría usar los paraderos que ya sirve `/v1/geometria` para
responder la pregunta buena: qué rutas **paran** cerca, no cuáles tienen un bus
pasando.
