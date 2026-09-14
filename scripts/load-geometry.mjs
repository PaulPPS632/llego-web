/**
 * Carga en `route_shapes` y `stops` los archivos que produce
 * llego-telemetry-sync/scripts/extract_geometry.py.
 *
 * ── La conversión que importa ───────────────────────────────────────────────
 * Los archivos guardan `path` en **[lon, lat]** (GeoJSON, que es lo que consume
 * MapLibre sin transformar). La columna `route_shapes.path` documenta el orden
 * **[lat, lon]**. El volteo ocurre aquí, en SQL, a la vista, y en ningún otro
 * sitio. `stops` no tiene esa ambigüedad: usa columnas `latitude`/`longitude`.
 *
 * ── Credenciales ────────────────────────────────────────────────────────────
 * Usa `SUPABASE_DB_PASSWORD` del .env y la URL del pooler que dejó
 * `supabase link`. No hace falta la service role key: escribir por Postgres
 * directo evita añadir un secreto más al proyecto.
 *
 * ── Por qué SQL generado y no supabase-js ───────────────────────────────────
 * Todo entra en UNA transacción: si algo falla, no queda media geometría
 * cargada. Y el JSON viaja como un solo literal, así que solo hay una cadena
 * que escapar en vez de miles.
 *
 * Uso:
 *   node scripts/load-geometry.mjs            # genera el SQL y lo imprime
 *   node scripts/load-geometry.mjs --dry-run  # lo ejecuta y hace rollback
 *   node scripts/load-geometry.mjs --apply    # lo aplica con psql
 *   node scripts/load-geometry.mjs --out f.sql
 *   node scripts/load-geometry.mjs --dir OTRA_CARPETA
 */
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULT_GEOMETRY_DIR = join(root, "..", "llego-telemetry-sync", "data", "geometria");

/** Etiqueta del dollar-quoting. Se verifica que no aparezca en los datos. */
const TAG = "geo_payload";

function readEnv() {
  const env = {};
  try {
    for (const line of readFileSync(join(root, ".env"), "utf8").split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
      const [key, ...rest] = trimmed.split("=");
      env[key.trim()] = rest.join("=").trim();
    }
  } catch {
    // Sin .env se cae a process.env.
  }
  return { ...env, ...process.env };
}

function loadDocuments(dir) {
  const docs = [];
  const skipped = [];

  for (const file of readdirSync(dir).sort()) {
    if (!file.endsWith(".json")) continue;
    const doc = JSON.parse(readFileSync(join(dir, file), "utf8"));

    const path = Array.isArray(doc.path) ? doc.path : [];
    const stops = Array.isArray(doc.stops) ? doc.stops : [];

    // Una LineString necesita dos puntos. Con menos, se cargan solo los
    // paraderos: media geometría buena vale más que ninguna.
    if (path.length < 2 && stops.length === 0) {
      skipped.push(file);
      continue;
    }

    docs.push({
      routeId: String(doc.routeId),
      direction: Number(doc.direction),
      path: path.length >= 2 ? path : [],
      stops: stops.map((stop, index) => ({
        sequence: Number.isFinite(stop.sequence) ? Number(stop.sequence) : index,
        name: String(stop.name ?? "").trim(),
        lat: Number(stop.lat),
        lon: Number(stop.lon),
      })),
    });
  }

  return { docs, skipped };
}

