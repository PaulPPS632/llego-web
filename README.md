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
components/             cabecera, placas de ruta, conmutador de tema
lib/
  supabase/             clientes, tipos y variables de entorno
  route-model.ts        modelo de ruta y helpers puros (los usa el cliente)
  routes.ts             consultas a Supabase (solo servidor)
proxy.ts                refresco de sesión y protección de rutas
supabase/migrations/    esquema y catálogo
```

## Pendiente

El mapa en vivo con las posiciones de los buses. Consumirá
`llego-telemetry-sync` desde un Route Handler del servidor, para que la API key
del microservicio no llegue al navegador; las variables están comentadas en
`.env.example`.
