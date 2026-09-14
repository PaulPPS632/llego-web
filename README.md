# LLEGO · web

Aplicación Next.js del corredor. Muestra el catálogo de rutas, guarda favoritos
por persona y autentica con Google a través de Supabase.

El reparto de responsabilidades es explícito:

| Dato | Dónde vive |
| --- | --- |
| Líneas, rutas, sentidos, paraderos, trazados | Supabase (Postgres) |
| Perfiles y favoritos | Supabase (Postgres, con RLS) |
| Posiciones de los buses | [`../llego-telemetry-sync`](../llego-telemetry-sync/README.md) (Redis + FastAPI) |

Los IDs de ruta son los mismos en las dos partes (el `COD_RUTA` del AVL: `209`,
`3090`, …), así que la web puede cruzar catálogo y telemetría sin tabla de
mapeo.

## Puesta en marcha

```bash
cd llego-web
npm install
cp .env.example .env.local   # y complétalo
npm run dev
```

La web queda en `http://localhost:3000`. Sin sesión se puede ver todo el
catálogo; la cuenta solo hace falta para los favoritos.

### 1. Proyecto de Supabase

Crea el proyecto en [supabase.com](https://supabase.com/dashboard) y copia en
`.env.local`:

- `NEXT_PUBLIC_SUPABASE_URL` — Project Settings → API → Project URL.
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — la clave `sb_publishable_…`. Si tu
  proyecto es anterior a esas claves, usa `NEXT_PUBLIC_SUPABASE_ANON_KEY` con la
  anon key. Define solo una.

Ninguna de las dos es secreta: el acceso lo controlan las políticas RLS.

### 2. Esquema y catálogo

Las migraciones están en `supabase/migrations`. Para aplicarlas al proyecto
alojado:

```bash
npx supabase login
npx supabase link --project-ref <ref-del-proyecto>
npx supabase db push
```

`db push` crea las tablas, los triggers y las políticas, y carga las 31 rutas
con sus cuatro líneas y sus dos sentidos. Volver a aplicar el catálogo es
seguro: es un upsert que actualiza nombres y orden sin tocar favoritos.

Con Docker disponible también puedes trabajar contra el stack local:

```bash
npx supabase start      # levanta Postgres, Auth y Studio
npx supabase db reset   # migraciones + seed.sql
```

`supabase/config.toml` ya deja Google habilitado en local; toma las credenciales
de `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` y `..._SECRET`.

### 3. Google como proveedor

En [Google Cloud Console](https://console.cloud.google.com/apis/credentials)
crea un **OAuth client ID** de tipo *Web application* y registra como
*Authorized redirect URI* la del proyecto Supabase, no la de la web:

```
https://<ref-del-proyecto>.supabase.co/auth/v1/callback
```

Copia el client ID y el secret en Supabase → Authentication → Providers →
Google. En la misma sección de Authentication → URL Configuration añade a
*Redirect URLs* los destinos de la web:

```
http://localhost:3000/auth/callback
https://tu-dominio/auth/callback
```

En producción define además `NEXT_PUBLIC_SITE_URL` con la URL pública real: es
el origen con el que se arma el `redirectTo` cuando hay un proxy delante.

## Cómo funciona la sesión

- `proxy.ts` (el antiguo `middleware`, renombrado en Next 16) corre antes de
  cada render: refresca el token de Supabase una sola vez por navegación y
  redirige a `/login` lo que está bajo `/favoritos` y `/cuenta`.
- `lib/supabase/server.ts` crea un cliente nuevo por request para Server
  Components, Server Actions y Route Handlers.
- `lib/supabase/client.ts` mantiene un único cliente por pestaña. El flujo PKCE
  empieza en el navegador y `app/auth/callback/route.ts` cambia el código por la
  sesión.
- La identidad siempre sale de `getClaims()`, que verifica la firma del JWT. El
  `user` que devuelve `getSession()` viene de una cookie y no se usa para
  autorizar nada.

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

Para regenerar los tipos de la base después de cambiar una migración:

```bash
npx supabase gen types typescript --linked > lib/supabase/database.types.ts
```

## Estructura

```
app/
  page.tsx              portada con el tablero de líneas
  rutas/                listado con buscador y favoritos
  favoritos/            rutas guardadas (requiere sesión)
  cuenta/               perfil y cierre de sesión
  login/                entrada con Google
  auth/callback/        intercambio del código OAuth por la sesión
  api/telemetria/       proxy a llego-telemetry-sync (guarda la API key)
  mapa/                 buses en vivo, multi-ruta y "cerca de mí"
components/             cabecera, placas de ruta, conmutador de tema
lib/
  supabase/             clientes, tipos y variables de entorno
  route-model.ts        modelo de ruta y helpers puros (los usa el cliente)
  routes.ts             consultas a Supabase (solo servidor)
  telemetry-model.ts    modelo de posiciones y helpers puros (los usa el cliente)
  telemetry.ts          consultas al microservicio (solo servidor)
  map-style.ts          estilo, cámara y capas de MapLibre
  map-selection.ts      selección de rutas en la URL
  bus-features.ts       capturas a GeoJSON e interpolación
  geo.ts                distancias y mensajes de ubicación
  use-bus-feed.ts       sondeo cada 20 s
  use-nearby.ts         "cerca de mí" (filtra en el navegador)
proxy.ts                refresco de sesión y protección de rutas
supabase/migrations/    esquema y catálogo
```

## Telemetría de buses

`GET /api/telemetria?rutas=209,301&sentido=1` devuelve las posiciones que
recolecta `llego-telemetry-sync`. Es un Route Handler del servidor para que
`TELEMETRY_API_KEY` no llegue al navegador; por eso esas variables van sin el
prefijo `NEXT_PUBLIC_`.

El handler no reenvía la query tal cual ni las cabeceras entrantes: valida los
parámetros y reconstruye la URL del upstream. Reenviarlas dejaría pasar
parámetros de contrabando hacia un servicio autenticado y filtraría las cookies
de sesión al microservicio.

Cada captura trae su propio `status` —`ok`, `sin_datos`, `vencida` o
`invalida`— porque un solo código HTTP no puede describir 62 combinaciones.
`buses` es `null` en todo lo que no sea `ok`, de modo que una falta de datos
nunca se lea como una ruta sin buses; la unión de `lib/telemetry-model.ts` lo
convierte en un error de compilación.

`/api/telemetria` queda fuera del matcher de `proxy.ts`: el mapa lo sondea cada
20 s y pasar por ahí verificaría el JWT en cada sondeo, con riesgo de rotar un
token de refresco de un solo uso fuera de una navegación.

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

La promesa es deliberadamente estrecha. Sin la tabla `stops` cargada no se puede
afirmar que una ruta pase por ahí, solo que tiene un bus circulando cerca, y eso
es exactamente lo que dice la pantalla.

## Cargar la geometría en Supabase

Los trazados viven en `public/geometria/` como archivos estáticos. Para
llevarlos a las tablas `route_shapes` y `stops`:

```bash
node scripts/load-geometry.mjs --dry-run   # lo ejecuta y hace rollback
node scripts/load-geometry.mjs --apply     # lo aplica de verdad
```

Usa `SUPABASE_DB_PASSWORD` y la URL del pooler que dejó `supabase link`: no hace
falta la service role key. Todo va en **una transacción**, así que un fallo no
deja media geometría cargada.

El script hace el volteo que importa: los archivos guardan `path` en
`[lon, lat]` (GeoJSON, lo que consume MapLibre) y la columna `route_shapes.path`
guarda `[lat, lon]`. Los `check` de la tabla **no** detectan ese error —una
latitud de −77 pasa `between -90 and 90`— así que el ensayo comprueba además que
los puntos caigan dentro de la caja de Lima, donde los rangos de latitud y
longitud no se solapan.

Los paraderos se borran y reinsertan por ruta y sentido en vez de hacer upsert:
si una ruta pasa de 46 a 40 paraderos, un upsert por `sequence` dejaría 6
huérfanos.

## Pendiente

Los paraderos y trazados (`stops` y `route_shapes` están en 0 filas). Con ellos
el mapa dibujaría el recorrido y "cerca de mí" podría responder la pregunta
buena: qué rutas **paran** cerca, no cuáles tienen un bus pasando.
