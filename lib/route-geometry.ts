import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { LonLat, RouteGeometry, RouteStop } from "@/lib/route-geometry-model";
import type { Direction } from "@/lib/telemetry-model";

/**
 * Trazados y paraderos desde Supabase. Solo servidor, igual que lib/routes.ts.
 *
 * ── El volteo ───────────────────────────────────────────────────────────────
 * `route_shapes.path` guarda pares **[latitud, longitud]**, como documenta el
 * comentario de la tabla. MapLibre necesita **[longitud, latitud]**. La vuelta
 * ocurre aquí y en ningún otro sitio: ponerla en el navegador significaría
 * repetirla en cada lectura y que cualquiera que añada un consumidor nuevo
 * tenga que acordarse.
 *
 * ── Por qué servidor y no el cliente de Supabase ────────────────────────────
 * El RLS deja leer estas tablas a `anon`, así que el navegador podría pedirlas
 * directo. Se hace aquí para que el volteo quede en un solo lado, para resolver
 * las rutas seleccionadas en una sola consulta, y porque es el corte que ya usa
 * el resto del proyecto para datos de catálogo.
 */

type ShapeRow = { route_id: string; direction: number; path: unknown };
type StopRow = {
  route_id: string;
  direction: number;
  sequence: number;
  name: string;
  latitude: number;
  longitude: number;
};

/** [lat, lon] de la base -> [lon, lat] de GeoJSON. */
function toLonLat(path: unknown): LonLat[] {
  if (!Array.isArray(path)) return [];
  const points: LonLat[] = [];
  for (const point of path) {
    if (!Array.isArray(point) || point.length !== 2) continue;
    const lat = Number(point[0]);
    const lon = Number(point[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    points.push([lon, lat]);
  }
  return points;
}

/**
 * Geometría de las rutas pedidas, en una sola consulta por tabla.
 *
 * Devuelve solo lo que existe: una ruta sin trazado simplemente no aparece, y
 * quien llama la cuenta como ausente. Nunca inventa una línea recta entre
 * paraderos — eso cortaría manzanas en diagonal y sería una mentira visual.
 */
export async function fetchRouteGeometry(
  routeIds: string[],
  direction: Direction,
): Promise<RouteGeometry[]> {
  if (routeIds.length === 0) return [];

  const supabase = await createClient();

  const [shapes, stops] = await Promise.all([
    supabase
      .from("route_shapes")
      .select("route_id, direction, path")
      .in("route_id", routeIds)
      .eq("direction", direction),
    supabase
      .from("stops")
      .select("route_id, direction, sequence, name, latitude, longitude")
      .in("route_id", routeIds)
      .eq("direction", direction)
      .order("sequence", { ascending: true }),
  ]);

  if (shapes.error) {
    throw new Error(`No se pudieron leer los trazados: ${shapes.error.message}`);
  }
  if (stops.error) {
    throw new Error(`No se pudieron leer los paraderos: ${stops.error.message}`);
  }

  const stopsByRoute = new Map<string, RouteStop[]>();
  for (const row of (stops.data ?? []) as StopRow[]) {
    const list = stopsByRoute.get(row.route_id) ?? [];
    list.push({
      sequence: row.sequence,
      name: row.name,
      lon: row.longitude,
      lat: row.latitude,
    });
    stopsByRoute.set(row.route_id, list);
  }

  const result: RouteGeometry[] = [];
  for (const row of (shapes.data ?? []) as ShapeRow[]) {
    const path = toLonLat(row.path);
    // Una LineString necesita dos puntos; con menos, MapLibre lanzaría.
    if (path.length < 2) continue;
    result.push({
      routeId: row.route_id,
      direction,
      path,
      stops: stopsByRoute.get(row.route_id) ?? [],
    });
  }

  // El orden de la petición, para que el color y el desplazamiento lateral de
  // los trazados no bailen entre recargas.
  const position = new Map(routeIds.map((id, index) => [id, index]));
  result.sort((a, b) => (position.get(a.routeId) ?? 0) - (position.get(b.routeId) ?? 0));
  return result;
}