function buildSql(docs, dryRun = false) {
  const payload = JSON.stringify(docs);
  if (payload.includes(`$${TAG}$`)) {
    throw new Error(`Los datos contienen la etiqueta $${TAG}$; cambia TAG.`);
  }

  return `\\set ON_ERROR_STOP on
begin;

create temp table _geo (
  route_id  text     not null,
  direction smallint not null,
  path      jsonb    not null,
  stops     jsonb    not null
) on commit drop;

insert into _geo (route_id, direction, path, stops)
select d->>'routeId', (d->>'direction')::smallint, d->'path', d->'stops'
from jsonb_array_elements($${TAG}$${payload}$${TAG}$::jsonb) as d;

-- Aviso si alguna ruta del archivo no existe en el catálogo: la FK lo
-- rechazaría, pero es mejor verlo nombrado que como un error de constraint.
do $$
declare faltan text;
begin
  select string_agg(distinct g.route_id, ', ') into faltan
  from _geo g left join public.routes r on r.id = g.route_id
  where r.id is null;
  if faltan is not null then
    raise exception 'Rutas que no existen en public.routes: %', faltan;
  end if;
end $$;

-- ── Trazados ───────────────────────────────────────────────────────────────
-- Aquí ocurre el volteo: el archivo trae [lon, lat] y la columna guarda
-- [lat, lon], como documenta el comentario de la tabla.
insert into public.route_shapes (route_id, direction, path)
select g.route_id,
       g.direction,
       (
         select jsonb_agg(
                  jsonb_build_array(
                    (punto->>1)::double precision,   -- lat
                    (punto->>0)::double precision    -- lon
                  )
                  order by orden
                )
         from jsonb_array_elements(g.path) with ordinality as t(punto, orden)
       )
from _geo g
where jsonb_array_length(g.path) >= 2
on conflict (route_id, direction) do update
  set path = excluded.path, updated_at = now();

-- ── Paraderos ──────────────────────────────────────────────────────────────
-- Se borran antes de insertar, no se hace upsert: si una ruta pasa de 46 a 40
-- paraderos, un upsert por (route_id, direction, sequence) dejaría 6 huérfanos.
delete from public.stops s
using _geo g
where s.route_id = g.route_id and s.direction = g.direction;

insert into public.stops (route_id, direction, sequence, name, latitude, longitude)
select g.route_id,
       g.direction,
       (s->>'sequence')::integer,
       s->>'name',
       (s->>'lat')::double precision,
       (s->>'lon')::double precision
from _geo g, jsonb_array_elements(g.stops) as s
where s->>'name' <> '';

${dryRun ? "-- ENSAYO: se deshace todo al final, no se escribe nada.\nrollback;" : "commit;"}

\\echo '--- resultado ---'
select 'route_shapes' as tabla, count(*) as filas,
       sum(jsonb_array_length(path)) as vertices
from public.route_shapes
union all
select 'stops', count(*), null from public.stops;
`;
}

function main() {
  const args = process.argv.slice(2);
  const apply = args.includes("--apply");
  const dryRun = args.includes("--dry-run");
  const outIndex = args.indexOf("--out");
  const out = outIndex >= 0 ? args[outIndex + 1] : null;
  const dirIndex = args.indexOf("--dir");
  const dir = dirIndex >= 0 ? args[dirIndex + 1] : DEFAULT_GEOMETRY_DIR;

  const { docs, skipped } = loadDocuments(dir);
  const shapes = docs.filter((d) => d.path.length >= 2).length;
  const stops = docs.reduce((total, d) => total + d.stops.length, 0);
  const vertices = docs.reduce((total, d) => total + d.path.length, 0);

  console.error(
    `${docs.length} combinaciones · ${shapes} con trazado (${vertices} vertices) · ${stops} paraderos`,
  );
  if (skipped.length) console.error(`sin datos, se omiten: ${skipped.join(", ")}`);
  if (dryRun) console.error("modo ENSAYO: termina en rollback, no escribe nada");

  const sql = buildSql(docs, dryRun);

  if (out) {
    writeFileSync(out, sql);
    console.error(`SQL escrito en ${out} (${(sql.length / 1024).toFixed(0)} KB)`);
  }

  if (!apply && !dryRun) {
    if (!out) process.stdout.write(sql);
    return 0;
  }

  const env = readEnv();
  // La contraseña va por PGPASSWORD y la URL sin credenciales, para que no
  // aparezca en `ps` ni en el historial del shell.
  const raw = readFileSync(join(root, "supabase", ".temp", "pooler-url"), "utf8").trim();
  const result = spawnSync("psql", [raw, "-v", "ON_ERROR_STOP=1", "-f", "-"], {
    input: sql,
    stdio: ["pipe", "inherit", "inherit"],
    env: { ...process.env, PGPASSWORD: env.SUPABASE_DB_PASSWORD ?? "" },
  });

  if (result.error) {
    console.error(`No se pudo ejecutar psql: ${result.error.message}`);
    return 1;
  }
  return result.status ?? 1;
}

process.exit(main());
